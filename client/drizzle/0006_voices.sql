CREATE TABLE "voices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"starter" text DEFAULT 'blank' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "voices" ADD CONSTRAINT "voices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Backfill: every existing user gets one voice, and all their rows move into it.
INSERT INTO "voices" ("user_id", "name", "starter") SELECT "id", 'My voice', 'blank' FROM "users";--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "voice_id" uuid;--> statement-breakpoint
ALTER TABLE "profile_jobs" ADD COLUMN "voice_id" uuid;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "voice_id" uuid;--> statement-breakpoint
ALTER TABLE "samples" ADD COLUMN "voice_id" uuid;--> statement-breakpoint
UPDATE "interviews" t SET "voice_id" = v."id" FROM "voices" v WHERE v."user_id" = t."user_id";--> statement-breakpoint
UPDATE "profile_jobs" t SET "voice_id" = v."id" FROM "voices" v WHERE v."user_id" = t."user_id";--> statement-breakpoint
UPDATE "profiles" t SET "voice_id" = v."id" FROM "voices" v WHERE v."user_id" = t."user_id";--> statement-breakpoint
UPDATE "samples" t SET "voice_id" = v."id" FROM "voices" v WHERE v."user_id" = t."user_id";--> statement-breakpoint
ALTER TABLE "interviews" ALTER COLUMN "voice_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_jobs" ALTER COLUMN "voice_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ALTER COLUMN "voice_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "samples" ALTER COLUMN "voice_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_voice_id_voices_id_fk" FOREIGN KEY ("voice_id") REFERENCES "public"."voices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_jobs" ADD CONSTRAINT "profile_jobs_voice_id_voices_id_fk" FOREIGN KEY ("voice_id") REFERENCES "public"."voices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_voice_id_voices_id_fk" FOREIGN KEY ("voice_id") REFERENCES "public"."voices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_voice_id_voices_id_fk" FOREIGN KEY ("voice_id") REFERENCES "public"."voices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DROP INDEX "profiles_user_version";--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_voice_version" ON "profiles" USING btree ("voice_id","version");
