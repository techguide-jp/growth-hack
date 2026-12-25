# API設計（REST例）

> SvelteKit想定: `/src/routes/api/**/+server.ts` で実装しやすい粒度

## 1. 認証/ユーザ

- `GET /api/me`
- `PUT /api/me/profile` で表示名、自己紹介、ウェブサイトを保存する。
- `GET /api/me/preferences`
- `PUT /api/me/preferences`
- `GET /api/me/notification-settings`
- `PUT /api/me/notification-settings`

## 2. イベント/告知

- `GET /api/events`
- `GET /api/events/:eventId`
- `POST /api/admin/events`
- `PATCH /api/admin/events/:eventId`
- `POST /api/admin/announcements`
- `GET /api/announcements?eventId=`

## 3. プロジェクト

- 作成と編集・公開は `/projects/new` と `/projects/:id/edit` の SvelteKit フォームアクションで受ける。ステータスは `statusIntent` から決定する。編集フォームに `eventsEditable` も `eventIds` もなければ関連を変更しない。
- `GET /api/tags` は公開中の作品数をタグごとに集計。タグ検索は大文字小文字を区別しない完全一致。
- `GET /api/projects?eventId=&tag=&q=&sort=updated_desc|new_desc|support_desc|cheer_desc|review_desc`
- `GET /api/projects/:projectId`

### 画像アップロード（スクショ）

- `POST /api/uploads/images` と `POST /api/uploads/images/cleanup` で画像の準備と未参照画像の削除を扱う。作品の保存時に画像の参照先と表示順を確定する。

## 4. 更新投稿（リリースノート）

- `POST /api/projects/:projectId/updates`
- `GET /api/projects/:projectId/updates`

## 5. コメント（汎用）

- `POST /api/comments`
  - body: `{ targetType, targetId, body }`
- `GET /api/comments?targetType=&targetId=`

## 6. レビュー

- `POST /api/projects/:projectId/reviews`
- `GET /api/projects/:projectId/reviews`

## 7. リアクション（5種）

- `POST /api/reactions`
  - body: `{ targetType, targetId, kind }`
- `DELETE /api/reactions`
  - body: `{ targetType, targetId, kind }`

## 8. フォロー

- `POST /api/follows`
- `DELETE /api/follows`

## 9. 支援

### 外部支援リンク

- `POST /api/projects/:projectId/support-links`
- `GET /api/projects/:projectId/support-links`
- `DELETE /api/support-links/:id`（オーナーのみ）

### 支援記録

- `GET /api/projects/:projectId/support-records` は確定額と閲覧可能な記録を返す。取引参照IDは本人向けAPIでのみ取得できる。
- `POST /api/projects/:projectId/support-records`
  - 支援者が作成 → `awaiting_owner`
- `POST /api/support-records/:recordId/owner-confirm`
  - 受領側が確定 → `confirmed`
- `POST /api/support-records/:recordId/cancel`
  - 支援者のみ（確定前）
- `POST /api/support-records/:recordId/reject`
  - オーナーのみ（確定前）
- `GET /api/me/support-records?type=supported|received`

## 10. 仲間募集/参加申請

- `POST /api/projects/:projectId/help-wanted`
- `PATCH /api/help-wanted/:id`
- `POST /api/projects/:projectId/join-requests`
- `PATCH /api/join-requests/:id`（承認/却下）

## 11. タイムライン

- `GET /api/timeline?scope=global|following|event|project&id=&cursor=`
  - 自動生成された `project_created`、`project_update`、`goal_completed` も返す。
- `POST /api/timeline`
  - body: `{ type, title?, body?, projectId?, eventId?, questionMeta? }`
  - `type` は `progress | question | showcase` のみ受け付ける
- `GET /api/timeline/:postId` は投稿詳細を返す。自動生成の投稿は対象作品の公開中のみ表示する。
- `scope=project|event` には `id` が必要。イベント別はイベントを直接指定した投稿と、そのイベントの公開作品の投稿を含む。`cursor` は前ページの `nextCursor` を使う。
- 投稿の作品指定は公開作品のオーナー、承認済み contributor に限る。フォロー中フィード、詳細、プロフィールで同じ投稿者・関連作品を表示する。
- `POST /api/timeline/:postId/solve`
  - body: `{ acceptedCommentId }`

## 12. アクティビティ/プレゼンス

- `GET /api/activity?scope=global|following&cursor=`
- `POST /api/presence/ping`
- `PUT /api/presence`
  - body: `{ statusText?, nowProjectId? }`

## 13. メッセージ

- `GET /api/messages/conversations`
- `POST /api/messages/conversations`
  - body (direct): `{ type: "direct", userId }`
  - body (project): `{ type: "project", projectId }`
- `GET /api/messages/conversations/:id/messages?cursor=`
- `POST /api/messages/conversations/:id/messages`
- `POST /api/messages/conversations/:id/read` で `messageId` まで既読にする。指定しないと最新まで既読にする。

## 14. 通知

- `GET /api/notifications`
- `POST /api/notifications/:id/read`
- `POST /api/notifications/read` でログイン中のユーザーの通知をすべて既読にする。
- `GET /api/cron/outbox` は配信待ちのメールを処理する。認証には `CRON_SECRET` を Bearer トークンに指定する。

## 15. ゴールと応援

- `GET /api/projects/:projectId/goals` は公開作品のゴール、応援数、本人の応援状態を返す。
- `POST /api/projects/:projectId/goals` は `title` と任意の `description`、`dueDate`（YYYY-MM-DD）を受け取る。
- `POST /api/goals/:id/cheer` は未達成のゴールを応援する。複数回送信しても1人分になる。
- `POST /api/goals/:id/complete` は達成記録、タイムライン投稿、通知をまとめて確定する。達成済みの場合は HTTP 409 を返す。
