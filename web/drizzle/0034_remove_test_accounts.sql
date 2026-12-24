-- Data only: removes the accounts created by the old seed and e2e scripts, at
-- the owner's request (TODO C-04). An account is kept whole if it owns any
-- content or is linked to a real WorkOS sign-in. Migrations run with foreign
-- keys off, so these checks are the only protection.
PRAGMA defer_foreign_keys = ON;
--> statement-breakpoint
DELETE FROM `users`
WHERE ((`id` = 'wishlist-seed-admin' AND `primary_email` = 'wishlist-admin@jsquaredadventures.test')
    OR (`id` = 'e2e-admin-author' AND `primary_email` = 'e2e-admin@jsquaredadventures.test')
    OR (`id` = 'e2e-commenter' AND `primary_email` = 'e2e-commenter@jsquaredadventures.test'))
  AND NOT EXISTS (SELECT 1 FROM `posts` WHERE `author_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `post_revisions` WHERE `saved_by_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `media_assets` WHERE `owner_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `seasons` WHERE `created_by_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `wishlist_places` WHERE `created_by_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `travel_published_trips` WHERE `published_by_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `comments` WHERE `author_id` = `users`.`id` OR `moderated_by_user_id` = `users`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `auth_accounts` WHERE `user_id` = `users`.`id` AND `provider` = 'workos');
--> statement-breakpoint
-- The rest belongs to the account itself and goes only when the account went.
DELETE FROM `profiles`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `auth_accounts`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `account`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `session`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `comment_likes`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `post_bookmarks`
WHERE `user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `user_id` NOT IN (SELECT `id` FROM `users`);
--> statement-breakpoint
DELETE FROM `post_preview_tokens`
WHERE `issued_by_user_id` IN ('wishlist-seed-admin', 'e2e-admin-author', 'e2e-commenter')
  AND `issued_by_user_id` NOT IN (SELECT `id` FROM `users`);
