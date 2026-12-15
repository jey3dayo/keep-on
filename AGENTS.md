# KeepOn

習慣トラッキング PWA。Next.js 16 + Cloudflare Workers (D1) + Drizzle ORM + Cloudflare Access。

プロダクト機能と[コマンド一覧](README.md#コマンド)は README、層構造やドメインごとの詳細規約は `.claude/rules/*.md`（`code-style` / `directory-structure` / `tech-stack` / `security` / `dotenvx` / `testing` / `debugging` / `troubleshooting` / `cloudflare-deployment` など）にある。必要になった時点で該当ファイルを読む。

未解決事項は `todo.txt`（完了後 `done.txt` へ archive）、監査由来の実装計画は[計画一覧](plans/README.md)。

## 踏むと痛い落とし穴

コードを読めば分かることは書かない。以下は読んでも分からず、外すと壊れるもの。

- **`.env.keys` は絶対にコミットしない**（`.env` は dotenvx で暗号化済みなのでコミット可）。コマンドは `pnpm env:run --` 経由で実行する
- **pnpm の 24 時間リリースゲート（`minimumReleaseAge`, strict）を `minimumReleaseAgeExclude` で貫通させない**。過去に radix の壊れリリースが混入してビルドが全滅した。成熟済みの最新版へ差し替えるか 24 時間待つ。pnpm 本体のバンプは独立コミットにする
- **`src/components/ui/`（shadcn/ui）は直接編集しない**。カスタマイズは `src/components/` 直下か `basics/` にラッパーを作る。text 系フォーム入力は `@/components/basics/Input`（パスワードマネージャー対応済み。hidden / time など native 特殊 input は対象外）
- **iOS standalone の表示は Chrome では検証できない**（`env(safe-area-inset-*)` が常に 0）。Xcode Simulator の実 WebKit で検証する。手順と既知の CSS 罠（`html`/`body` 両方に背景、`overflow-hidden` 内の `backdrop-filter`、`position: fixed` と safe-area）は `.claude/rules/debugging.md`

## Known Non-Issues（報告・修正不要）

- 依存の入れ替え直後に IDE 診断が `Cannot find module 'next'` を大量に出す → LSP の古い状態。`pnpm exec tsc --noEmit` の結果を正とする
- biome バイナリ更新直後に `lint:biome` が一度だけ失敗する → 再実行で解消。連続失敗時のみ調査

## 検証ゲート

作業中は touched file の format と関連テストのみ。push 前は [pre-push フック](lefthook.yml)が変更ファイルに応じて `lint:types` → `test:types` → `test:e2e:types` → `lint:biome` → `test:ci` → `test:storybook:ci` → `build:ci` の該当ジョブを実行する（`build:ci` は常に実行）。手動で回すなら `mise run check`（format + lint）/ `mise run ci`（CI 相当）。

## 開発開始

[README のセットアップ](README.md#セットアップ)に従う（依存 → 環境変数 → スキーマ同期 → `pnpm env:run -- pnpm dev`）。

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
