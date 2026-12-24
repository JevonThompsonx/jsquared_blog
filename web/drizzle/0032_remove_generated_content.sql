-- Data only: removes seeded and generated content at the owner's request
-- (TODO C-03). Rows match on seed id and exact text, so anything edited by hand
-- is kept, and rows that real content uses are skipped.
DELETE FROM `wishlist_places`
WHERE ((`id` = '11111111-1111-4111-8111-111111111111' AND `name` = 'Banff road trip reset')
    OR (`id` = '22222222-2222-4222-8222-222222222222' AND `name` = 'Dolomites hut-to-hut week')
    OR (`id` = '33333333-3333-4333-8333-333333333333' AND `name` = 'Torres del Paine trek')
    OR (`id` = '44444444-4444-4444-8444-444444444444' AND `name` = 'Canyonlands needles loop'))
  AND `id` NOT IN (SELECT `parent_id` FROM `wishlist_places` WHERE `parent_id` IS NOT NULL);
--> statement-breakpoint
DELETE FROM `categories`
WHERE ((`id` = 'category-hiking' AND `description` = 'Trails, peaks, and long-distance routes')
    OR (`id` = 'category-van-life' AND `description` = 'Life on the road in our converted camper')
    OR (`id` = 'category-international' AND `description` = 'Adventures beyond North America')
    OR (`id` = 'category-gear' AND `description` = 'Kit reviews, packing lists, and what we carry')
    OR (`id` = 'category-camping' AND `description` = 'Dispersed camping, boondocking, and established sites')
    OR (`id` = 'category-road-trips' AND `description` = 'Long drives, scenic byways, and cross-country routes'))
  AND `id` NOT IN (SELECT `category_id` FROM `posts` WHERE `category_id` IS NOT NULL)
  AND `id` NOT IN (SELECT `category_id` FROM `post_revisions` WHERE `category_id` IS NOT NULL);
--> statement-breakpoint
-- A category still in use keeps its name and loses only the seeded sentence.
UPDATE `categories` SET `description` = NULL
WHERE `description` IN (
  'Trails, peaks, and long-distance routes',
  'Life on the road in our converted camper',
  'Adventures beyond North America',
  'Kit reviews, packing lists, and what we carry',
  'Dispersed camping, boondocking, and established sites',
  'Long drives, scenic byways, and cross-country routes'
);
--> statement-breakpoint
DELETE FROM `tags`
WHERE ((`slug` = 'budget' AND `description` = 'Proof that great travel does not require deep pockets — smart choices and better memories.')
    OR (`slug` = 'solo' AND `description` = 'On your own schedule, at your own pace — the freedom of traveling solo.')
    OR (`slug` = 'family' AND `description` = 'Adventures worth packing everyone in for, from toddlers to grandparents.')
    OR (`slug` = 'weekend' AND `description` = 'Two days is all you need — if you pick the right destination.')
    OR (`slug` = 'international' AND `description` = 'Crossing borders, navigating customs, and finding the world a little smaller each time.')
    OR (`slug` = 'local' AND `description` = 'Hidden gems and weekend escapes within driving distance — no passport required.'))
  AND `id` NOT IN (SELECT `tag_id` FROM `post_tags`);
--> statement-breakpoint
UPDATE `tags` SET `description` = NULL
WHERE `description` IN (
  'Proof that great travel does not require deep pockets — smart choices and better memories.',
  'On your own schedule, at your own pace — the freedom of traveling solo.',
  'Adventures worth packing everyone in for, from toddlers to grandparents.',
  'Two days is all you need — if you pick the right destination.',
  'Crossing borders, navigating customs, and finding the world a little smaller each time.',
  'Hidden gems and weekend escapes within driving distance — no passport required.'
);
