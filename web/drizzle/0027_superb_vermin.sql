CREATE TABLE `account_deletion_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id_hash` text NOT NULL,
	`email_hash` text NOT NULL,
	`deleted_at` integer NOT NULL,
	`comments_deleted` integer DEFAULT 0 NOT NULL,
	`comment_likes_deleted` integer DEFAULT 0 NOT NULL,
	`bookmarks_deleted` integer DEFAULT 0 NOT NULL,
	`auth_accounts_deleted` integer DEFAULT 0 NOT NULL,
	`profile_deleted` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `account_deletion_audit_deleted_at_idx` ON `account_deletion_audit` (`deleted_at`);--> statement-breakpoint
CREATE INDEX `account_deletion_audit_email_hash_idx` ON `account_deletion_audit` (`email_hash`);