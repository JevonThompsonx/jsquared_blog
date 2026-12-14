CREATE TABLE `post_travel_links` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`label` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `post_travel_links_post_id_idx` ON `post_travel_links` (`post_id`);--> statement-breakpoint
CREATE INDEX `post_travel_links_target_idx` ON `post_travel_links` (`target_type`,`target_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `post_travel_links_post_target_unique` ON `post_travel_links` (`post_id`,`target_type`,`target_id`);--> statement-breakpoint
CREATE TABLE `travel_published_trips` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`slug` text NOT NULL,
	`published_at` integer NOT NULL,
	`show_costs` integer DEFAULT false NOT NULL,
	`show_reservations` integer DEFAULT false NOT NULL,
	`show_notes` integer DEFAULT true NOT NULL,
	`published_by_user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`published_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `travel_published_trips_collection_id_unique` ON `travel_published_trips` (`collection_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `travel_published_trips_slug_unique` ON `travel_published_trips` (`slug`);--> statement-breakpoint
CREATE INDEX `travel_published_trips_published_at_idx` ON `travel_published_trips` (`published_at`);--> statement-breakpoint
CREATE INDEX `travel_published_trips_published_by_idx` ON `travel_published_trips` (`published_by_user_id`);