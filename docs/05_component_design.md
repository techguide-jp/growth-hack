# コンポーネント設計（SvelteKit）

## 1. ページ構成（SvelteKit）

- `/src/routes/+layout.svelte`（グローバルレイアウト）
- `/src/routes/+page.svelte`（ホーム）
- `/src/routes/timeline/+page.svelte`
- `/src/routes/projects/+page.svelte`（一覧）
- `/src/routes/projects/[id]/+page.svelte`（詳細）
- `/src/routes/messages/+page.svelte`（会話一覧）
- `/src/routes/messages/[id]/+page.svelte`（スレッド）
- `/src/routes/users/[id]/+page.svelte`（公開プロフィール）
- `/src/routes/events/[id]/+page.svelte`（イベントルーム）
- `/src/routes/dashboard/+page.svelte`
- `/src/routes/notifications/+page.svelte`
- `/src/routes/settings/+page.svelte`
- `/src/routes/admin/+page.svelte`

## 2. 主要UIコンポーネント

### 2.1 タイムライン

- `TimelineComposer.svelte`
  - type切替（進捗/相談/見せびらかし）
  - 相談テンプレ入力（固定）
- `TimelinePostCard.svelte`
  - 投稿表示、関連プロジェクト/イベント表示
- `CommentSection.svelte` でコメント・ベスト回答選択・解決済み表示を扱う。作品と更新にも使用する。
- `ReactionBar.svelte` で5種類のリアクションを登録・解除する。

### 2.2 プロジェクト

- `ProjectCard.svelte` は作品の概要、作者とタグ検索へのリンクを表示する。
- `ProjectEditorForm.svelte` が基本情報、画像、タグとイベントの編集を受け持つ。`ProjectTagInput.svelte` は候補をクリックまたは矢印キーと Enter で追加する。
- `ProjectTabs.svelte` でURLのタブを切り替える。概要と画像は詳細ページに表示する。
- `ProjectCommunity.svelte` が更新・レビュー・コメント・ロードマップを表示し、メンバー会話への入口を提供する。
- `SupportPanel.svelte` では外部リンク、支援の記録、一覧と確定合計を扱う。確定・取消・却下の操作はダッシュボードと共通の `SupportActions.svelte` が担当する。
- `Collaboration.svelte` は仲間募集・参加申請とオーナーによる審査を扱う。
- `Follow.svelte` と `ActivityGraph.svelte` は作品とプロフィールで共有する。

### 2.3 メッセージと通知

- `/messages` は会話ごとの最新メッセージ・未読数を表示する。スレッドでは最新画面を開いたときに表示済みのメッセージまで既読にする。
- `/notifications` の表示時に未読の通知があれば一括既読APIを呼び、成功後に一覧と `+layout.svelte` の未読数を更新する。失敗したら未読表示を残して再試行を案内する。
- JSON形式の送信には `ApiForm.svelte` を使用する。送信中の操作を制限し、失敗時にフォームの値を保持する。

### 2.4 運営

- 管理画面では `EventForm.svelte` からイベントを作成・変更する。告知は全体または公開中のイベントを明示して配信する。
- `Notices.svelte` で対象に応じた告知をホーム・イベント一覧・イベントルームに表示する。

## 3. 状態管理

- `src/lib/stores/session.ts` はログイン中の表示に使う。サーバーでは `event.locals` で認証を確認する。
- フォーカス、通知設定、未読数はレイアウトのサーバー処理から渡す。ページごとの表示内容は各ルートの `+page.server.ts` から取得する。
- `src/lib/server/community/` と `src/lib/server/repositories/` で権限判定・保存・集計を行う。通知は対象の書き込みと同じトランザクションで登録する。

## 4. 実装上の注意

- フォーカスUIは「表示/並び替え」だけに留め、機能制限はしない
- コメント/リアクションは target_type を共通化して拡張しやすくする
- メッセージは参加者チェックを必ずサーバ側で行う
