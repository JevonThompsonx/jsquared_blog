ALTER TABLE `wishlist_places` ADD `adventurelog_location_id` text;--> statement-breakpoint
ALTER TABLE `wishlist_places` ADD `adventurelog_updated_at` integer;--> statement-breakpoint
ALTER TABLE `wishlist_places` ADD `adventurelog_synced_at` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `wishlist_places_adventurelog_location_id_unique` ON `wishlist_places` (`adventurelog_location_id`);