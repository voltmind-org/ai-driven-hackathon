# deploy-1224：特設サイトにバナーとProblemセクションを出すための作業用フォルダ

本番 https://ai-hackathon.vm-lab.net/ （Cloudflare Pages「ai-driven-hackathon」）に、
確認用 https://lp-preview.ai-driven-hackathon.pages.dev/ の今のTOP（FV直下のProblemセクション入り）と、
「これまでに開催したハッカソン」の先頭に置く第三回 社内ハッカソンのバナーを出すためのもの。
mainブランチとGitHub Pagesの公開内容は変えない。秘密の値は入っていない。

| ファイル | 中身 |
|---|---|
| insert_banner.py | lp-preview のHTMLにバナーを決まった位置へ1回だけ入れる。位置が無い・既に入っているときは何も書かずに止まる |
| banner-snippet.html | バナー本体（画像は埋め込み済み、JavaScriptなし） |
| site/functions/api/contact.js | 申込フォームの処理（12/16 に作った版と同じ。Turnstile確認→ Resendで hackathon@voltmind.jp へメール） |
| site/_redirects | /index_1.html と /index_1 を / へ転送（lp-preview と同じ動き） |
| dashboard-alt/_worker.js | 予備。Cloudflare管理画面へ手でアップロードするとき用。functions/ と同じ処理。functions/ と同時には入れない |

works-voltmind.html と works-media-soken.html は、このリポジトリ直下のものが lp-preview と同じ（SHA-256一致を確認済み）なので、それを使う。

Slack通知について：#notification_inquiry_hackathon には12/23のテスト申込が、件名「【ハッカソン申込】会社名 お名前」のメールとして届いていた。
件名の形がこの contact.js と同じなので、Slackへはメール転送で届いている（NOTIFY_EMAIL などの設定側）と判断し、コードにSlack送信は足していない。
