ALTER TABLE media ADD COLUMN IF NOT EXISTS page_slug VARCHAR(100);
ALTER TABLE media ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS customer_reviews (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(254),
  review_month VARCHAR(20) NOT NULL DEFAULT TO_CHAR(CURRENT_DATE, 'FMMonth'),
  review_year INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE),
  place VARCHAR(180) NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_visibility_date
  ON customer_reviews(is_visible, created_at DESC);

INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('contact_phone_2', ''),
  ('contact_phone_3', ''),
  ('social_instagram_url', ''),
  ('social_facebook_url', ''),
  ('social_whatsapp_url', ''),
  ('social_email_url', ''),
  ('social_phone_url', ''),
  ('departure_season', '2027 season')
ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible)
VALUES ('reviews', 'Traveller Reviews', TRUE, 7, TRUE)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    is_navbar = EXCLUDED.is_navbar,
    navbar_order = EXCLUDED.navbar_order,
    is_visible = EXCLUDED.is_visible,
    updated_at = NOW();

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'reviews', 'Stories from the trail.', '', '', TRUE, 1
FROM pages
WHERE slug = 'reviews'
  AND NOT EXISTS (
    SELECT 1 FROM sections WHERE page_id = pages.id AND section_type = 'reviews'
  );

UPDATE navbar_items
SET label = 'Verified Member Portal', url = '/admin/', is_visible = TRUE, sort_order = 8, updated_at = NOW()
WHERE url = '/admin/';

INSERT INTO navbar_items (label, url, is_visible, sort_order)
SELECT 'Verified Member Portal', '/admin/', TRUE, 8
WHERE NOT EXISTS (SELECT 1 FROM navbar_items WHERE url = '/admin/');

INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order)
SELECT pages.id, 'Reviews', '/reviews', TRUE, 7
FROM pages
WHERE pages.slug = 'reviews'
  AND NOT EXISTS (SELECT 1 FROM navbar_items WHERE url = '/reviews');

INSERT INTO customer_reviews (
  name, phone, email, review_month, review_year, place, rating, comment, is_visible
)
SELECT
  LEFT(COALESCE(item->>'author', 'Traveller'), 100),
  '',
  NULL,
  COALESCE(
    (regexp_match(COALESCE(item->>'trip', ''), '(January|February|March|April|May|June|July|August|September|October|November|December)[[:space:]]+(20[0-9]{2})'))[1],
    TO_CHAR(CURRENT_DATE, 'FMMonth')
  ),
  COALESCE(
    ((regexp_match(COALESCE(item->>'trip', ''), '(January|February|March|April|May|June|July|August|September|October|November|December)[[:space:]]+(20[0-9]{2})'))[2])::INTEGER,
    EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER
  ),
  LEFT(COALESCE(NULLIF(item->>'category', ''), NULLIF(item->>'trip', ''), 'Himalaya'), 180),
  LEAST(5, GREATEST(1, COALESCE((item->>'rating')::INTEGER, 5)))::SMALLINT,
  LEFT(COALESCE(item->>'text', ''), 5000),
  TRUE
FROM sections s
JOIN pages p ON p.id = s.page_id
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN LEFT(BTRIM(s.content), 1) = '[' THEN s.content::JSONB
    ELSE '[]'::JSONB
  END
) AS item
WHERE p.slug = 'home'
  AND s.section_type = 'reviews'
  AND COALESCE(item->>'author', '') <> ''
  AND COALESCE(item->>'text', '') <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM customer_reviews existing
    WHERE existing.name = LEFT(COALESCE(item->>'author', 'Traveller'), 100)
      AND existing.comment = LEFT(COALESCE(item->>'text', ''), 5000)
  );

WITH section_images AS (
  SELECT
    p.slug AS page_slug,
    s.id AS section_id,
    s.title AS section_title,
    s.title AS alt_text,
    NULLIF(BTRIM(s.media_url), '') AS url
  FROM sections s
  JOIN pages p ON p.id = s.page_id
  WHERE NULLIF(BTRIM(s.media_url), '') IS NOT NULL

  UNION ALL

  SELECT
    p.slug AS page_slug,
    s.id AS section_id,
    s.title AS section_title,
    COALESCE(NULLIF(item->>'title', ''), s.title) AS alt_text,
    NULLIF(BTRIM(item->>'image'), '') AS url
  FROM sections s
  JOIN pages p ON p.id = s.page_id
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN LEFT(BTRIM(s.content), 1) = '[' THEN s.content::JSONB
      ELSE '[]'::JSONB
    END
  ) AS item
  WHERE s.section_type = 'gallery'
    AND NULLIF(BTRIM(item->>'image'), '') IS NOT NULL
)
INSERT INTO media (filename, url, alt_text, content_type, page_slug, section_id)
SELECT
  LEFT(
    regexp_replace(page_slug || '-' || COALESCE(section_title, 'section'), '[^a-zA-Z0-9_-]+', '-', 'g')
      || CASE WHEN LOWER(url) ~ '\.png([?#]|$)' THEN '.png' ELSE '.jpg' END,
    255
  ),
  url,
  LEFT(COALESCE(alt_text, section_title, 'Website image'), 255),
  CASE WHEN LOWER(url) ~ '\.png([?#]|$)' THEN 'image/png' ELSE 'image/jpeg' END,
  page_slug,
  section_id
FROM section_images image
WHERE NOT EXISTS (
  SELECT 1 FROM media existing
  WHERE existing.url = image.url
    AND existing.section_id = image.section_id
);
