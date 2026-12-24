// 申込フォームのAPI（Cloudflare Pages の _worker.js 版。管理画面からアップロードするとき用）: POST /api/contact
// functions/api/contact.js と同じ処理。functions/ フォルダと同時には入れないこと。
// Turnstile で確認し、入力を検証して、Resend で受信用アドレスへメールを送る。
// 申込者への自動返信・Slack通知・DB保存はしない（送信に失敗したら画面にエラーを出す）。
//
// Cloudflare に登録する値（コードには書かない）
//   TURNSTILE_SECRET  必須・シークレット
//   RESEND_API_KEY    必須・シークレット（送信専用のキー）
//   NOTIFY_EMAIL      任意。既定は下の DEFAULT_NOTIFY_EMAIL。カンマ区切りで複数可
//   MAIL_FROM         任意。既定は下の DEFAULT_MAIL_FROM（voltmind.jp は Resend で認証済みのドメイン）

const DEFAULT_NOTIFY_EMAIL = 'hackathon@voltmind.jp';
const DEFAULT_MAIL_FROM = 'AI駆動開発ハッカソン <hackathon@voltmind.jp>';
const MAX_BODY = 32 * 1024;
const TYPES = ['法人として参加', '個人として参加'];
const NUMS = ['1名', '2名', '3名', '4名', '5名以上'];
const PLACES = ['東京', '大阪', 'どちらでも可'];
const EXPS = ['開発は未経験', '開発経験あり（AIは未経験）', 'AIを使った開発の経験あり'];
// Reply-To に使うので、記号（< > , " など）や全角を含むものは通さない
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const TEL_RE = /^[0-9０-９\s+\-()（）‐ー－]+$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const onRequestPost = async ({ request, env }) => {
  try {
    if (Number(request.headers.get('content-length') || 0) > MAX_BODY) {
      return json({ ok: false, error: 'too_large' }, 413);
    }
    const origin = request.headers.get('origin');
    if (origin && hostOf(origin) !== new URL(request.url).host) {
      return json({ ok: false, error: 'origin' }, 403);
    }
    // 設定が足りないときは、届いたように見せずに必ず失敗させる
    if (!env.TURNSTILE_SECRET || !env.RESEND_API_KEY) {
      console.error('contact: TURNSTILE_SECRET or RESEND_API_KEY is not set');
      return json({ ok: false, error: 'unavailable' }, 503);
    }

    const form = await request.formData();
    if (str(form, 'website')) return json({ ok: true }); // ハニーポット: ボットには成功を装う

    const { data, bad } = validate(form);
    if (bad.length) return json({ ok: false, error: 'invalid', fields: bad }, 422);

    const ip = request.headers.get('CF-Connecting-IP') || '';
    if (!(await verifyTurnstile(env, str(form, 'cf-turnstile-response'), ip))) {
      return json({ ok: false, error: 'verify' }, 400);
    }

    await sendMail(env, data);
    return json({ ok: true });
  } catch (e) {
    console.error('contact error', e);
    return json({ ok: false, error: 'server' }, 500);
  }
};

function hostOf(origin) {
  try { return new URL(origin).host; } catch { return ''; }
}

function str(form, key) {
  const v = form.get(key);
  return typeof v === 'string' ? v.trim() : '';
}

function validate(form) {
  const d = {
    type: str(form, 'f-type'), org: str(form, 'f-org'), name: str(form, 'f-name'),
    mail: str(form, 'f-mail'), tel: str(form, 'f-tel'), num: str(form, 'f-num'),
    place: str(form, 'f-place'), exp: str(form, 'f-exp'), msg: str(form, 'f-msg'),
  };
  const bad = [];
  if (!TYPES.includes(d.type)) bad.push('f-type');
  if (d.org.length > 100) bad.push('f-org');
  if (!d.name || d.name.length > 100) bad.push('f-name');
  if (d.mail.length > 254 || !EMAIL_RE.test(d.mail)) bad.push('f-mail');
  if (d.tel && (d.tel.length > 30 || !TEL_RE.test(d.tel))) bad.push('f-tel');
  if (!NUMS.includes(d.num)) bad.push('f-num');
  if (!PLACES.includes(d.place)) bad.push('f-place');
  if (d.exp && !EXPS.includes(d.exp)) bad.push('f-exp');
  if (d.msg.length > 2000) bad.push('f-msg');
  if (str(form, 'f-agree') !== '1') bad.push('f-agree');
  return { data: d, bad };
}

async function verifyTurnstile(env, token, ip) {
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  return (await res.json()).success === true;
}

const oneLine = (s, max = 100) => s.replace(/\s+/g, ' ').slice(0, max);

// 本文はテキストのみ（HTMLにしないので、入力をそのまま載せても埋め込みにならない）
async function sendMail(env, d) {
  const to = (env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL).split(',').map((s) => s.trim()).filter(Boolean);
  const text = [
    'AI駆動開発ハッカソンの特設サイトから申し込みがありました。',
    'このメールに返信すると、申込者に届きます。',
    '',
    `参加区分: ${d.type}`,
    `会社名・団体名: ${oneLine(d.org) || '（未入力）'}`,
    `お名前: ${oneLine(d.name)}`,
    `メール: ${d.mail}`,
    `電話番号: ${oneLine(d.tel) || '（未入力）'}`,
    `参加予定人数: ${d.num}`,
    `希望会場: ${d.place}`,
    `開発のご経験: ${d.exp || '（未選択）'}`,
    '',
    '取り組みたいテーマ・ご質問:',
    d.msg || '（なし）',
    '',
    `受付日時: ${new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })} (JST)`,
  ].join('\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM || DEFAULT_MAIL_FROM,
      to,
      reply_to: d.mail,
      subject: `【ハッカソン申込】${oneLine(d.org, 60) ? oneLine(d.org, 60) + ' ' : ''}${oneLine(d.name, 60)}`,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// /api/contact への POST だけをここで処理し、それ以外はサイトのファイルをそのまま返す
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') {
      if (request.method === 'POST') return onRequestPost({ request, env, ctx });
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
    }
    return env.ASSETS.fetch(request);
  },
};
