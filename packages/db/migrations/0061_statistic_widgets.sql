CREATE TABLE "statistic_widgets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"project_id" uuid,
	"shape" text NOT NULL,
	"question" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "statistic_widgets_user_position_unique" UNIQUE("user_id","position"),
	CONSTRAINT "statistic_widgets_position_check" CHECK ("statistic_widgets"."position" >= 0),
	CONSTRAINT "statistic_widgets_title_not_blank" CHECK (btrim("statistic_widgets"."title") <> ''),
	CONSTRAINT "statistic_widgets_title_length" CHECK (char_length("statistic_widgets"."title") <= 80),
	CONSTRAINT "statistic_widgets_shape_check" CHECK ("statistic_widgets"."shape" in ('number', 'bars', 'weeks', 'flow')),
	CONSTRAINT "statistic_widgets_question_object" CHECK (jsonb_typeof("statistic_widgets"."question") = 'object')
);
--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "statistic_widgets_project_id_idx" ON "statistic_widgets" USING btree ("project_id");