PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_food` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`brand` text,
	`name` text NOT NULL,
	`photo_id` integer,
	`pet_type_id` integer,
	`food_type_id` integer NOT NULL,
	`kcal_per_kg` integer NOT NULL,
	`moisture_pct` integer,
	`portion_name` text,
	`portion_g` integer,
	`stock_unit` text DEFAULT 'g' NOT NULL,
	`stock_g` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`photo_id`) REFERENCES `image`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pet_type_id`) REFERENCES `pet_type`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`food_type_id`) REFERENCES `food_type`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "food_kcal_per_kg" CHECK("__new_food"."kcal_per_kg" > 0),
	CONSTRAINT "food_moisture_pct" CHECK("__new_food"."moisture_pct" BETWEEN 0 AND 100),
	CONSTRAINT "food_portion_g" CHECK("__new_food"."portion_g" > 0),
	CONSTRAINT "food_stock_unit" CHECK("__new_food"."stock_unit" IN ('g', 'portion')),
	CONSTRAINT "food_portion_unit_has_portion" CHECK("__new_food"."stock_unit" <> 'portion' OR ("__new_food"."portion_name" IS NOT NULL AND "__new_food"."portion_g" IS NOT NULL))
);
--> statement-breakpoint
INSERT INTO `__new_food`("id", "brand", "name", "photo_id", "pet_type_id", "food_type_id", "kcal_per_kg", "moisture_pct", "portion_name", "portion_g", "stock_unit", "stock_g", "archived_at") SELECT "id", "brand", "name", "photo_id", "pet_type_id", "food_type_id", "kcal_per_kg", "moisture_pct", "portion_name", "portion_g", "stock_unit", "stock_g", "archived_at" FROM `food`;--> statement-breakpoint
DROP TABLE `food`;--> statement-breakpoint
ALTER TABLE `__new_food` RENAME TO `food`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_food_type` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text,
	`system_key` text,
	`leftover_returns_to_stock` integer NOT NULL,
	`typical_moisture_pct` integer,
	`archived_at` integer,
	CONSTRAINT "food_type_system_key" CHECK("__new_food_type"."system_key" IN ('wet', 'dry')),
	CONSTRAINT "food_type_typical_moisture_pct" CHECK("__new_food_type"."typical_moisture_pct" BETWEEN 0 AND 100),
	CONSTRAINT "food_type_labelled" CHECK("__new_food_type"."system_key" IS NOT NULL OR "__new_food_type"."name" IS NOT NULL)
);
--> statement-breakpoint
INSERT INTO `__new_food_type`("id", "name", "system_key", "leftover_returns_to_stock", "typical_moisture_pct", "archived_at") SELECT "id", "name", "system_key", "leftover_returns_to_stock", "typical_moisture_pct", "archived_at" FROM `food_type`;--> statement-breakpoint
DROP TABLE `food_type`;--> statement-breakpoint
ALTER TABLE `__new_food_type` RENAME TO `food_type`;--> statement-breakpoint
CREATE UNIQUE INDEX `food_type_system_key_unique` ON `food_type` (`system_key`);--> statement-breakpoint
CREATE TABLE `__new_pet` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`pet_type_id` integer NOT NULL,
	`photo_id` integer,
	`birth_date` text NOT NULL,
	`birth_date_precision` text NOT NULL,
	`neutered` integer NOT NULL,
	`activity_level` text NOT NULL,
	`goal` text NOT NULL,
	`target_weight_g` integer,
	`goal_set_on` text,
	`age_prompt_months` integer,
	`water_tracking_enabled` integer DEFAULT false NOT NULL,
	`water_evaporation_ml_per_day` integer DEFAULT 10 NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`pet_type_id`) REFERENCES `pet_type`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`photo_id`) REFERENCES `image`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "pet_birth_date" CHECK("__new_pet"."birth_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "pet_birth_date_precision" CHECK("__new_pet"."birth_date_precision" IN ('exact', 'year', 'estimated')),
	CONSTRAINT "pet_activity_level" CHECK("__new_pet"."activity_level" IN ('inactive', 'normal', 'active')),
	CONSTRAINT "pet_goal" CHECK("__new_pet"."goal" IN ('maintain', 'lose', 'gain')),
	CONSTRAINT "pet_target_weight_g" CHECK("__new_pet"."target_weight_g" > 0),
	CONSTRAINT "pet_goal_set_on" CHECK("__new_pet"."goal_set_on" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "pet_goal_has_target_weight" CHECK("__new_pet"."goal" = 'maintain' OR "__new_pet"."target_weight_g" IS NOT NULL),
	CONSTRAINT "pet_water_evaporation_ml_per_day" CHECK("__new_pet"."water_evaporation_ml_per_day" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_pet`("id", "name", "pet_type_id", "photo_id", "birth_date", "birth_date_precision", "neutered", "activity_level", "goal", "target_weight_g", "goal_set_on", "age_prompt_months", "water_tracking_enabled", "water_evaporation_ml_per_day", "archived_at") SELECT "id", "name", "pet_type_id", "photo_id", "birth_date", "birth_date_precision", "neutered", "activity_level", "goal", "target_weight_g", "goal_set_on", "age_prompt_months", "water_tracking_enabled", "water_evaporation_ml_per_day", "archived_at" FROM `pet`;--> statement-breakpoint
DROP TABLE `pet`;--> statement-breakpoint
ALTER TABLE `__new_pet` RENAME TO `pet`;