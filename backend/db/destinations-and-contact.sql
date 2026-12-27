-- Migration: Contact message status workflow (unread / seen / solved + reply fields)
-- and Destinations + Home featured gallery aligned strictly to real regions from About Us & Our Story.

ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS seen_at TIMESTAMPTZ;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS reply_subject VARCHAR(255);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS reply_message TEXT;
ALTER TABLE contact_messages ALTER COLUMN status SET DEFAULT 'unread';

-- Map legacy 'unsolved' to 'unread' where not yet seen
UPDATE contact_messages
SET status = 'unread'
WHERE status = 'unsolved' AND seen_at IS NULL;

-- =====================================================================
-- DESTINATIONS PAGE (/destinations) — ONLY regions where Vasudhaiva travels
-- (Kashmir, Ladakh, Zanskar, Himachal Pradesh, Uttarakhand,
--  West Bengal, Sikkim, Assam, Meghalaya, Andaman Islands)
-- =====================================================================
DELETE FROM sections WHERE page_id = (SELECT id FROM pages WHERE slug = 'destinations');

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'text',
  'Undiscovered India, Thoughtfully Curated',
  'From the snow-clad valleys of Kashmir, Ladakh, Zanskar, Himachal Pradesh, and Uttarakhand to the mist-draped hills of West Bengal, Sikkim, Assam, and Meghalaya — and the untouched turquoise shores of the Andaman Islands.',
  '',
  TRUE, 1
FROM pages WHERE slug = 'destinations';

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT id, 'gallery',
  'Where We Travel.',
  $json$[
  {
    "title": "Kashmir",
    "text": "Snow-clad valleys, silent alpine lakes, and timeless hospitality woven into India’s northern crown.",
    "image": "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=85",
    "category": "North Himalaya",
    "badge": "Crown Valley",
    "altitude": "1,585m – 3,980m",
    "coordinates": "34.0837° N, 74.7973° E",
    "duration": "Custom itinerary · lakes, meadows & heritage",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Quiet lakes & shikara dawns", "Pine meadows & mountain villages", "Warm Kashmiri home kitchens"]
  },
  {
    "title": "Ladakh",
    "text": "High mountain passes, ancient cliffside gompas, and mirrored saline lakes under boundless starlit skies.",
    "image": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85",
    "category": "Trans-Himalaya",
    "badge": "Signature Region",
    "altitude": "3,500m – 5,359m",
    "coordinates": "34.1526° N, 77.5771° E",
    "duration": "Custom itinerary · passes, monasteries & lakes",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["High-altitude passes & desert valleys", "Dawn prayers at living monasteries", "Stargazing camps & local homestays"]
  },
  {
    "title": "Zanskar",
    "text": "Remote trans-Himalayan settlements, untamed river canyons, and quiet monastic paths far beyond the tourist trail.",
    "image": "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85",
    "category": "Trans-Himalaya",
    "badge": "Off-Grid",
    "altitude": "3,500m – 5,091m",
    "coordinates": "33.5300° N, 76.8900° E",
    "duration": "Custom itinerary · raw mountain valleys",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Secluded valleys & ancient gompas", "Responsible small-group passages", "Unhurried village hospitality"]
  },
  {
    "title": "Himachal Pradesh",
    "text": "Pine-scented mountain trails, terraced orchards, high cold deserts, and soulful village rhythms across every season.",
    "image": "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=85",
    "category": "North Himalaya",
    "badge": "Charaivati Roots",
    "altitude": "1,800m – 4,500m",
    "coordinates": "31.1048° N, 77.1734° E",
    "duration": "Custom itinerary · hills, valleys & trails",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Quiet mountain villages & forest walks", "Unhurried sunrises & local hosts", "Eco-conscious pacing throughout"]
  },
  {
    "title": "Uttarakhand",
    "text": "Sacred river valleys, wildflower meadows, cedar forests, and serene Himalayan ridges inviting deep reflection.",
    "image": "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=85",
    "category": "North Himalaya",
    "badge": "Charaivati Roots",
    "altitude": "1,400m – 3,800m",
    "coordinates": "30.0668° N, 79.0193° E",
    "duration": "Custom itinerary · nature & mountain spirit",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Alpine meadows & glacial streams", "Forgotten forest trails & villages", "Mindful, zero-disturbance travel"]
  },
  {
    "title": "West Bengal",
    "text": "Mist-draped eastern hills, lush biosphere reserves, quiet forest hamlets, and rich living cultural heritage.",
    "image": "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85",
    "category": "East & North-East",
    "badge": "Since 2010",
    "altitude": "Sea level – 3,636m",
    "coordinates": "27.0360° N, 88.2627° E",
    "duration": "Custom itinerary · hills, forests & heritage",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Misty hill villages & tea trails", "Biosphere & eco-tourism partnerships", "Stories of local artisans & hosts"]
  },
  {
    "title": "Sikkim",
    "text": "Cloud-kissed alpine ridges, rhododendron valleys, fluttering prayer flags, and India’s benchmark eco-tourism culture.",
    "image": "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85",
    "category": "East & North-East",
    "badge": "Since 2010",
    "altitude": "1,650m – 4,500m",
    "coordinates": "27.5330° N, 88.5122° E",
    "duration": "Custom itinerary · alpine & monastic",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Eastern Himalayan mountain vistas", "Peaceful monasteries & alpine lakes", "Community-first sustainable stays"]
  },
  {
    "title": "Assam",
    "text": "Lush river plains, thriving wildlife sanctuaries, rolling tea gardens, and vibrant living traditions of the Brahmaputra.",
    "image": "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85",
    "category": "East & North-East",
    "badge": "Since 2010",
    "altitude": "Brahmaputra Valley",
    "coordinates": "26.2006° N, 92.9376° E",
    "duration": "Custom itinerary · wilderness & culture",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Undisturbed natural habitats", "Warm river-island & rural communities", "Living crafts, music & cuisine"]
  },
  {
    "title": "Meghalaya",
    "text": "Emerald cloud forests, cascading waterfalls, silent canyons, and centuries-old living root bridges in the abode of clouds.",
    "image": "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85",
    "category": "East & North-East",
    "badge": "Since 2010",
    "altitude": "1,200m – 1,960m",
    "coordinates": "25.4670° N, 91.3662° E",
    "duration": "Custom itinerary · clouds, rivers & caves",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Waterfalls & crystal-clear rivers", "Living heritage & Khasi hospitality", "Gentle trails off the crowded map"]
  },
  {
    "title": "Andaman Islands",
    "text": "Untouched turquoise waters, quiet coral shores, evergreen forests, and unhurried island horizons across the Andaman Sea.",
    "image": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85",
    "category": "Islands",
    "badge": "Coastal Sanctuary",
    "altitude": "Andaman Sea",
    "coordinates": "11.7401° N, 92.6586° E",
    "duration": "Custom itinerary · untouched island shores",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Serene beaches & turquoise lagoons", "Mindful marine & coastal conservation", "Quiet sunrises far from crowds"]
  }
]$json$,
  '',
  TRUE, 2
FROM pages WHERE slug = 'destinations';

-- Align Home featured gallery strictly with the same real Indian regions
UPDATE sections
SET content = $json$[
  {
    "title": "Kashmir",
    "text": "Snow-clad valleys, silent alpine lakes, and timeless hospitality woven into India’s northern crown.",
    "image": "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=85",
    "category": "North Himalaya",
    "badge": "Crown Valley",
    "altitude": "1,585m – 3,980m",
    "coordinates": "34.0837° N, 74.7973° E",
    "duration": "Custom itinerary · lakes & meadows",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Quiet lakes & shikara dawns", "Pine meadows & mountain villages", "Warm Kashmiri home kitchens"]
  },
  {
    "title": "Ladakh",
    "text": "High mountain passes, ancient cliffside gompas, and mirrored saline lakes under boundless starlit skies.",
    "image": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85",
    "category": "Trans-Himalaya",
    "badge": "Signature Region",
    "altitude": "3,500m – 5,359m",
    "coordinates": "34.1526° N, 77.5771° E",
    "duration": "Custom itinerary · passes & monasteries",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["High-altitude passes & valleys", "Dawn prayers at monasteries", "Stargazing camps & homestays"]
  },
  {
    "title": "Zanskar",
    "text": "Remote trans-Himalayan settlements, untamed river canyons, and quiet monastic paths beyond the tourist trail.",
    "image": "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85",
    "category": "Trans-Himalaya",
    "badge": "Off-Grid",
    "altitude": "3,500m – 5,091m",
    "coordinates": "33.5300° N, 76.8900° E",
    "duration": "Custom itinerary · raw mountain valleys",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Secluded valleys & ancient gompas", "Responsible small-group passages", "Unhurried village hospitality"]
  },
  {
    "title": "Himachal Pradesh",
    "text": "Pine-scented mountain trails, terraced orchards, high cold deserts, and soulful village rhythms.",
    "image": "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=85",
    "category": "North Himalaya",
    "badge": "Charaivati Roots",
    "altitude": "1,800m – 4,500m",
    "coordinates": "31.1048° N, 77.1734° E",
    "duration": "Custom itinerary · hills & trails",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Quiet mountain villages", "Unhurried sunrises & local hosts", "Eco-conscious pacing"]
  },
  {
    "title": "Sikkim",
    "text": "Cloud-kissed alpine ridges, rhododendron valleys, prayer flags, and mindful eco-tourism culture.",
    "image": "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85",
    "category": "East & North-East",
    "badge": "Since 2010",
    "altitude": "1,650m – 4,500m",
    "coordinates": "27.5330° N, 88.5122° E",
    "duration": "Custom itinerary · alpine & monastic",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Eastern Himalayan vistas", "Peaceful monasteries & lakes", "Community-first stays"]
  },
  {
    "title": "Andaman Islands",
    "text": "Untouched turquoise waters, quiet coral shores, and unhurried horizons across the Andaman Sea.",
    "image": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85",
    "category": "Islands",
    "badge": "Coastal Sanctuary",
    "altitude": "Andaman Sea",
    "coordinates": "11.7401° N, 92.6586° E",
    "duration": "Custom itinerary · island shores",
    "price": "Enquire",
    "priceNote": "Tailor-made",
    "details": ["Serene turquoise lagoons", "Mindful coastal conservation", "Quiet sunrises far from crowds"]
  }
]$json$,
    title = 'Where We Travel.',
    updated_at = NOW()
WHERE section_type = 'gallery'
  AND page_id = (SELECT id FROM pages WHERE slug = 'home');
