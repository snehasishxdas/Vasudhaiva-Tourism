-- Idempotent migration: extend team_members for dedicated /team page (1 per row detail cards),
-- add dedicated /team page + navbar entry, and create + seed rich destination packages for all
-- 10 real Indian regions from About Us & Our Story.

-- 1. Extend team_members columns
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS tagline VARCHAR(200) DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS experience VARCHAR(120) DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS specialities TEXT DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS languages VARCHAR(160) DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS quote TEXT DEFAULT '';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS phone VARCHAR(60) DEFAULT '+91 8584071770';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS whatsapp_url TEXT DEFAULT 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS email VARCHAR(160) DEFAULT 'info@vasudhaivatourism.com';

-- Populate rich default details on the 3 initial members if bio is still empty
UPDATE team_members
SET
  tagline = 'Rooted in Charaivati Travels since 2010',
  bio = 'Over a decade spent guiding travellers across the high passes of Ladakh, Zanskar, Himachal Pradesh, and the Eastern Himalayas. Passionate about slow exploration, local biospheres, and leaving nature exactly as pure as we found it.',
  experience = '15+ years leading Himalayan expeditions',
  specialities = 'Ladakh, Zanskar, Himachal Pradesh, Sikkim',
  languages = 'English, Hindi, Bengali',
  quote = 'The destination is only a moment — the road is everything.',
  phone = '+91 8584071770',
  whatsapp_url = 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0',
  email = 'info@vasudhaivatourism.com',
  updated_at = NOW()
WHERE sort_order = 1 AND COALESCE(bio, '') = '';

UPDATE team_members
SET
  tagline = 'Champion of eco-tourism & community partnerships',
  bio = 'Works closely with local governing bodies, homestay hosts, and forest communities across West Bengal, Sikkim, Assam, and Meghalaya to design journeys that uplift local livelihoods while protecting delicate ecosystems.',
  experience = '10+ years in responsible tourism',
  specialities = 'Sikkim, Meghalaya, Assam, West Bengal',
  languages = 'English, Hindi, Malayalam, Bengali',
  quote = 'Travel gently so the land keeps speaking in its own voice.',
  phone = '+91 8584071770',
  whatsapp_url = 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0',
  email = 'info@vasudhaivatourism.com',
  updated_at = NOW()
WHERE sort_order = 2 AND COALESCE(bio, '') = '';

UPDATE team_members
SET
  tagline = 'Warm hospitality from first call to final mile home',
  bio = 'Oversees every logistical detail — comfortable stays, private transfers, ferry coordination in the Andaman Islands, and personalized route pacing — ensuring every guest travels as family, never as a booking number.',
  experience = '9+ years in expedition operations',
  specialities = 'Kashmir, Uttarakhand, Andaman Islands',
  languages = 'English, Hindi, Marathi',
  quote = 'One family on the road, cared for at every mile.',
  phone = '+91 8584071770',
  whatsapp_url = 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0',
  email = 'info@vasudhaivatourism.com',
  updated_at = NOW()
WHERE sort_order = 3 AND COALESCE(bio, '') = '';

-- 2. Dedicated /team page and navbar entry
INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible)
VALUES ('team', 'Our Team', TRUE, 7, TRUE)
ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, is_visible = TRUE, is_navbar = TRUE;

-- Push navbar items out of conflict using temporary high sort_order values, then assign clean unique order
UPDATE navbar_items SET sort_order = sort_order + 100 WHERE url IN ('/about', '/contact', '/admin/', '/team');

INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order)
SELECT p.id, 'Our Team', '/team', TRUE, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM navbar_items)
FROM pages p
WHERE p.slug = 'team'
  AND NOT EXISTS (SELECT 1 FROM navbar_items WHERE url = '/team' OR page_id = p.id);

-- Re-sequence all navbar items uniquely starting at 1, placing Our Team right before About Us
WITH ordered AS (
  SELECT id,
         ROW_NUMBER() OVER (ORDER BY
           CASE url
             WHEN '/' THEN 1
             WHEN '/destinations' THEN 2
             WHEN '/reviews' THEN 3
             WHEN '/why-us' THEN 4
             WHEN '/our-story' THEN 5
             WHEN '/blog' THEN 6
             WHEN '/team' THEN 7
             WHEN '/about' THEN 8
             WHEN '/contact' THEN 9
             WHEN '/admin/' THEN 10
             ELSE 50
           END, id
         ) AS new_order
  FROM navbar_items
)
UPDATE navbar_items n
SET sort_order = ordered.new_order + 200, updated_at = NOW()
FROM ordered WHERE n.id = ordered.id;

UPDATE navbar_items SET sort_order = sort_order - 200, updated_at = NOW() WHERE sort_order > 200;

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT p.id, 'hero',
  'The People Behind Every Journey',
  'One family on the road — meet the guides, planners, and custodians who shape every Vasudhaiva Tourism Pvt. Ltd. experience with warmth and respect for the land.',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2000&q=85',
  TRUE, 1
FROM pages p
WHERE p.slug = 'team'
  AND NOT EXISTS (SELECT 1 FROM sections s WHERE s.page_id = p.id AND s.section_type = 'hero');

-- 3. Create destinations table for rich clickable packages
CREATE TABLE IF NOT EXISTS destinations (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(120) UNIQUE NOT NULL,
    code VARCHAR(40) NOT NULL DEFAULT '',
    name VARCHAR(180) NOT NULL,
    region VARCHAR(100) NOT NULL DEFAULT 'India',
    duration VARCHAR(80) NOT NULL DEFAULT '',
    nights_summary VARCHAR(220) NOT NULL DEFAULT '',
    trip_type VARCHAR(80) NOT NULL DEFAULT 'Responsible Journey',
    price_display VARCHAR(80) NOT NULL DEFAULT 'On Request',
    price_note VARCHAR(160) NOT NULL DEFAULT 'Varies by travel date & season',
    short_description TEXT NOT NULL DEFAULT '',
    hero_image TEXT NOT NULL DEFAULT '',
    gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
    highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
    glance_rows JSONB NOT NULL DEFAULT '[]'::jsonb,
    inclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
    exclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
    itinerary JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_featured_home BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_destinations_order ON destinations(sort_order, id);
CREATE INDEX IF NOT EXISTS idx_destinations_slug ON destinations(slug);

-- Seed all 10 real Indian destination packages only if table is empty
INSERT INTO destinations (
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  is_featured_home, is_visible, sort_order
)
SELECT * FROM (VALUES
  (
    'kashmir', 'VT-KSH-01', 'Kashmir Valley Serenity', 'North Himalaya',
    '5 Nights 6 Days', '3N Srinagar · 1N Gulmarg · 1N Pahalgam', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Snow-clad valleys, silent alpine lakes, and timeless Kashmiri hospitality woven across India’s northern crown.',
    'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Srinagar Arrival & Dal Lake","image":"https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 02 · Mughal Gardens & Old City","image":"https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 03 · Gulmarg Alpine Meadows","image":"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Houseboat & boutique stays","Private local transfers","Guided heritage walks","Responsible eco-pacing"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Srinagar Airport Pickup + Dal Lake Shikara Ride + Evening Leisure","stay":"Srinagar"},{"day":"Day 2","plan":"Mughal Gardens + Hazratbal + Old Srinagar Craft & Spice Lanes","stay":"Srinagar"},{"day":"Day 3","plan":"Gulmarg Meadows + Gondola Vista Point + Pine Forest Walk","stay":"Gulmarg"},{"day":"Day 4","plan":"Drive to Pahalgam via Pampore Saffron Fields + Lidder Riverbank","stay":"Pahalgam"},{"day":"Day 5","plan":"Betaab Valley + Aru Valley Slow Exploration + Return to Srinagar","stay":"Srinagar"},{"day":"Day 6","plan":"Srinagar Airport Drop","stay":"—"}]$j$::jsonb,
    $j$["Daily breakfast and warm Kashmiri welcome kahwa on arrival","Comfortable hotel / heritage houseboat accommodation for 5 nights","Private vehicle for all airport transfers and sightseeing","Local host coordination and continuous support throughout the journey","Mindful, low-impact itinerary pacing with zero rushed checklists"]$j$::jsonb,
    $j$["Airfare / train tickets to and from Srinagar","Unspecified lunches, dinners, and personal snacks","Gondola tickets, pony rides, or optional local union cabs where required","Personal expenses, camera fees, tips, and laundry","Applicable GST on total bill amount"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Srinagar Arrival + Dal Lake Shikara + Evening Leisure","description":"Arrive at Srinagar Airport where our local host greets you. Transfer to your houseboat or hotel, sip warm kahwa, and glide across Dal Lake during golden hour as the mountains mirror in calm water.","stay":"Srinagar","meals":"Welcome drink"},{"day":"DAY 02","title":"Mughal Gardens + Hazratbal + Old City Heritage","description":"Visit Nishat, Shalimar, and Chashme Shahi gardens framed by the Zabarwan range, pause at Hazratbal along the lake shore, and walk through quiet heritage lanes showcasing traditional woodcraft and weaves.","stay":"Srinagar","meals":"Breakfast"},{"day":"DAY 03","title":"Gulmarg Alpine Meadows & Pine Forests","description":"Ascend through tall deodar forests into the sweeping meadows of Gulmarg. Enjoy panoramic Himalayan views and an unhurried walk beneath crisp alpine skies.","stay":"Gulmarg","meals":"Breakfast"},{"day":"DAY 04","title":"Pampore Saffron Fields + Pahalgam Valley","description":"Journey south past saffron terraces and apple orchards toward Pahalgam, where the glacial Lidder river winds past cedar groves and quiet mountain hamlets.","stay":"Pahalgam","meals":"Breakfast"},{"day":"DAY 05","title":"Betaab & Aru Valleys + Return to Srinagar","description":"Spend a gentle morning exploring Betaab and Aru valleys before returning comfortably to Srinagar for a relaxed final evening by the water.","stay":"Srinagar","meals":"Breakfast"},{"day":"DAY 06","title":"Srinagar Departure","description":"After breakfast, transfer to Srinagar Airport carrying quiet memories of Kashmir’s valleys and warmth.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 1
  ),
  (
    'ladakh', 'VT-LDK-02', 'Ladakh High Passes & Lakes', 'Trans-Himalaya',
    '6 Nights 7 Days', '3N Leh · 2N Nubra · 1N Pangong', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'High mountain passes, ancient cliffside gompas, and mirrored saline lakes under boundless starlit skies.',
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Leh Acclimatization","image":"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 03 · Nubra Valley Dunes","image":"https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 05 · Pangong Lake Dusk","image":"https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Acclimatization built in","Monastery visits","Eco-conscious camps","Dedicated hill driver"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Leh Arrival + Complete Rest & Acclimatization + Evening Market Walk","stay":"Leh"},{"day":"Day 2","plan":"Thiksey & Hemis Monasteries + Shey Palace + Shanti Stupa Sunset","stay":"Leh"},{"day":"Day 3","plan":"Khardung La Pass + Drive to Nubra Valley + Diskit Monastery","stay":"Nubra Valley"},{"day":"Day 4","plan":"Turtuk Village Cultural Visit + Hunder Sand Dunes","stay":"Nubra Valley"},{"day":"Day 5","plan":"Shyok Route to Pangong Tso + Lakeside Sunset & Stargazing","stay":"Pangong Tso"},{"day":"Day 6","plan":"Pangong Sunrise + Chang La Pass + Return to Leh","stay":"Leh"},{"day":"Day 7","plan":"Leh Airport Drop","stay":"—"}]$j$::jsonb,
    $j$["Daily breakfast and dinner on camp / hotel stays as selected","6 nights in carefully vetted hotels, homestays, and eco-camps","Private SUV with experienced mountain driver","Inner-line permits and monastery guidance coordination","Oxygen backup and acclimatization-first itinerary pacing"]$j$::jsonb,
    $j$["Airfare to and from Leh","Personal lunches, snacks, and bottled drinks (refillable stations encouraged)","Monastery entry fees, camel rides, and adventure activities","Travel insurance, medical evacuation, and personal expenses","Applicable GST on total bill amount"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Leh Arrival & Gentle Acclimatization","description":"Land in the crisp air of Leh. Dedicate your first day to hydration, rest, and gentle exploration around Leh town so your body adjusts smoothly to the altitude.","stay":"Leh","meals":"Welcome tea"},{"day":"DAY 02","title":"Monasteries of the Indus Valley","description":"Witness morning chants at Thiksey, explore Hemis Monastery, pause at Shey Palace, and close the day watching golden light fade over Leh from Shanti Stupa.","stay":"Leh","meals":"Breakfast"},{"day":"DAY 03","title":"Khardung La to Nubra Valley","description":"Cross one of the world’s highest motorable passes down into the dramatic cold-desert valley of Nubra. Visit Diskit Monastery and its towering Maitreya Buddha.","stay":"Nubra Valley","meals":"Breakfast & Dinner"},{"day":"DAY 04","title":"Turtuk Heritage Village & Hunder Dunes","description":"Travel deeper toward Turtuk to meet warm Balti hosts and explore stone lanes lined with apricot orchards, returning to quiet Hunder dunes by dusk.","stay":"Nubra Valley","meals":"Breakfast & Dinner"},{"day":"DAY 05","title":"Pangong Tso Across the Shyok Gorge","description":"Follow the sparkling Shyok river eastward to the shimmering blue waters of Pangong Tso. Spend twilight watching colours shift across the lake and stars emerge overhead.","stay":"Pangong Tso","meals":"Breakfast & Dinner"},{"day":"DAY 06","title":"Pangong Sunrise & Return via Chang La","description":"Wake beside the still lake before crossing Chang La back to Leh for a restful final evening.","stay":"Leh","meals":"Breakfast"},{"day":"DAY 07","title":"Leh Departure","description":"Transfer to Leh Airport with unforgettable memories of Ladakh’s stillness and warmth.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 2
  ),
  (
    'zanskar', 'VT-ZNS-03', 'Zanskar Hidden Valley Passage', 'Trans-Himalaya',
    '6 Nights 7 Days', '2N Leh/Kargil · 3N Padum · 1N En Route', 'Off-Grid Expedition',
    'On Request', 'Varies by travel date & season',
    'Remote trans-Himalayan settlements, untamed river canyons, and quiet monastic paths far beyond the tourist trail.',
    'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 02 · Pensi La & Drang Drung Glacier","image":"https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 04 · Cliffside Gompas of Zanskar","image":"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Secluded valley route","Local homestay warmth","Zero-disturbance ethos","Experienced hill crew"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Arrive Leh / Kargil + Brief Route Orientation","stay":"Kargil"},{"day":"Day 2","plan":"Suru Valley + Pensi La Pass + Drang Drung Glacier View","stay":"Padum"},{"day":"Day 3","plan":"Karsha & Stongdey Monasteries + Zanskar Village Walks","stay":"Padum"},{"day":"Day 4","plan":"Phugtal Monastery Trail Exploration (Guided Walk)","stay":"Padum"},{"day":"Day 5","plan":"Sani Monastery & Quiet River Valley Time","stay":"En Route / Rangdum"},{"day":"Day 6","plan":"Suru Valley Scenic Return Drive","stay":"Kargil / Leh"},{"day":"Day 7","plan":"Departure Transfer","stay":"—"}]$j$::jsonb,
    $j$["6 nights across curated local guesthouses and homestays","Private 4x4 / sturdy hill vehicle for Zanskar terrain","Daily breakfast and warm home-cooked dinners","Local guide support for monastery and village walks","Responsible low-footprint travel guidance"]$j$::jsonb,
    $j$["Flights / trains to Leh or Srinagar","Lunches, personal snacks, and beverages","Monastery donations, permits if separately levied","Personal trekking gear and travel insurance","Applicable GST on total bill amount"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Gateway Arrival & Orientation","description":"Settle in at Kargil or Leh with a calm briefing about Zanskar’s high passes, local customs, and responsible travel practices.","stay":"Kargil","meals":"Dinner"},{"day":"DAY 02","title":"Suru Valley, Pensi La & Drang Drung Glacier","description":"Watch the valley open toward towering snow peaks and the vast river of ice at Drang Drung Glacier before descending into Padum.","stay":"Padum","meals":"Breakfast & Dinner"},{"day":"DAY 03","title":"Karsha & Stongdey Cliffside Monasteries","description":"Meet monks and local families at Zanskar’s historic monasteries perched dramatically above wide braided rivers.","stay":"Padum","meals":"Breakfast & Dinner"},{"day":"DAY 04","title":"Phugtal Monastery Trail","description":"Walk gently along river cliffs toward one of the Himalaya’s most awe-inspiring cave monasteries, soaking in rare silence.","stay":"Padum","meals":"Breakfast & Dinner"},{"day":"DAY 05","title":"Sani Monastery & Rangdum Silence","description":"Visit ancient Sani before journeying back toward the surreal alpine plain of Rangdum.","stay":"Rangdum","meals":"Breakfast & Dinner"},{"day":"DAY 06","title":"Return Through Suru Valley","description":"Retrace the dramatic valley route back toward Kargil or Leh with unhurried photo stops.","stay":"Kargil / Leh","meals":"Breakfast & Dinner"},{"day":"DAY 07","title":"Departure","description":"Onward transfer with enduring memories of Zanskar’s untouched stillness.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 3
  ),
  (
    'himachal-pradesh', 'VT-HMP-04', 'Himachal Quiet Valleys', 'North Himalaya',
    '5 Nights 6 Days', '2N Manali/Naggar · 2N Jibhi/Tirthan · 1N Shimla/En Route', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Pine-scented mountain trails, terraced orchards, clear river valleys, and soulful village rhythms across Himachal.',
    'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Tirthan Valley River Trail","image":"https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 03 · High Forest Ridge Walk","image":"https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Village homestays","Nature walks","Private hill cab","Unhurried pacing"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Chandigarh / Bhuntar Pickup + Drive to Tirthan / Jibhi Valley","stay":"Jibhi / Tirthan"},{"day":"Day 2","plan":"Jalori Pass + Serolsar Lake Forest Walk + Village Tea","stay":"Jibhi / Tirthan"},{"day":"Day 3","plan":"Scenic Drive to Naggar & Manali + Heritage Castle & Art Gallery","stay":"Naggar / Manali"},{"day":"Day 4","plan":"Solang / Quiet Old Manali Pine Trails + Hadimba Grove","stay":"Naggar / Manali"},{"day":"Day 5","plan":"Apple Orchard Walk + Return Drive toward Chandigarh / Shimla","stay":"En Route / Shimla"},{"day":"Day 6","plan":"Departure Drop at Chandigarh / Shimla","stay":"—"}]$j$::jsonb,
    $j$["5 nights in peaceful wooden cottages and curated mountain stays","Daily breakfast with local Himachali flavours","Private vehicle for pickups, drops, and valley exploration","Local trail guidance and community host coordination","Flexible, family-friendly pacing"]$j$::jsonb,
    $j$["Flights or train tickets to Chandigarh / Shimla / Bhuntar","Lunches, dinners, and personal snacks","Activity fees (paragliding, rafting, entry tickets)","Personal expenses and gratuities","Applicable GST on total bill amount"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Arrival & Journey into Tirthan / Jibhi","description":"Leave the plains behind as winding cedar roads lead into the tranquil Great Himalayan National Park buffer zone.","stay":"Jibhi / Tirthan","meals":"Welcome tea"},{"day":"DAY 02","title":"Jalori Pass & Serolsar Lake Walk","description":"Drive up to Jalori Pass and walk beneath oak and rhododendron canopies to the peaceful shrine and lake of Serolsar.","stay":"Jibhi / Tirthan","meals":"Breakfast"},{"day":"DAY 03","title":"Naggar Heritage & Kullu Valley","description":"Visit the centuries-old wooden Naggar Castle and Nicholas Roerich Gallery overlooking snow-dusted peaks.","stay":"Naggar / Manali","meals":"Breakfast"},{"day":"DAY 04","title":"Old Manali Pine Trails & Local Life","description":"Explore cedar groves, quiet temple paths, and warm village cafés away from busy tourist crowds.","stay":"Naggar / Manali","meals":"Breakfast"},{"day":"DAY 05","title":"Orchard Morning & Scenic Return","description":"Stroll through terraced orchards before descending gracefully toward Shimla or Chandigarh foothills.","stay":"En Route / Shimla","meals":"Breakfast"},{"day":"DAY 06","title":"Departure","description":"Onward transfer carrying fresh pine air and mountain calm.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 4
  ),
  (
    'uttarakhand', 'VT-UTK-05', 'Uttarakhand Himalayan Trails', 'North Himalaya',
    '5 Nights 6 Days', '2N Rishikesh/Tehri · 2N Chopta/Auli · 1N En Route', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Sacred river valleys, wildflower meadows, cedar forests, and serene Himalayan ridges inviting deep reflection.',
    'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 02 · Garhwal Ridge Sunrise","image":"https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 04 · Quiet Alpine Meadow","image":"https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Sacred river calm","Guided ridge hikes","Eco-stays & hosts","Private transport"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Dehradun / Haridwar Pickup + Rishikesh Ganga Aarti Evening","stay":"Rishikesh"},{"day":"Day 2","plan":"Drive along Alaknanda River + Devprayag Confluence to Chopta","stay":"Chopta"},{"day":"Day 3","plan":"Tungnath & Chandrashila Sunrise Walk + Deoria Tal","stay":"Chopta"},{"day":"Day 4","plan":"Peaceful Forest Trails & Garhwal Village Interaction","stay":"Tehri / En Route"},{"day":"Day 5","plan":"Leisure Morning by River / Lake + Return toward Rishikesh","stay":"Rishikesh"},{"day":"Day 6","plan":"Departure Drop at Dehradun / Haridwar","stay":"—"}]$j$::jsonb,
    $j$["5 nights accommodation across river lodges and alpine camps","Daily breakfast included","Private hill-experienced vehicle and driver","Guided trail support for Tungnath / Deoria Tal","Mindful zero-plastic route ethos"]$j$::jsonb,
    $j$["Airfare / train tickets to Dehradun or Haridwar","Unspecified lunches and dinners","Entry permits, ropeway tickets, or rafting fees","Personal expenses and tips","Applicable GST on total bill amount"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Arrival & Evening on the Ganga","description":"Arrive at Dehradun or Haridwar, transfer to quiet riverside lodgings in Rishikesh, and experience the serene dusk aarti.","stay":"Rishikesh","meals":"Welcome drink"},{"day":"DAY 02","title":"Devprayag Confluence & Drive to Chopta","description":"Witness the meeting of Bhagirathi and Alaknanda rivers at Devprayag before climbing into the meadows of Chopta.","stay":"Chopta","meals":"Breakfast"},{"day":"DAY 03","title":"Tungnath & Chandrashila Panorama","description":"Walk an ancient stone path to the world’s highest Shiva shrine and take in 360-degree sunrise views of Nanda Devi and Chaukhamba.","stay":"Chopta","meals":"Breakfast"},{"day":"DAY 04","title":"Deoria Tal & Quiet Village Trails","description":"Pause beside mirror-like Deoria Tal framed by pine forests and share warm tea with local Garhwali hosts.","stay":"Tehri / En Route","meals":"Breakfast"},{"day":"DAY 05","title":"Lakeside Reflection & Return","description":"Enjoy a calm final morning before descending gradually to Rishikesh.","stay":"Rishikesh","meals":"Breakfast"},{"day":"DAY 06","title":"Departure","description":"Transfer to Dehradun Airport or Haridwar station.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    FALSE, TRUE, 5
  ),
  (
    'west-bengal', 'VT-WBG-06', 'West Bengal Hills & Biospheres', 'East & North-East',
    '4 Nights 5 Days', '2N Darjeeling/Offbeat Hills · 2N Dooars/Kalimpong', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Mist-draped eastern hills, lush biosphere reserves, quiet forest hamlets, and rich living cultural heritage.',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Misty Tea Hills","image":"https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 03 · Eastern Forest Biosphere","image":"https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Tea garden hamlets","Eco-biosphere focus","Local artisan stops","Private hill vehicle"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"NJP / Bagdogra Pickup + Scenic Climb to Offbeat Hill Hamlet","stay":"Darjeeling / Offbeat"},{"day":"Day 2","plan":"Kanchenjunga Dawn View + Tea Estate Walk + Heritage Lanes","stay":"Darjeeling / Offbeat"},{"day":"Day 3","plan":"Drive to Kalimpong / Lava Cloud Forest + Monastery Visit","stay":"Kalimpong / Lava"},{"day":"Day 4","plan":"Biosphere Nature Trail & Village Hospitality Experience","stay":"Kalimpong / Dooars"},{"day":"Day 5","plan":"Drop at NJP / Bagdogra","stay":"—"}]$j$::jsonb,
    $j$["4 nights in carefully selected eco-homestays and heritage lodges","Daily breakfast and local hospitality touches","Private transfers and sightseeing throughout","Local community guide coordination"]$j$::jsonb,
    $j$["Flights / trains to Bagdogra or NJP","Lunches, dinners, and personal snacks","Forest safari permits and entry tickets where applicable","Personal expenses and applicable GST"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Into the Mist-Draped Eastern Hills","description":"Ascend from the plains of North Bengal into quiet pine ridges and rolling tea estates where our Charaivati roots first began in 2010.","stay":"Darjeeling / Offbeat","meals":"Welcome tea"},{"day":"DAY 02","title":"Sunrise Views & Heritage Tea Trails","description":"Wake to golden light over Kanchenjunga before walking through century-old tea gardens and peaceful town lanes.","stay":"Darjeeling / Offbeat","meals":"Breakfast"},{"day":"DAY 03","title":"Kalimpong & Cloud Forests","description":"Journey across Teesta river valleys to quiet monasteries, nurseries, and mist-filled cedar woods.","stay":"Kalimpong / Lava","meals":"Breakfast"},{"day":"DAY 04","title":"Biosphere Walks & Living Heritage","description":"Discover fragile eastern ecosystems and meet local hosts shaping sustainable community tourism.","stay":"Kalimpong / Dooars","meals":"Breakfast"},{"day":"DAY 05","title":"Departure","description":"Return down the winding hills to NJP station or Bagdogra Airport.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    FALSE, TRUE, 6
  ),
  (
    'sikkim', 'VT-SKM-07', 'Sikkim Alpine & Monastic', 'East & North-East',
    '5 Nights 6 Days', '3N Gangtok · 2N Lachung/Pelling', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Cloud-kissed alpine ridges, rhododendron valleys, fluttering prayer flags, and India’s benchmark eco-tourism culture.',
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Eastern Himalaya Night Skies","image":"https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 04 · Yumthang Valley Meadows","image":"https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Eco-tourism model","Monastic serenity","Permit coordination","Curated mountain stays"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Bagdogra / NJP Pickup + Scenic Drive along Teesta to Gangtok","stay":"Gangtok"},{"day":"Day 2","plan":"Tsomgo Lake + Baba Mandir + Rumtek Monastery Visit","stay":"Gangtok"},{"day":"Day 3","plan":"Waterfalls & Mountain Roads to Lachung Village","stay":"Lachung"},{"day":"Day 4","plan":"Yumthang Valley of Flowers + Alpine River Walk","stay":"Lachung"},{"day":"Day 5","plan":"Return Drive to Gangtok + Relaxed Local Market Evening","stay":"Gangtok"},{"day":"Day 6","plan":"Bagdogra / NJP Drop","stay":"—"}]$j$::jsonb,
    $j$["5 nights accommodation in vetted eco-friendly hotels & mountain lodges","Daily breakfast (plus dinner at Lachung)","Private vehicle and permit coordination for restricted alpine areas","Continuous local support throughout your trip"]$j$::jsonb,
    $j$["Airfare / train tickets to Bagdogra or NJP","Unspecified lunches, dinners, and personal expenses","Optional Zero Point extension or ropeway charges","Camera fees, tips, and applicable GST"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Teesta Valley Climb to Gangtok","description":"Follow the emerald Teesta river into Sikkim’s spotless hillside capital wrapped in fluttering prayer flags.","stay":"Gangtok","meals":"Welcome drink"},{"day":"DAY 02","title":"Tsomgo Glacial Lake & Monasteries","description":"Experience high-altitude serenity at Tsomgo Lake framed by sheer alpine walls, paired with monastic calm.","stay":"Gangtok","meals":"Breakfast"},{"day":"DAY 03","title":"Journey to Lachung","description":"Wind northward past cascading waterfalls and terraced slopes into the quiet mountain village of Lachung.","stay":"Lachung","meals":"Breakfast & Dinner"},{"day":"DAY 04","title":"Yumthang Valley Exploration","description":"Stroll through sweeping rhododendron meadows and glacial streams under dramatic eastern Himalayan peaks.","stay":"Lachung","meals":"Breakfast & Dinner"},{"day":"DAY 05","title":"Return to Gangtok","description":"Descend comfortably back to Gangtok with an unhurried evening to enjoy local cuisine.","stay":"Gangtok","meals":"Breakfast"},{"day":"DAY 06","title":"Departure","description":"Transfer smoothly to Bagdogra Airport or NJP Railway Station.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 7
  ),
  (
    'assam', 'VT-ASM-08', 'Assam River & Wilderness', 'East & North-East',
    '4 Nights 5 Days', '2N Kaziranga · 2N Guwahati/Majuli', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Lush river plains, thriving wildlife sanctuaries, rolling tea gardens, and vibrant living traditions of the Brahmaputra.',
    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 02 · Brahmaputra Plains & Wildlife","image":"https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 04 · Quiet Tea Estates","image":"https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Wildlife sanctuary focus","Heritage tea gardens","Local river communities","Private transfers"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Guwahati Arrival + Kamakhya Temple / Brahmaputra Sunset Cruise","stay":"Guwahati"},{"day":"Day 2","plan":"Drive to Kaziranga + Afternoon Tea Estate & Orchid Park Walk","stay":"Kaziranga"},{"day":"Day 3","plan":"Early Morning Wildlife Safari + Rural Village Craft Visit","stay":"Kaziranga"},{"day":"Day 4","plan":"Return to Guwahati / Optional Majuli River Island Extension","stay":"Guwahati"},{"day":"Day 5","plan":"Guwahati Airport Drop","stay":"—"}]$j$::jsonb,
    $j$["4 nights in peaceful nature resorts and curated hotels","Daily breakfast included","Private A/C vehicle for airport transfers and touring","Assistance with safari slots and local eco-guides"]$j$::jsonb,
    $j$["Airfare / train tickets to Guwahati","Unspecified lunches, dinners, and personal snacks","Kaziranga jeep / elephant safari fees and camera permits","Personal expenses and applicable GST"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Guwahati & the Mighty Brahmaputra","description":"Arrive in Assam’s riverine gateway and watch evening reflections unfold along the wide Brahmaputra.","stay":"Guwahati","meals":"Welcome drink"},{"day":"DAY 02","title":"Journey to Kaziranga & Tea Gardens","description":"Travel east along verdant landscapes to Kaziranga, unwinding amid heritage tea estates and Assamese folk warmth.","stay":"Kaziranga","meals":"Breakfast"},{"day":"DAY 03","title":"Wilderness Safari & Living Traditions","description":"Set out respectfully at dawn in search of the iconic one-horned rhinoceros, birdlife, and grassland biodiversity.","stay":"Kaziranga","meals":"Breakfast"},{"day":"DAY 04","title":"Cultural Return / River Island Option","description":"Slowly return to Guwahati or extend onward toward serene Majuli river island.","stay":"Guwahati","meals":"Breakfast"},{"day":"DAY 05","title":"Departure","description":"Transfer to Guwahati Airport with memories of Assam’s warmth and wilderness.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    FALSE, TRUE, 8
  ),
  (
    'meghalaya', 'VT-MGH-09', 'Meghalaya Abode of Clouds', 'East & North-East',
    '4 Nights 5 Days', '2N Shillong · 2N Cherrapunji/Dawki', 'Responsible Journey',
    'On Request', 'Varies by travel date & season',
    'Emerald cloud forests, cascading waterfalls, crystal rivers, and centuries-old living root bridges.',
    'https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 02 · Cherrapunji Cloud Waterfalls","image":"https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 04 · Misty Khasi Hills","image":"https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Living root bridges","Crystal river boating","Khasi hospitality","Low-impact routes"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Guwahati Pickup + Umiam Lake + Drive to Shillong","stay":"Shillong"},{"day":"Day 2","plan":"Laitlum Canyons + Drive to Cherrapunji + Nohkalikai Falls","stay":"Cherrapunji"},{"day":"Day 3","plan":"Living Root Bridge Guided Walk + Mawsmai Caves","stay":"Cherrapunji"},{"day":"Day 4","plan":"Mawlynnong Clean Village + Umngot Crystal River (Dawki) + Return","stay":"Shillong"},{"day":"Day 5","plan":"Guwahati Airport Drop","stay":"—"}]$j$::jsonb,
    $j$["4 nights stay in charming hill hotels and eco-cottages","Daily breakfast included","Private vehicle and hill driver throughout","Local Khasi guide coordination for root bridge trail"]$j$::jsonb,
    $j$["Airfare / train tickets to Guwahati","Lunches, dinners, and personal snacks","Boat ride charges at Dawki and local entry tickets","Personal expenses and applicable GST"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Umiam Lake & Arrival in Shillong","description":"Climb from Assam into the cool pine hills of Meghalaya, stopping by expansive Umiam Lake on your way to Shillong.","stay":"Shillong","meals":"Welcome drink"},{"day":"DAY 02","title":"Laitlum Canyons & Sohra Waterfalls","description":"Stand above dramatic rolling cliffs at Laitlum before journeying through clouds to Cherrapunji’s thundering waterfalls.","stay":"Cherrapunji","meals":"Breakfast"},{"day":"DAY 03","title":"Living Root Bridges & Limestone Caves","description":"Walk gently beneath emerald forest canopies to marvel at bridges woven patiently over generations by Khasi hands.","stay":"Cherrapunji","meals":"Breakfast"},{"day":"DAY 04","title":"Mawlynnong & Umngot River (Dawki)","description":"Visit Asia’s celebrated clean village and glide over the glass-clear waters of the Umngot River before returning to Shillong.","stay":"Shillong","meals":"Breakfast"},{"day":"DAY 05","title":"Departure","description":"Descend comfortably to Guwahati Airport carrying memories of Meghalaya’s rain and warmth.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    FALSE, TRUE, 9
  ),
  (
    'andaman-islands', 'VT-AND-10', 'Andaman Island Sanctuary', 'Islands',
    '4 Nights 5 Days', '2N Port Blair · 2N Havelock (Swaraj Dweep)', 'Island Escape',
    'On Request', 'Varies by travel date & season',
    'Untouched turquoise waters, quiet coral shores, evergreen forests, and unhurried horizons across the Andaman Sea.',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=85',
    $j$[{"caption":"Day 01 · Port Blair Arrival & Coastline","image":"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85"},{"caption":"Day 02 · Havelock Turquoise Lagoons","image":"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"}]$j$::jsonb,
    $j$["Comfortable stays","Ferry coordination","Private transfers","Sightseeing plan"]$j$::jsonb,
    $j$[{"day":"Day 1","plan":"Airport Pickup + Cellular Jail + Corbyn Cove Beach + Light & Sound","stay":"Port Blair"},{"day":"Day 2","plan":"Private Ferry to Havelock + Radhanagar Beach Sunset","stay":"Havelock Island"},{"day":"Day 3","plan":"Elephant Beach / Reef Excursion + Quiet Island Leisure","stay":"Havelock Island"},{"day":"Day 4","plan":"Return Ferry to Port Blair + Ross Island & North Bay","stay":"Port Blair"},{"day":"Day 5","plan":"Airport Drop","stay":"—"}]$j$::jsonb,
    $j$["Daily breakfast and refreshing welcome drink on arrival","Airport pickup & drop with private A/C vehicle","Harbour transfers, inter-island ferry coordination & sightseeing plan","Entry tickets, boat charges & permit assistance","4 nights accommodation across Port Blair and Havelock","Continuous on-ground assistance throughout the journey"]$j$::jsonb,
    $j$["Air ticket to and from Port Blair, Andaman","Unspecified meals (lunch and dinner)","Camera fees and optional water sports activities","Personal expenses such as laundry, calls, and tips","Guide charges at historical monuments and applicable GST"]$j$::jsonb,
    $j$[{"day":"DAY 01","title":"Airport Pickup + Cellular Jail + Corbyn Cove + Light & Sound","description":"Meet our island team on arrival at Port Blair. Check in, unwind along Corbyn Cove Beach, and reflect on India’s freedom story at Cellular Jail followed by the evening Light & Sound show.","stay":"Port Blair","meals":"Welcome drink"},{"day":"DAY 02","title":"Ferry to Havelock + Radhanagar Beach Sunset","description":"Sail across emerald waters to Swaraj Dweep (Havelock). Spend a restorative afternoon watching dusk melt into the Andaman Sea at iconic Radhanagar Beach.","stay":"Havelock Island","meals":"Breakfast"},{"day":"DAY 03","title":"Coral Reef Excursion & Unhurried Island Time","description":"Explore clear shallow reefs around Elephant Beach mindfully without disturbing marine life, followed by a calm afternoon beneath swaying palms.","stay":"Havelock Island","meals":"Breakfast"},{"day":"DAY 04","title":"Return Ferry + Ross Island & North Bay","description":"Return to Port Blair and step onto historic Ross Island and scenic North Bay for coastal panoramas.","stay":"Port Blair","meals":"Breakfast"},{"day":"DAY 05","title":"Airport Drop","description":"After breakfast, transfer comfortably to Port Blair Airport for your journey home.","stay":"—","meals":"Breakfast"}]$j$::jsonb,
    TRUE, TRUE, 10
  )
) AS v(
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  is_featured_home, is_visible, sort_order
)
WHERE NOT EXISTS (SELECT 1 FROM destinations);
