-- Data only: 0032 matched the seed ids introduced on 2026-12-14. Production was
-- seeded earlier, with the ids below, so its sample places survived.
DELETE FROM `wishlist_places`
WHERE ((`id` = 'wishlist-banff' AND `name` = 'Banff road trip reset')
    OR (`id` = 'wishlist-dolomites' AND `name` = 'Dolomites hut-to-hut week')
    OR (`id` = 'wishlist-torres-del-paine' AND `name` = 'Torres del Paine trek')
    OR (`id` = 'wishlist-canyonlands' AND `name` = 'Canyonlands needles loop'))
  AND `id` NOT IN (SELECT `parent_id` FROM `wishlist_places` WHERE `parent_id` IS NOT NULL);
