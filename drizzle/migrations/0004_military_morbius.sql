ALTER TYPE "public"."timeline_post_type" ADD VALUE 'project_update';--> statement-breakpoint
ALTER TYPE "public"."timeline_post_type" ADD VALUE 'goal_completed';--> statement-breakpoint
CREATE TABLE "goal_cheers" (
	"goal_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_cheers_goal_id_user_id_pk" PRIMARY KEY("goal_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "project_goals" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"due_date" date,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posting_limits" (
	"user_id" text NOT NULL,
	"category" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL,
	CONSTRAINT "posting_limits_user_id_category_pk" PRIMARY KEY("user_id","category")
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "thread_key" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "last_error" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "recipient_user_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "first_published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bio" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "website" text;--> statement-breakpoint
ALTER TABLE "goal_cheers" ADD CONSTRAINT "goal_cheers_goal_id_project_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."project_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_cheers" ADD CONSTRAINT "goal_cheers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_goals" ADD CONSTRAINT "project_goals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posting_limits" ADD CONSTRAINT "posting_limits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_project_idx" ON "project_goals" USING btree ("project_id","created_at");--> statement-breakpoint
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_thread_key_unique" UNIQUE("thread_key");--> statement-breakpoint
-- 過去に公開した作品を新規作品として再掲しない。旧データには初回公開日時がない。
UPDATE "projects" SET "first_published_at" = "created_at" WHERE "status" IN ('published', 'archived');
--> statement-breakpoint
-- 既存の1対1会話・作品会話も再利用する。重複時は古い履歴を消さず直近の会話を選ぶ。
WITH threads AS (
  SELECT c.id, c.updated_at, CASE
    WHEN c.type='project' AND c.project_id IS NOT NULL THEN 'project:' || c.project_id
    WHEN c.type='direct' AND count(m.user_id)=2 THEN 'direct:' || to_json(array_agg(m.user_id ORDER BY m.user_id COLLATE "C"))::text
    END AS key
  FROM conversations c LEFT JOIN conversation_members m ON m.conversation_id=c.id
  GROUP BY c.id
), latest AS (
  SELECT DISTINCT ON (key) id, key FROM threads WHERE key IS NOT NULL ORDER BY key,updated_at DESC,id
)
UPDATE conversations SET thread_key=latest.key FROM latest WHERE conversations.id=latest.id;
