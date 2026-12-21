WITH ordered_sections AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY page_id ORDER BY sort_order, id) AS position
  FROM sections
  WHERE page_id IS NOT NULL
)
UPDATE sections AS section
SET sort_order = ordered_sections.position,
    updated_at = NOW()
FROM ordered_sections
WHERE section.id = ordered_sections.id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sections_page_sort_order_unique
  ON sections(page_id, sort_order)
  WHERE page_id IS NOT NULL;

INSERT INTO site_settings (setting_key, setting_value)
VALUES ('social_links_order', 'instagram,facebook,whatsapp,email,phone')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = CASE
  WHEN site_settings.setting_value IS NULL OR site_settings.setting_value = ''
    THEN EXCLUDED.setting_value
  ELSE site_settings.setting_value
END,
updated_at = NOW();

INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible)
SELECT 'blog', 'Blog', TRUE, COALESCE(MAX(navbar_order), 0) + 1, TRUE
FROM pages
ON CONFLICT (slug) DO NOTHING;

INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order)
SELECT page.id, 'Blog', '/blog', TRUE,
       COALESCE((SELECT MAX(sort_order) FROM navbar_items), 0) + 1
FROM pages AS page
WHERE page.slug = 'blog'
  AND NOT EXISTS (SELECT 1 FROM navbar_items WHERE url = '/blog');

UPDATE pages AS page
SET navbar_order = item.sort_order,
    is_navbar = TRUE,
    updated_at = NOW()
FROM navbar_items AS item
WHERE page.slug = 'blog'
  AND item.page_id = page.id
  AND item.url = '/blog';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT page.id, 'hero', 'Travel stories are coming soon.',
       'We are gathering field notes and thoughtful guides from across our journeys.',
       'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=2000&q=85',
       TRUE, COALESCE((SELECT MAX(sort_order) FROM sections WHERE page_id = page.id), 0) + 1
FROM pages AS page
WHERE page.slug = 'blog'
  AND NOT EXISTS (
    SELECT 1 FROM sections WHERE page_id = page.id AND section_type = 'hero'
  );

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT page.id, 'text', 'A little patience. A lot of stories.',
       $blog$Our journal is coming soon. We are collecting the moments that make a journey more than a place on a map: the first light on a mountain pass, a generous welcome in a village home, and the small discoveries that happen when there is time to travel thoughtfully.

Look forward to considered destination guides, practical notes from the trail, conversations with local hosts, and stories from travellers who have experienced these places with us. Each article will be written to help you understand not only where to go, but how to arrive with curiosity and care.

We are taking the time to make this a useful, honest travel journal. New stories will be added here soon. Until then, explore our journeys and start imagining where your next story might begin.$blog$,
       '', TRUE, COALESCE((SELECT MAX(sort_order) FROM sections WHERE page_id = page.id), 0) + 1
FROM pages AS page
WHERE page.slug = 'blog'
  AND NOT EXISTS (
    SELECT 1 FROM sections WHERE page_id = page.id AND section_type = 'text'
  );

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT page.id, 'gallery', 'Moments from our journeys',
       '[{"title":"Shared smiles","text":"Travellers enjoying time together outdoors.","image":"https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1000&q=85"},{"title":"The joy of discovery","text":"A happy moment shared along the way.","image":"https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1000&q=85"},{"title":"Stories made together","text":"Friends finding a new favourite place.","image":"https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1000&q=85"}]',
       '', TRUE, COALESCE((SELECT MAX(sort_order) FROM sections WHERE page_id = page.id), 0) + 1
FROM pages AS page
WHERE page.slug = 'reviews'
  AND NOT EXISTS (
    SELECT 1 FROM sections WHERE page_id = page.id AND section_type = 'gallery'
  );
