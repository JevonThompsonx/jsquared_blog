-- Data only: removes the last unused categories and tags at the owner's request
-- (TODO C-05). Anything a post uses, drafts included, is kept. A saved revision
-- does not count as use, but it must not point at a deleted category.
UPDATE `post_revisions` SET `category_id` = NULL
WHERE `category_id` IN (
  SELECT `id` FROM `categories`
  WHERE `slug` IN ('hiking', 'camping')
    AND `id` NOT IN (SELECT `category_id` FROM `posts` WHERE `category_id` IS NOT NULL)
);
--> statement-breakpoint
DELETE FROM `categories`
WHERE `slug` IN ('hiking', 'camping')
  AND `id` NOT IN (SELECT `category_id` FROM `posts` WHERE `category_id` IS NOT NULL);
--> statement-breakpoint
DELETE FROM `tags`
WHERE `slug` IN ('adventure', 'luxury')
  AND `id` NOT IN (SELECT `tag_id` FROM `post_tags`);
