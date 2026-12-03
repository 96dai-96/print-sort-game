# AGENTS.md — プリント仕分け大作戦（仮） 開発規範

このリポジトリで自律型コーディングエージェント（Antigravity 等）が作業する際は、以下の規範を厳守すること。

## 1. 言語・コメント規約
- ユーザーとの対話、計画書、コード内コメント、Docstring は**必ず日本語**で記述する。
- 構文・識別子（変数名・関数名・型名）・技術用語は英語のまま維持する。

## 2. アーキテクチャと責務分離
- `src/types/`：ドメイン型（`game.ts`）および Supabase 生成型（`database.types.ts`）のみを配置する。
- `src/domain/`：React やブラウザDOM・外部通信に依存しない純粋なゲームロジック（プリント生成・正誤判定・スコア計算・ランク判定等）を配置し、Vitest で単体テスト可能に保つ。
- `src/lib/`・`src/services/`：Supabase クライアント初期化および DB 通信・認証ロジックを閉じ込める。UI コンポーネントから直接クエリを組み立てない。
- `src/components/`：画面描画とユーザー入力イベントのみを担当する。
- `prototype/`：第9回モックアップの退避領域であり、本番ビルド対象に含めない。

## 3. 型安全性と禁止事項
- `tsconfig.json` の `strict: true` および `noUncheckedIndexedAccess: true` を維持し、緩和しない。
- **`any` 型の使用を禁止**する。
- **秘密鍵・認証情報の直書き禁止**：`service_role` キーはフロントエンドで絶対に使用しない。環境変数は `.env.local`（`.gitignore` 対象）または Vercel 管理画面でのみ管理する。
- Supabase の公開テーブルでは必ず **RLS（Row Level Security）を有効化**し、最小権限ポリシーを設定する。

## 4. 開発ワークフローと検証ゲート
- 大きな変更や新機能追加の前に、必ず変更計画を作成して開発者の合意を得てから編集に着手する。
- 実装完了後、以下の検証コマンドをすべて実行し、エラーゼロを確認してから完了報告する：
  1. `npm run typecheck`（`tsc --noEmit`）
  2. `npm run test`（`vitest run`）
  3. `npm run build`（`vite build`）
