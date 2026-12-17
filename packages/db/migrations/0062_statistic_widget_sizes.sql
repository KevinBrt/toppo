ALTER TABLE "statistic_widgets" ADD COLUMN "width" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD COLUMN "height" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_width_check" CHECK ("statistic_widgets"."width" between 1 and 4);--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_height_check" CHECK ("statistic_widgets"."height" between 1 and 4);