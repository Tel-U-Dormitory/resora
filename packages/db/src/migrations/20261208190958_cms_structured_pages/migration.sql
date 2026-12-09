CREATE TABLE "cms_structured_page_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"section_key" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_structured_page_audits_action_valid" CHECK ("action" IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED', 'BOOTSTRAPPED')),
	CONSTRAINT "cms_structured_page_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "cms_structured_page_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_structured_pages" (
	"section_key" text PRIMARY KEY,
	"intro" text DEFAULT '' NOT NULL,
	"items" jsonb DEFAULT '[]' NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_published_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"unpublished_at" timestamp with time zone,
	CONSTRAINT "cms_structured_pages_key_valid" CHECK ("section_key" IN ('dorm-life', 'sr-organization', 'sr-roles')),
	CONSTRAINT "cms_structured_pages_items_array" CHECK (jsonb_typeof("items") = 'array'),
	CONSTRAINT "cms_structured_pages_status_valid" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')),
	CONSTRAINT "cms_structured_pages_version_valid" CHECK ("version" > 0),
	CONSTRAINT "cms_structured_pages_publication_consistent" CHECK (("status" = 'DRAFT' AND "published_at" IS NULL AND "first_published_at" IS NULL) OR ("status" = 'PUBLISHED' AND "published_at" IS NOT NULL AND "published_by_user_id" IS NOT NULL AND "first_published_at" IS NOT NULL) OR ("status" = 'UNPUBLISHED' AND "first_published_at" IS NOT NULL AND "unpublished_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "cms_structured_pages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cms_structured_page_audits_key_time_idx" ON "cms_structured_page_audits" ("section_key","created_at");--> statement-breakpoint
ALTER TABLE "cms_structured_page_audits" ADD CONSTRAINT "cms_structured_page_audits_0DzpzAs5Y9Jt_fkey" FOREIGN KEY ("section_key") REFERENCES "cms_structured_pages"("section_key");--> statement-breakpoint
ALTER TABLE "cms_structured_page_audits" ADD CONSTRAINT "cms_structured_page_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_structured_pages" ADD CONSTRAINT "cms_structured_pages_updated_by_user_id_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_structured_pages" ADD CONSTRAINT "cms_structured_pages_published_by_user_id_user_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "user"("id");