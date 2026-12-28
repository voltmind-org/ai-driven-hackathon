# 特設サイト（Cloudflare Pages）の最新版

https://ai-hackathon.vm-lab.net/ で公開している内容です。サイトを直すときは、このフォルダのファイルを編集してください。

- `public/`：公開するページ（TOPは `index.html`、申込の完了ページは `thanks.html`）
- `functions/api/contact.js`：申込フォームの処理

リポジトリ直下のHTMLはGitHub Pages用の古い版です。Cloudflareには出さないでください。

## 出し方

必ず `cloudflare` フォルダの中で実行します。別の場所で実行すると `functions/` が読み込まれず、申込フォームが止まります。

```sh
cd cloudflare
npx wrangler login   # 初回のみ

# 1. プレビューに出す
npx wrangler pages deploy public --project-name ai-driven-hackathon --branch banner-preview

# 2. 出たURLでフォームの応答を確かめる（空で送るのでメールは飛ばない）。422なら正常、405なら本番に出さない
curl -s -o /dev/null -w '%{http_code}\n' -X POST -F 'f-name=' <プレビューURL>/api/contact

# 3. 本番に出す
npx wrangler pages deploy public --project-name ai-driven-hackathon --branch main
```

本番に出したら、変更をこのリポジトリにも反映してください。
