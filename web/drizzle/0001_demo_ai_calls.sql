CREATE TABLE "ai_calls" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitor" text NOT NULL,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ai_calls_visitor_idx" ON "ai_calls" USING btree ("visitor","created_at");--> statement-breakpoint
CREATE INDEX "ai_calls_ip_idx" ON "ai_calls" USING btree ("ip","created_at");--> statement-breakpoint
CREATE INDEX "ai_calls_created_idx" ON "ai_calls" USING btree ("created_at");