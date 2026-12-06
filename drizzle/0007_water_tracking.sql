CREATE TABLE `water_check` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`checked_at` integer NOT NULL,
	`left_ml` integer,
	`refilled_to_ml` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pet_id`) REFERENCES `pet`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "water_check_left_ml" CHECK("water_check"."left_ml" >= 0),
	CONSTRAINT "water_check_refilled_to_ml" CHECK("water_check"."refilled_to_ml" >= 0),
	CONSTRAINT "water_check_has_amount" CHECK("water_check"."left_ml" IS NOT NULL OR "water_check"."refilled_to_ml" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `water_check_pet_checked_at` ON `water_check` (`pet_id`,`checked_at`);--> statement-breakpoint
ALTER TABLE `food` ADD `moisture_pct` integer;--> statement-breakpoint
ALTER TABLE `food_type` ADD `typical_moisture_pct` integer;--> statement-breakpoint
ALTER TABLE `pet` ADD `water_tracking_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `pet` ADD `water_evaporation_ml_per_day` integer DEFAULT 10 NOT NULL;