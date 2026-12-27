-- Idempotent migration: update Why Us, Our Story, About Us content and seed 3 initial team members.

CREATE TABLE IF NOT EXISTS team_members (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    position VARCHAR(160) NOT NULL,
    photo_url TEXT NOT NULL,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_members_order ON team_members(sort_order, id);

-- Ensure consistent site branding settings
INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES
  ('site_name', 'Vasudhaiva Tourism Pvt. Ltd.', NOW()),
  ('site_tagline', 'Expeditions for the conscious soul', NOW())
ON CONFLICT (setting_key)
DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW();

-- Ensure target pages exist
INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible) VALUES
  ('why-us', 'Why Us', TRUE, 4, TRUE),
  ('our-story', 'Our Story', TRUE, 5, TRUE),
  ('about', 'About Us', TRUE, 7, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- =====================================================================
-- WHY US (/why-us)
-- =====================================================================
DELETE FROM sections WHERE page_id = (SELECT id FROM pages WHERE slug = 'why-us');

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'why',
  'Because a Journey Should Change You, Not Just Your Location',
  'At **Vasudhaiva Tourism Pvt. Ltd.**, we do not design rushed checklists or crowded itineraries. We craft soulful journeys for travellers who want to pause, breathe, and truly belong to the places they visit. Guided by the timeless spirit of _Vasudhaiva Kutumbakam_, every road we take with you is built on **warmth**, **curiosity**, and **deep respect for the land**.',
  'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1800&q=85',
  TRUE, 1
FROM pages WHERE slug = 'why-us';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'stats',
  'Our Compass',
  $json$[
  {"title":"First Steps","text":"2010","category":"Begun as Charaivati Travels"},
  {"title":"Ethos","text":"100%","category":"Responsible & undisturbed nature"},
  {"title":"Spirit","text":"1 Family","category":"Vasudhaiva Kutumbakam"}
]$json$,
  '',
  TRUE, 2
FROM pages WHERE slug = 'why-us';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'features',
  'Why Travel With Us',
  $json$[
  {
    "title": "A Name Born to Embrace the World",
    "text": "_Vasudhaiva Kutumbakam_—ancient India’s timeless adage—carries a profound message to humanity: that **the world is one family**, inviting us to lift our minds and embrace the Earth in its entirety. Drawn from the opening word of this aphorism, **Vasudhaiva** evokes that very spirit of openness, belonging, and wonder—making it more than just a name for our travel house; it is the compass that guides every journey we create.",
    "badge": "01"
  },
  {
    "title": "Beyond the Tourist Trail",
    "text": "We look past the obvious postcards to uncover the **quiet magic** that most itineraries miss. Whether it is a **hidden Himalayan valley**, a remote mountain settlement, a forgotten forest trail, or the **untouched shores of the Andaman Sea**, we take you to places where nature still speaks in its own voice.",
    "badge": "02"
  },
  {
    "title": "Stories, Not Just Sightseeing",
    "text": "A destination is more than its monuments—it is the **people who call it home**, the songs sung in mountain villages, and the **living heritage** woven into everyday life. Our journeys are designed to help you listen, connect, and return with stories that stay with you long after the bags are unpacked.",
    "badge": "03"
  },
  {
    "title": "Responsible Travel, Undisturbed Nature",
    "text": "We believe a true traveller leaves a place just as pure as they found it. **Responsible tourism** is the foundation of everything we do—we travel mindfully, without changing or disturbing the natural ecosystem. By following **sustainable practices**, treading lightly across fragile landscapes, and **supporting local communities**, we ensure our journeys protect nature''s delicate balance while uplifting the people who guard it.",
    "badge": "04"
  },
  {
    "title": "One Family on the Road",
    "text": "True to our belief in **human warmth and harmony**, we welcome every traveller with genuine care and personal attention. From your first conversation with us to the final mile home, you travel **not as a booking number**, but as a **valued companion** in a shared spirit of discovery.",
    "badge": "05"
  },
  {
    "title": "Crafted for the Curious Soul",
    "text": "In the spirit of _Charaiveti, Charaiveti_—to keep moving, learning, and exploring—we design every route with **thoughtful pacing** and room for wonder. We leave space for **unhurried sunrises**, unexpected conversations, and the quiet moments that remind you what it truly means to be alive.",
    "badge": "06"
  }
]$json$,
  'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1600&q=85',
  TRUE, 3
FROM pages WHERE slug = 'why-us';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'cta',
  'Travel with Heart. Explore with Purpose.',
  'Come walk the less-travelled roads with **Vasudhaiva Tourism Pvt. Ltd.**—where every mile is meaningful, nature remains undisturbed, and every journey feels like embracing the world as family.',
  'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1600&q=85',
  TRUE, 4
FROM pages WHERE slug = 'why-us';

-- =====================================================================
-- OUR STORY (/our-story)
-- =====================================================================
DELETE FROM sections WHERE page_id = (SELECT id FROM pages WHERE slug = 'our-story');

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'story',
  'A Dream to Discover Undiscovered India',
  $txt$Every meaningful journey begins with a dream. Ours began with a simple yet powerful calling: **to discover the undiscovered heart of India**.

Answering the eternal Vedic call of _Charaiveti, Charaiveti_—to keep moving, keep learning, and keep exploring—we took our first steps in **2010** under the banner of **Charaivati Travels**. From the very beginning, our purpose reached far beyond arranging holidays. We set out to nurture local biospheres and champion **eco-tourism in partnership with local governing bodies**, ensuring that every footstep we took respected fragile ecosystems without changing or disturbing nature's delicate balance.

Guided by the timeless oath of _Vasudhaiva Kutumbakam_—ancient India’s message that the world is one family, calling us to lift our minds and embrace the Earth—we began guiding curious travellers through the mist-draped hills and quiet valleys of **West Bengal, Sikkim, Himachal Pradesh, Uttarakhand, Assam, and Meghalaya**. Along those winding mountain roads, we discovered that the truest joy of travel lies not in rushing past landmarks, but in listening to the land, supporting its communities, and sharing its untold stories.$txt$,
  'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=85',
  TRUE, 1
FROM pages WHERE slug = 'our-story';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'stats',
  'Milestones Along the Road',
  $json$[
  {"title":"First Steps","text":"2010","category":"Charaivati Travels"},
  {"title":"Early Roots","text":"6 States","category":"WB, Sikkim, HP, UK, Assam & Meghalaya"},
  {"title":"Evolution","text":"Pvt. Ltd.","category":"Vasudhaiva Tourism Pvt. Ltd."},
  {"title":"Expanding Horizons","text":"5+ Regions","category":"Kashmir, Ladakh, Zanskar, HP & Andaman"}
]$json$,
  '',
  TRUE, 2
FROM pages WHERE slug = 'our-story';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'horizons',
  'Evolving into Vasudhaiva Tourism Pvt. Ltd. — Expanding Horizons',
  $txt$Over the years, our dream grew wider, our roads stretched farther, and our community of fellow travellers deepened. Today, that journey moves forward under the banner of **Vasudhaiva Tourism Pvt. Ltd.**—a name born directly from the opening word of _Vasudhaiva Kutumbakam_, evoking our enduring spirit of embracing the world with openness, warmth, and wonder.

With every passing season, our footprints continue to spread steadily across the country. Today, we curate immersive journeys across the majestic landscapes of **Kashmir, Ladakh, Zanskar, and Himachal Pradesh**, as well as the untouched turquoise waters of the **Andaman Islands**—gradually opening new roads and weaving more corners of undiscovered India into our story.$txt$,
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85',
  TRUE, 3
FROM pages WHERE slug = 'our-story';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'bharat',
  'Pilgrims of Bharat Tirtha',
  $txt$At the core of everything we do is our unwavering belief in **India’s living harmony**—a land of extraordinary unity in diversity. Across vast cultural, spiritual, and economic landscapes, this is a land where the **call of the Azaan from a mosque** and the **resonance of a conch from a temple** rise together into the same sky, carrying an unbroken message of love, peace, and brotherhood.

We see ourselves as humble pilgrims of this magnificent _Bharat Tirtha_—constantly moving from one horizon to the next, from high Himalayan passes to quiet island shores, to know the unknown and explore the unexplored.

More than a decade since our first road unfolded, our promise remains unchanged: **to travel responsibly**, to leave nature as pure and undisturbed as we found it, and to remind every traveller who walks beside us that **the destination is only a moment—the road is everything**.$txt$,
  'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1600&q=85',
  TRUE, 4
FROM pages WHERE slug = 'our-story';

-- =====================================================================
-- ABOUT US (/about)
-- =====================================================================
DELETE FROM sections WHERE page_id = (SELECT id FROM pages WHERE slug = 'about');

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'hero',
  'Vasudhaiva Tourism Pvt. Ltd.',
  '**India — A land of countless stories, timeless wisdom and extraordinary diversity.**',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2200&q=90',
  TRUE, 1
FROM pages WHERE slug = 'about';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'story',
  'A Living Canvas of Nature, Culture & Humanity',
  $txt$From the snow-clad valleys of **Kashmir** to the shores of **Kanyakumari**, from the easternmost landscapes of **Arunachal Pradesh** to the colourful horizons of **Gujarat**, India is a living canvas of nature, culture, history and humanity.

She is **Vasudha** — a beautiful garden of the Earth, where the **Himalayas** form her majestic crown, the **Indian Ocean** gently touches her feet, and endless green fields weave her colourful attire.

For centuries, India has embraced the philosophy of _Vasudhaiva Kutumbakam_ — **The World Is One Family.**

A civilisation enriched by travellers, thinkers, seekers and explorers, India has always been a meeting ground of cultures, faiths and philosophies. From the ancient universities of **Nalanda and Takshashila** to the timeless teachings of **Buddha, Mahavira, Shankaracharya and Kabir**, her heritage continues to inspire the world.

Here, the **sound of the Azaan from a mosque** and the **resonance of a conch from a temple** coexist, carrying a timeless message of harmony, peace and brotherhood.

We are all pilgrims of this magnificent _Bharat Tirtha_ — constantly moving, learning and discovering the many dimensions of our incredible land.$txt$,
  'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1600&q=85',
  TRUE, 2
FROM pages WHERE slug = 'about';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'philosophy',
  'Our Philosophy',
  $txt$At **Vasudhaiva Tourism Pvt. Ltd.**, we believe that travelling is much more than reaching a destination. It is about **understanding a place**, experiencing its culture, **connecting with its people** and discovering the stories that often remain untold.

Our vision is to encourage **Responsible Tourism**, promote sustainable travel practices, support local communities and celebrate the ecological and cultural richness of every destination we explore.

We aspire to take the spirit of _Vasudhaiva Kutumbakam_ beyond borders — through journeys that bring people closer to **nature, cultures and one another**.$txt$,
  'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1600&q=85',
  TRUE, 3
FROM pages WHERE slug = 'about';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'beyond',
  'Beyond the Ordinary',
  $txt$In a world where everyone seems caught in their own race against time, we wish to pause for a moment and remind people that **another beautiful world is waiting outside**.

A world where white clouds sail across an endless blue sky, where a golden moon rises above a silent valley, where wildflowers bloom beside forgotten trails, where a little girl sings in a remote mountain village, and where nature conducts its own magnificent symphony.

We believe these experiences are **not luxuries**. They are reminders of what it truly means to be alive.

From the **mighty Himalayas** to the **untouched islands of the Andaman Sea**, from remote mountain settlements to unexplored trails and hidden valleys, we seek to create journeys that leave lasting impressions.$txt$,
  'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1600&q=85',
  TRUE, 4
FROM pages WHERE slug = 'about';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'call',
  'Our Call — Charaiveti, Charaiveti',
  $txt$A dive into the nadir of a virgin lake, a trek towards an unknown mountain, a journey through an unfamiliar valley or an expedition into the heart of wilderness — **every experience has the potential to open a new door within us**.

We invite you to travel beyond the familiar, embrace the unknown and become a part of something more meaningful.

Because sometimes, the most beautiful discoveries are not found on a map. **They are found along the road.**$txt$,
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&q=85',
  TRUE, 5
FROM pages WHERE slug = 'about';

-- Seed 3 initial random team members only when table is empty
INSERT INTO team_members (name, position, photo_url, is_visible, sort_order)
SELECT seed.name, seed.position, seed.photo_url, TRUE, seed.sort_order
FROM (VALUES
  ('Arjun Chatterjee', 'Founder & Chief Expedition Lead', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=85', 1),
  ('Meera Nair', 'Head of Sustainable Journeys', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=85', 2),
  ('Rohan Kulkarni', 'Director of Operations & Guest Care', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=85', 3)
) AS seed(name, position, photo_url, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM team_members);
