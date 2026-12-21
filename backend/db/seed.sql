INSERT INTO site_settings (setting_key, setting_value) VALUES
  ('site_name', 'Vasudhaiva Tourism'),
  ('site_tagline', 'Meaningful journeys. A world of connection.'),
  ('logo_url', '/assets/vasudhaiva-logo.png'),
  ('footer_statement', 'Thoughtfully designed journeys across India and beyond, shaped around the people and places that make travel meaningful.'),
  ('footer_explore_title', 'Explore'),
  ('footer_company_title', 'Company'),
  ('footer_contact_title', 'Contact'),
  ('footer_credit', 'Travel well. Connect deeply.'),
  ('contact_email', 'info@vasudhaivatourism.com'),
  ('contact_phone', '+91 8584071770'),
  ('address', '')
ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible) VALUES
  ('home', 'Home', TRUE, 1, TRUE),
  ('destinations', 'Destinations', TRUE, 2, TRUE),
  ('about', 'Our Story', TRUE, 3, TRUE),
  ('contact', 'Contact', TRUE, 4, TRUE)
ON CONFLICT (slug) DO NOTHING;

UPDATE site_settings
SET setting_value = CASE setting_key
  WHEN 'site_tagline' THEN 'Meaningful journeys. A world of connection.'
  WHEN 'logo_url' THEN '/assets/vasudhaiva-logo.png'
  WHEN 'contact_email' THEN 'info@vasudhaivatourism.com'
  WHEN 'contact_phone' THEN '+91 8584071770'
  WHEN 'address' THEN ''
END,
updated_at = NOW()
WHERE (setting_key = 'site_tagline' AND setting_value IN ('Journeys That Reconnect You With The World', 'Journeys that reconnect you with the world'))
   OR (setting_key = 'logo_url' AND setting_value IN ('/frontend/assets/logo.svg', '/assets/logo.svg'))
   OR (setting_key = 'contact_email' AND setting_value = 'hello@vasudhatourism.com')
   OR (setting_key = 'contact_phone' AND setting_value = '+91 90000 00000')
   OR (setting_key = 'address' AND setting_value = 'Vasudhaiva Tourism Headquarters, India');

UPDATE pages
SET title = CASE slug
  WHEN 'about' THEN 'Our Story'
  WHEN 'contact' THEN 'Contact'
END,
updated_at = NOW()
WHERE (slug = 'about' AND title = 'About Us')
   OR (slug = 'contact' AND title = 'Contact Us');

INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order)
SELECT p.id, seed.label, seed.url, TRUE, seed.sort_order
FROM (VALUES
  ('home', 'Home', '/', 1),
  ('destinations', 'Destinations', '/destinations', 2),
  ('about', 'Our Story', '/about', 3),
  ('contact', 'Contact', '/contact', 4)
) AS seed(slug, label, url, sort_order)
JOIN pages p ON p.slug = seed.slug
WHERE NOT EXISTS (
  SELECT 1 FROM navbar_items n WHERE n.page_id = p.id
);

UPDATE navbar_items n
SET page_id = p.id
FROM pages p
WHERE n.page_id IS NULL AND n.url = '/' || NULLIF(p.slug, 'home')
  AND p.slug <> 'home';

UPDATE navbar_items n
SET page_id = p.id
FROM pages p
WHERE n.page_id IS NULL AND p.slug = 'home' AND n.url = '/';

UPDATE navbar_items n
SET label = p.title,
    url = CASE WHEN p.slug = 'home' THEN '/' ELSE '/' || p.slug END,
    sort_order = p.navbar_order,
    updated_at = NOW()
FROM pages p
WHERE n.page_id = p.id;

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT p.id, s.section_type, s.title, s.content, s.media_url, TRUE, s.sort_order
FROM pages p
JOIN (VALUES
  ('home', 'hero', 'Travel deeper. Feel more.', 'Thoughtfully designed journeys across India and beyond, shaped around the people, places and moments you will remember.', 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=2000&q=85', 1),
  ('home', 'text', 'A world of connection', 'Vasudhaiva means the world is one family. We bring that belief to travel: go beyond the familiar, meet local communities, discover living traditions and make every mile matter.', '', 2),
  ('home', 'gallery', 'Journeys worth taking', 'Kerala Backwaters|Glide past palm-fringed villages and still waters on a slow, restorative escape.|https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=85
Rajasthan Heritage|Explore rose-coloured cities, desert forts and the artistry of Rajasthan.|https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=85
Himalayan Trails|Find fresh perspective among mountain paths, quiet monasteries and alpine air.|https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1000&q=85
Coastal Goa|Balance heritage lanes, uncrowded shores and the easy rhythm of the Konkan coast.|https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=85', '', 3),
  ('home', 'features', 'Travel, thoughtfully', 'Made for you|Journeys shaped around your pace, interests and idea of a perfect day.
Rooted in place|Local hosts and responsible experiences that keep value close to the communities you visit.
Here when it matters|A real travel team to help you plan confidently and travel with peace of mind.', '', 4),
  ('home', 'cta', 'Your next story starts here', 'Tell us what inspires you. We will help turn it into a considered, memorable journey.', '', 5),
  ('destinations', 'hero', 'Find your kind of somewhere', 'From the Himalaya to the Indian Ocean, discover journeys with room for wonder, culture and genuine connection.', 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=2000&q=85', 1),
  ('destinations', 'text', 'A thoughtfully chosen collection', 'No two travellers are alike. Explore a few of the places we love, then let us tailor the route, rhythm and details to you.', '', 2),
  ('destinations', 'gallery', 'Explore India', 'Kerala|Backwater stays, spice gardens and restorative days along the Malabar Coast.|https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=85
Rajasthan|Palaces, stepwells and desert horizons, experienced with local insight.|https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=85
Himachal Pradesh|Mountain villages, pine-scented trails and time to take it all in.|https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1000&q=85
Goa & Konkan|A gentler coast of heritage homes, fishing villages and open beaches.|https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=85
Varanasi|Witness a timeless river city through its crafts, food and living rituals.|https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1000&q=85
Ladakh|Wide skies, high passes and welcoming homestays in the trans-Himalaya.|https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1000&q=85', '', 3),
  ('destinations', 'cta', 'Have somewhere in mind?', 'Share your dates, interests and travel style. Our team will help you build a trip that feels entirely your own.', '', 4),
  ('about', 'hero', 'Travel with a little more meaning', 'We believe the best journeys bring people closer — to a place, its stories and one another.', 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=2000&q=85', 1),
  ('about', 'text', 'Our belief: Vasudhaiva Kutumbakam', '“The world is one family” is more than an idea; it is the way we want travel to feel.\\n\\nVasudhaiva Tourism is built for curious travellers who value depth over checklists. We work with local experts, thoughtful stays and experience-makers to create journeys that are personal, respectful and beautifully paced.\\n\\nFrom your first conversation to the last day on the road, our aim is simple: make it easier to travel well, leave a positive footprint and return with a broader view of the world.', '', 2),
  ('about', 'features', 'What guides every journey', 'Listen first|We learn what matters to you before suggesting where to go.
Choose with care|We favour authentic experiences and locally rooted partners.
Make it seamless|We bring the details together, while leaving space for discovery.', '', 3),
  ('contact', 'hero', 'Let’s plan something unforgettable', 'Tell us what you have in mind. A travel specialist will help you explore the possibilities.', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2000&q=85', 1),
  ('contact', 'contact', 'Start a conversation', 'Share a few details and our team will be in touch to help shape your journey.', '', 2)
) AS s(slug, section_type, title, content, media_url, sort_order) ON p.slug = s.slug
WHERE NOT EXISTS (
  SELECT 1 FROM sections existing WHERE existing.page_id = p.id
);
