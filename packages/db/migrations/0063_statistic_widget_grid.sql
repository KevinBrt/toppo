ALTER TABLE "statistic_widgets" DROP CONSTRAINT "statistic_widgets_width_check";--> statement-breakpoint
ALTER TABLE "statistic_widgets" DROP CONSTRAINT "statistic_widgets_height_check";--> statement-breakpoint
-- The grid goes from 4 columns to 12, and its rows to half their height: a chart keeps the place
-- it took on the page, three times as many columns and twice as many rows.
UPDATE "statistic_widgets" SET "width" = "width" * 3, "height" = "height" * 2;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ALTER COLUMN "width" SET DEFAULT 6;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ALTER COLUMN "height" SET DEFAULT 4;--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_width_check" CHECK ("statistic_widgets"."width" between 2 and 12);--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_height_check" CHECK ("statistic_widgets"."height" between 2 and 12);