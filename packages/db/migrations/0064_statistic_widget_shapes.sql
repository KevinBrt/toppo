ALTER TABLE "statistic_widgets" DROP CONSTRAINT "statistic_widgets_shape_check";--> statement-breakpoint
-- Columns stand for any grouping now, weeks among them: a chart of columns by week stays what it
-- was, under the name of its shape.
UPDATE "statistic_widgets" SET "shape" = 'columns' WHERE "shape" = 'weeks';--> statement-breakpoint
ALTER TABLE "statistic_widgets" ADD CONSTRAINT "statistic_widgets_shape_check" CHECK ("statistic_widgets"."shape" in ('number', 'bars', 'columns', 'donut', 'line', 'flow'));
