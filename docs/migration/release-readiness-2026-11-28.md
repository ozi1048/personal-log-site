# 本番公開準備の再監査（2026-11-28 / JST）

## 判定

コード修正はレビュー候補として準備済み。本番接続は **No-Go（管理画面・運用確認が残る）**。
この監査ではDNS・ネームサーバー・Workerの接続設定・メール設定・公開デプロイ・WordPress削除・サーバー解約を実施していない。

対象: `ozi1048/personal-log-site`、監査開始時のmain `e269d37b140c8cbb2668098e5e9da1639f074bbf`。
`AGENTS.md`、`PROJECT.md`、`ARCHITECTURE.md`、`DESIGN.md`、`README.md`、移行計画・切替・復旧手順と関連インベントリを確認した。
以下の現在値は公開HTTP/DNSおよびログイン済みCloudflare管理画面の読み取りで確認した。過去のチェック済み印より現在値を優先する。

## 現在の公開状態

| 対象 | 2026-11-28に確認した状態 |
|---|---|
| 本番ドメイン | Cloudflare NS `dom` / `kinsley`。WordPressを継続配信。既存23 URLすべて最終200 |
| Registrar移管 | Cloudflare画面は「転送を保留中」「ドメインが解放されるのを待ちます」。完了ではない |
| DNS | apex / www / wildcard Aは `85.131.213.48` へプロキシ済み。MX / SPF / DKIMも現存 |
| Google確認TXT | 管理画面と両Cloudflare権威NSへの直接照会で見当たらない。公開TXTはSPFのみ |
| Workersルート | 当該zoneに「構成されているルートがありません」。包括ルートも画像除外ルートも存在しない |
| SSL/TLS | 管理画面は「フル」。計画のFull (strict)とは異なる。設定は変更していない |
| 既存preview | 正常28ページ200＋未知URL404。全29応答でmetaとHTTPヘッダーのnoindexを確認 |
| preview Worker | 管理画面では `7497bf7b` が100%、2026-09-13のWranglerデプロイ |
| 旧production名のworkers.dev | トップ200、metaはindex、HTTP noindexなし、robots Allow。canonicalは本番ドメイン |

**旧 `personal-log-site-production.cloudflare-migration-plan.workers.dev` は検索可能な設定で稼働している。** 実際に検索登録されているかは未確認。mainへのマージやpreviewの自動更新だけでは、この旧Workerの状態は修正されない。

DNSは過去文書の「Web A×2＋Google TXTのみ」と異なる。現在のMX/SPF/DKIMを削除・変更していない。メールを終了する過去の方針だけを根拠に、自動で設定を変えない。

## 記事・画像・URL・SEO

- 公開WordPressの19記事＋固定3ページは、保存済みスナップショットとslug・更新日時・正規化本文ハッシュが22/22一致。下書き・非公開投稿は公開APIから確認できない。
- Astroの既存23パス（トップ＋19記事＋固定3）、末尾スラッシュを維持。本文、frontmatter、画像素材、alt文言は変更していない。
- previewの19枚のWebPはすべて200・image/webp・非空。19枚のローカル検査も1600×900、容量、固有性、altを通過。
- 旧WordPress画像26件はGETで200・image/*・非空。現行本文の7画像参照は依然Xserverに依存する。26件には旧アイキャッチも含まれ、復旧用の継続検査対象として保持する。
- 記事のtitle / description / H1 / canonical / OGP / Twitter / BlogPosting / BreadcrumbList、既知内部リンク、前後記事、カテゴリを検証。
- 本番用sitemapは本番originの28 URL、RSSは19件。404・preview URLを含まない。
- 本番WordPressの `/feed/`、`/page/2/`、`/category/career/page/2/` は現在200。既存previewでは404のため、旧URL用301を追加した。
- `/wp-sitemap.xml`、`/sitemap.xml` はWordPressで末尾スラッシュへの301がある。新しいXML側へ戻す転送も用意した。
- 旧コメントfeedは投稿RSSへ集約する既存ローカル案を継承。未知カテゴリや任意の存在しない記事をトップへ転送せず、404を維持する。

## 準備した修正

1. 全環境のHTTPヘッダーをnoindexにし、**productionビルドを正確な `calmapercorso.com` で配信する場合だけ**除外する。他ホスト、workers.dev、バージョンURLはnoindex。preview/candidateは本番ホストでもnoindexを維持する。
2. production指定なのに `PUBLIC_SITE_URL` が本番originと違う場合はビルドを失敗させる。
3. robotsはクロールを許可し、クローラーがmeta/HTTPのnoindexを読めるようにする。robotsのDisallowは検索除外の代用にしない。現在の公開previewは旧Disallowのままで、修正版の公開適用は未実施。
4. 候補成果物を `dist-candidate/` と専用設定 `wrangler.candidate.jsonc` に分離。`deploy:production-candidate` がproduction名のWorkerを更新してしまう旧動作を廃止し、常時noindexの候補コマンドへ統一する。
5. GitHubのpreviewデプロイ前に `pnpm test` を必須化し、対象設定ファイルを明示。PRのCIでは候補・本番ビルドとローカルHTTP検査も実行する。
6. フィード、ページ送り、旧sitemapを301へ。元案は別の既存ローカル作業 `Cloudflare移行計画` の `e9767b0`。該当転送だけを再検討して取り込み、同コミットの写真・ホームデザイン変更は未取り込み。元フォルダは変更していない。
7. CIのUTC環境で公開日が前日にずれる問題を `Asia/Tokyo` 指定で修正。元日時は変更せず、UTCビルドでも日本の元公開日と一致することを検証。
8. previewのデフォルトOGP画像をpreview originへ修正。本番側にまだない新画像パスを参照する問題を解消する。
9. 監査スクリプトのアイキャッチ判定を現行WebPへ更新し、日付別フォルダへ出力できるようにして過去の記録を保持する。

ヘッダーのホスト別規則と適用順序は[Cloudflare公式仕様](https://developers.cloudflare.com/workers/static-assets/headers/)に従う。noindexとrobotsの関係は[Google公式説明](https://developers.google.com/search/docs/crawling-indexing/block-indexing)に基づく。301は[Static Assetsのredirect仕様](https://developers.cloudflare.com/workers/static-assets/redirects/)を使用する。

## 検証結果と限界

| 検証 | 結果 |
|---|---|
| `pnpm check` | 0 errors / warnings / hints |
| `TZ=UTC pnpm build` ＋ `pnpm test` | 成功。19記事・固定3・既存23URL・SEO・28 sitemap・19 RSS・画像 |
| `pnpm test:candidate` | 成功。専用出力、candidate canonical、meta/header noindex、フォーム設定 |
| `pnpm test:production` | 成功。本番canonical、404のnoindex、GAタグ、フォーム、XML |
| `pnpm test:release:http` | 成功。3構成・計8ホスト条件、各28ページ、旧URL15パターンの301、末尾スラッシュ、未知URL404 |
| `AUDIT_REPORT_DIR=docs/migration/audit-2026-11-28 pnpm audit:prelaunch` | 成功。公開preview29応答・WordPress22件・旧画像26件 |
| `pnpm verify:production-images` | 成功。公開ドメインの旧26画像 |
| 公開preview追加画像GET | 新WebP19/19成功 |
| 公開WordPressの既存URL GET | 23/23成功 |
| モバイル | Chrome 375px。全19記事、固定3、カテゴリ3、トップ、記事一覧に横はみ出しなし。メニュー展開を確認 |
| 修正後ローカル表示 | 375pxとデスクトップ1920pxで目視。長文と表、日付を確認。表は375pxでコンテナ347px内を横スクロール |
| 最新mainのGitHub Actions | [CI成功](https://github.com/ozi1048/personal-log-site/actions/runs/34743338865)、[previewデプロイ成功](https://github.com/ozi1048/personal-log-site/actions/runs/34743338845) |

上記HTTP検査はローカルのCloudflare配信エンジンを使用し、実公開しない。WranglerのローカルプロキシはHostヘッダーを書き換えるため、`--local-upstream` で各ホストを指定した。通信先は常にループバック。

`pnpm test:preview` は修正版robots Allowを期待するため、未更新の公開previewの旧Disallowで失敗することを確認した。noindexが消えた失敗ではない。修正版をpreviewへ適用した後の再検査が必要。候補の実HTTPスクリプトは安全な専用候補URLへ変更しており、新候補の外部HTTP検査は未実施。

iPhone Safari / Android Chrome実機、Formspree実送信と通知着信、Turnstileの許可ホスト、GA4受信、Search Console所有権とインデックス状態、バックアップ復元は未確認。今回のフォーム操作でメールを送っていない。
公開HTTPの成功は、切り替え後の画像除外ルートの動作や将来の安定稼働を保証しない。

## 次にユーザーが行う管理画面操作

順序は以下を目安にする。本番切替・メール設定変更・サーバー解約は、この文書を根拠に実行しない。

1. **Cloudflare > Workers & Pages > `personal-log-site-production` > ドメインとルート**: 旧Workerの本番接続がないことを確認後、不要なworkers.dev/プレビューURLの公開停止を検討する。停止するかnoindex版へ更新するまで、現在の旧URLは検索可能な設定のまま。今回のコード修正だけで既存デプロイは変わらない。
2. **Cloudflare Registrar / Xserverドメイン管理**: 移管承認メール・移管ステータスを確認。Cloudflare画面では移管申請済みで解放待ち。新規申請・取り消し・解約の追加操作は不要。
3. **Xserver**: WordPress DB、wp-content、設定ファイルの完全バックアップを取得し、展開・復元手順・保管先を確認。本文画像と復旧先が残るため、サーバーは維持する。
4. **Google Search Console**: 既存プロパティの所有権確認方法と現在の正しいDNS TXT値を確認する。記録済み値を無条件に再利用せず照合する。確認後、別途DNS変更を行う段階でCloudflareへ追加する。HTMLファイル確認を使用中なら、正確なファイル名・内容が必要。現状は不明。
5. **Cloudflare DNS / SSL / Workersルート（公開前）**: 現行DNSを保存。Xserverの証明書を確認し、Full (strict)の利用条件を確認する。画像の `/wp-content/uploads/*` をWorkerなしにする除外ルートを先に準備・確認する。現状は未登録なので、包括Worker接続を先に行わない。メールレコードは今回触らない。
6. **Formspree / Turnstile / Google**: 本番hostnameの許可、外部通知先、試験送信と着信、GA4の既存Measurement ID、Search Consoleを再確認。候補ホストの一時許可が必要なら別途実施し、試験後に戻す。
7. **スマートフォン実機**: iPhone SafariとAndroid Chromeで長文、表、メニュー、問い合わせを確認する。

公開時は、DNS変更とは別に明示的な公開許可を得た後、確定コミット・Workerバージョンを記録し、既存の切替計画に従う。包括ルート接続直後に既存23 URLと旧26画像を再検査し、失敗時は包括ルート解除でWordPressへ戻す。

## 証跡

- [公開previewの全ページ監査](audit-2026-11-28/prelaunch-page-audit.csv)
- [WordPress本文の差分照合](audit-2026-11-28/wordpress-live-diff.csv)
- [旧画像のHTTP監査](audit-2026-11-28/image-http-audit.csv)
- [公開DNS・旧URL・旧候補Worker・19画像・既存23URLの応答](audit-2026-11-28/live-release-state.json)

証跡は2026-11-28時点の読み取り結果。Cloudflare管理画面の確認事項は本書に転記し、秘密鍵・認証情報・フォーム個人情報は保存していない。
