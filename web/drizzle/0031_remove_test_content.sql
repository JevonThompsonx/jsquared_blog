-- Data only: removes test rows that were public in production (TODO C-01).
-- Each statement names exact rows and skips any that real content still uses.
-- On a database without these rows it changes nothing.
DELETE FROM `wishlist_places`
WHERE (`id` = '6557d0cf-828f-4848-afb0-14d55c50608a' AND `name` = 'Another test of multi')
   OR (`id` = 'b2de1534-ac19-4262-9df0-43389163b2ed' AND `name` = 'one two three four')
   OR (`id` = 'edd39d17-9d10-4ec0-b3d7-b10c2b71184b' AND `name` = 'Tetsing sdfsdf');
--> statement-breakpoint
DELETE FROM `wishlist_places`
WHERE ((`detail_slug` = 'washington-we-go' AND `name` = 'Testing multi')
    OR (`name` = 'Testing' AND `location_name` = 'Bend, Deschutes County, Oregon'))
  AND `id` NOT IN (SELECT `parent_id` FROM `wishlist_places` WHERE `parent_id` IS NOT NULL);
--> statement-breakpoint
DELETE FROM `tags`
WHERE `slug` = 'elllo' AND `id` NOT IN (SELECT `tag_id` FROM `post_tags`);
--> statement-breakpoint
UPDATE `tags` SET `description` = NULL
WHERE `description` LIKE 'E2E tag description%' OR `description` = 'Testing luxury tag';
--> statement-breakpoint
DELETE FROM `series`
WHERE `id` IN (
    'series-pacific-crest-trail',
    'series-van-life-chronicles',
    'series-national-parks-tour',
    'series-patagonia-expedition',
    'series-europe-by-rail'
  )
  AND `id` NOT IN (SELECT `series_id` FROM `posts` WHERE `series_id` IS NOT NULL);
