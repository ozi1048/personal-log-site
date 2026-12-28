# personal-log-site

`calmapercorso.com` のWordPress過去ログを、Markdown + Astro + Cloudflare Workersへ段階移行するプロジェクトです。

Phase 4まで完了し、本番WordPressを変更せず、公開19記事・固定ページ3件を移行したpreviewサイトと本番切り替え計画を構築しています。本番DNS・本番domain routeは未変更です。

2026-11-28の再監査・現行インフラとの差異・未完了条件は [`docs/migration/release-readiness-2026-11-28.md`](docs/migration/release-readiness-2026-11-28.md) を参照してください。過去のチェック済み印は現在の設定を保証しません。

## 開発

```bash
pnpm install
pnpm dev
```

## build / test

```bash
pnpm build
pnpm test
pnpm test:production
pnpm test:production-candidate:http
pnpm audit:prelaunch
pnpm test:release:http
```

## 環境変数

`.env.example` を参照してください。

- `PUBLIC_SITE_URL`: canonical、sitemap、RSSに使うpreview origin
- `PUBLIC_DEPLOYMENT_ENV`: previewでは`preview`。全ページがnoindexになる
- `PUBLIC_GA_MEASUREMENT_ID`: 将来のGA4設定口。previewでは空のままにする
- `PUBLIC_CONTACT_FORM_ENABLED`: productionで`true`の場合だけFormspree送信を有効化する
- `PUBLIC_TURNSTILE_SITE_KEY`: Turnstileの公開Site Key。Secret Keyはクライアント環境変数やGitHubへ置かない

`production-candidate`はFormspree + Turnstileを有効にしつつ、meta robots、`X-Robots-Tag`、robots.txtでnoindexを維持する。候補Workerは本番routeを持たない別名を使う。

検索除外はHTMLとHTTPヘッダーのnoindexで行い、robots.txtはクロールを許可してnoindexを読めるようにします。本番用成果物でも、検索可能なのは `calmapercorso.com` だけです。`workers.dev`・バージョンURL・他ホストはHTTPヘッダーでnoindexを維持します。

```bash
pnpm test:candidate
pnpm deploy:candidate
```

実送信前に、Turnstile allowed hostnameとFormspree domain制限へ候補の`workers.dev` hostnameを一時追加する。本番切り替え後は候補hostnameを削除し、`calmapercorso.com`だけに戻す。

## コンテンツ

記事は `src/content/posts/{category}/{slug}.md` で管理します。複数カテゴリはfrontmatterの`categories`配列で保持します。URLはフォルダ位置ではなく`slug`から `/{slug}/` を生成します。

## デプロイ

PreviewはCloudflare Workers Static Assetsとして`dist/`を配信します。次のコマンドはpreview Workerだけを更新し、DNSや`calmapercorso.com`のroute設定は使用しません。

```bash
PUBLIC_SITE_URL=https://personal-log-site-preview.cloudflare-migration-plan.workers.dev PUBLIC_DEPLOYMENT_ENV=preview pnpm deploy
```

Phase 4の検証結果は [`docs/migration/phase-4-prelaunch-validation.md`](docs/migration/phase-4-prelaunch-validation.md)、実行前チェックは [`docs/migration/prelaunch-checklist.md`](docs/migration/prelaunch-checklist.md) を参照してください。本番切り替えは明示的な許可があるまで実行しません。

公開候補は`dist-candidate/`へ隔離し、`wrangler.candidate.jsonc`で `personal-log-site-production-candidate` を管理します。`pnpm deploy:production-candidate` は `pnpm deploy:candidate` の別名で、常にnoindexの候補を対象とします。`wrangler.production.jsonc`を使う公開デプロイとは分離しています。今回の監査では、いずれのデプロイも実行していません。

`pnpm test:release:http` は3種類のビルド完了後、ローカルのCloudflare Static Assetsエンジンでホスト別noindex、旧URLの301、末尾スラッシュ、404を検証します。外部公開は行いません。
