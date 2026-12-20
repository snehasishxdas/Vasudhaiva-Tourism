INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible)
VALUES
  ('home', 'Home', TRUE, 1, TRUE),
  ('destinations', 'Destinations', TRUE, 2, TRUE),
  ('why-us', 'Why Us', TRUE, 3, TRUE),
  ('our-story', 'Our Story', TRUE, 4, TRUE),
  ('about', 'About Us', TRUE, 5, TRUE),
  ('contact', 'Contact', TRUE, 6, TRUE)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    is_navbar = EXCLUDED.is_navbar,
    navbar_order = EXCLUDED.navbar_order,
    is_visible = EXCLUDED.is_visible,
    updated_at = NOW();

DELETE FROM navbar_items;

INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order)
SELECT p.id, nav.label, nav.url, TRUE, nav.sort_order
FROM (VALUES
  ('home', 'Home', '/', 1),
  ('destinations', 'Destinations', '/destinations', 2),
  ('why-us', 'Why Us', '/why-us', 3),
  ('our-story', 'Our Story', '/our-story', 4),
  ('about', 'About Us', '/about', 5),
  ('contact', 'Contact', '/contact', 6)
) AS nav(slug, label, url, sort_order)
JOIN pages p ON p.slug = nav.slug;

UPDATE site_settings
SET setting_value = CASE setting_key
      WHEN 'site_tagline' THEN 'Expeditions for the conscious soul · Est. 2018'
      WHEN 'footer_statement' THEN 'Bespoke journeys guided with reverence, zero trace, and the ancient maxim Vasudhaiva Kutumbakam: the world is one family.'
      ELSE setting_value
    END,
    updated_at = NOW()
WHERE setting_key IN ('site_tagline', 'footer_statement');

DELETE FROM sections s
USING pages p
WHERE s.page_id = p.id
  AND p.slug IN ('home', 'destinations', 'why-us', 'our-story', 'about', 'contact');

INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
SELECT p.id, seed.section_type, seed.title, seed.content, seed.media_url, TRUE, seed.sort_order
FROM pages p
JOIN (VALUES
  ('home', 'hero', 'THE WORLD IS
ONE FAMILY.
THE MOUNTAINS,
OUR TEMPLE.', 'Bespoke Himalayan expeditions and trans-continental journeys — guided with reverence, zero trace, and the oldest maxim of all: Vasudhaiva Kutumbakam.', 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&q=90', 1),
  ('home', 'stats', 'Expedition field notes', json_build_array(
    json_build_object('title', 'Leh · now', 'text', '-4°C'),
    json_build_object('title', 'Coordinates', 'text', '34°09′N 77°34′E'),
    json_build_object('title', 'Expeditioners', 'text', '1,420+ summits')
  )::text, '', 2),
  ('home', 'gallery', 'Expeditions with a pulse.', json_build_array(
    json_build_object('title', 'Zanskar & Ladakh High Passes', 'text', 'Traverse cold-desert monasteries, mirrored saline lakes at dusk, and sacred cliffside gompas.', 'image', 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Signature journey', 'altitude', '5,359m Khardung La', 'coordinates', '34.1526° N, 77.5771° E', 'duration', '10 days / 9 nights · high-altitude sanctuary', 'price', '$2,850', 'priceNote', 'From · per person', 'details', json_build_array('Hemis Monastery dawn chant', 'Pangong Tso stargazing camp', 'Nubra Valley bactrian trail')),
    json_build_object('title', 'Kanchenjunga Alpenglow Sanctuary', 'text', 'Witness the world’s third-highest peak blushing amber in the first rays of Himalayan morning sun.', 'image', 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Pure alpine', 'altitude', '8,586m vista', 'coordinates', '27.7025° N, 88.1475° E', 'duration', '12 days / 11 nights · eastern Himalaya trek', 'price', '$3,400', 'priceNote', 'From · per person', 'details', json_build_array('Goecha La panoramic col', 'Rhododendron forest canopy', 'Sherpa alpine tea lodges')),
    json_build_object('title', 'Sacred Kailash & Manasarovar', 'text', 'The cosmic axis of four great Asian rivers. Pure meditation among fluttering wind-horse prayer flags.', 'image', 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1200&q=85', 'category', 'Sacred Circuits', 'badge', 'Sacred circuit', 'altitude', '5,630m Dolma La', 'coordinates', '31.0674° N, 81.3119° E', 'duration', '14 days / 13 nights · spiritual pilgrimage', 'price', '$4,200', 'priceNote', 'From · per person', 'details', json_build_array('Dolma La Pass ascent', 'Lake Manasarovar twilight ritual', 'North Face monastery vigils')),
    json_build_object('title', 'Spiti Valley Slow Passage', 'text', 'Stay with high-altitude communities and follow ancient paths through a stark, beautiful desert.', 'image', 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1200&q=85', 'category', 'Trans-continental', 'badge', 'Small group', 'altitude', '4,500m high desert', 'coordinates', '32.2461° N, 78.0349° E', 'duration', '9 days / 8 nights · community-led journey', 'price', '$2,250', 'priceNote', 'From · per person', 'details', json_build_array('Key monastery at first light', 'Chicham bridge crossing', 'Homestay table with local hosts')),
    json_build_object('title', 'Valley of Flowers Traverse', 'text', 'A measured walk through alpine meadows, glacial streams and quiet mountain villages.', 'image', 'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Wildflower season', 'altitude', '3,658m alpine valley', 'coordinates', '30.7280° N, 79.6050° E', 'duration', '7 days / 6 nights · gentle highland walk', 'price', '$1,750', 'priceNote', 'From · per person', 'details', json_build_array('Guide-led botanical walks', 'Village guesthouse stays', 'Leave-no-trace trail days')),
    json_build_object('title', 'Buddhist Heartlands', 'text', 'Trace living traditions through old monasteries, craft villages and generous mountain kitchens.', 'image', 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=85', 'category', 'Sacred Circuits', 'badge', 'Living heritage', 'altitude', '3,500m cultural route', 'coordinates', '33.2778° N, 78.0000° E', 'duration', '8 days / 7 nights · slow cultural journey', 'price', '$1,980', 'priceNote', 'From · per person', 'details', json_build_array('Local guide at each monastery', 'Traditional food workshops', 'Community craft co-op visit'))
  )::text, '', 2),
  ('home', 'reviews', 'Voices from the summits.', json_build_array(
    json_build_object('author', 'Meera Krishnan', 'initials', 'MK', 'trip', 'Zanskar & Ladakh High Passes · September 2025', 'text', 'I have travelled with many agencies. Vasudhaiva is the only one that felt like family carrying me across a mountain. Every sunrise was choreographed, every silence respected.', 'category', '5,359m · Ladakh', 'rating', 5),
    json_build_object('author', 'Arjun Mehta', 'initials', 'AM', 'trip', 'Spiti Valley Slow Passage · July 2025', 'text', 'The team made a remote journey feel thoughtful and deeply human. We came home with new friends, not just photographs.', 'category', 'Spiti Valley', 'rating', 5),
    json_build_object('author', 'Nina Kapoor', 'initials', 'NK', 'trip', 'Kanchenjunga Alpenglow Sanctuary · May 2025', 'text', 'Patient guides, beautiful pacing, and a real respect for the mountains. This was the kind of travel we had been hoping to find.', 'category', 'Eastern Himalaya', 'rating', 5)
  )::text, '', 3),
  ('home', 'cta', 'Ready to stand where the sky begins?', 'Tell us what you dream of. Our expedition team will help shape a considered, personal journey.', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2200&q=85', 4),

  ('destinations', 'text', 'A considered collection', 'A portfolio of small-group Himalayan passages, sacred circuits and trans-continental journeys.', '', 1),
  ('destinations', 'gallery', 'Expeditions with a pulse.', json_build_array(
    json_build_object('title', 'Zanskar & Ladakh High Passes', 'text', 'Traverse cold-desert monasteries, mirrored saline lakes at dusk, and sacred cliffside gompas.', 'image', 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Signature journey', 'altitude', '5,359m Khardung La', 'coordinates', '34.1526° N, 77.5771° E', 'duration', '10 days / 9 nights · high-altitude sanctuary', 'price', '$2,850', 'priceNote', 'From · per person', 'details', json_build_array('Hemis Monastery dawn chant', 'Pangong Tso stargazing camp', 'Nubra Valley bactrian trail')),
    json_build_object('title', 'Kanchenjunga Alpenglow Sanctuary', 'text', 'Witness the world’s third-highest peak blushing amber in the first rays of Himalayan morning sun.', 'image', 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Pure alpine', 'altitude', '8,586m vista', 'coordinates', '27.7025° N, 88.1475° E', 'duration', '12 days / 11 nights · eastern Himalaya trek', 'price', '$3,400', 'priceNote', 'From · per person', 'details', json_build_array('Goecha La panoramic col', 'Rhododendron forest canopy', 'Sherpa alpine tea lodges')),
    json_build_object('title', 'Sacred Kailash & Manasarovar', 'text', 'The cosmic axis of four great Asian rivers. Pure meditation among fluttering wind-horse prayer flags.', 'image', 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1200&q=85', 'category', 'Sacred Circuits', 'badge', 'Sacred circuit', 'altitude', '5,630m Dolma La', 'coordinates', '31.0674° N, 81.3119° E', 'duration', '14 days / 13 nights · spiritual pilgrimage', 'price', '$4,200', 'priceNote', 'From · per person', 'details', json_build_array('Dolma La Pass ascent', 'Lake Manasarovar twilight ritual', 'North Face monastery vigils')),
    json_build_object('title', 'Spiti Valley Slow Passage', 'text', 'Stay with high-altitude communities and follow ancient paths through a stark, beautiful desert.', 'image', 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1200&q=85', 'category', 'Trans-continental', 'badge', 'Small group', 'altitude', '4,500m high desert', 'coordinates', '32.2461° N, 78.0349° E', 'duration', '9 days / 8 nights · community-led journey', 'price', '$2,250', 'priceNote', 'From · per person', 'details', json_build_array('Key monastery at first light', 'Chicham bridge crossing', 'Homestay table with local hosts')),
    json_build_object('title', 'Valley of Flowers Traverse', 'text', 'A measured walk through alpine meadows, glacial streams and quiet mountain villages.', 'image', 'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=85', 'category', 'Himalayan Passes', 'badge', 'Wildflower season', 'altitude', '3,658m alpine valley', 'coordinates', '30.7280° N, 79.6050° E', 'duration', '7 days / 6 nights · gentle highland walk', 'price', '$1,750', 'priceNote', 'From · per person', 'details', json_build_array('Guide-led botanical walks', 'Village guesthouse stays', 'Leave-no-trace trail days')),
    json_build_object('title', 'Buddhist Heartlands', 'text', 'Trace living traditions through old monasteries, craft villages and generous mountain kitchens.', 'image', 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=85', 'category', 'Sacred Circuits', 'badge', 'Living heritage', 'altitude', '3,500m cultural route', 'coordinates', '33.2778° N, 78.0000° E', 'duration', '8 days / 7 nights · slow cultural journey', 'price', '$1,980', 'priceNote', 'From · per person', 'details', json_build_array('Local guide at each monastery', 'Traditional food workshops', 'Community craft co-op visit'))
  )::text, '', 2),

  ('why-us', 'why', 'Built different, above the clouds.', 'Every decision we make is measured against one question — would we send our own family on this route?', 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1800&q=85', 1),
  ('why-us', 'features', 'Our commitments', json_build_array(
    json_build_object('title', 'Conscious expeditions, crafted end to end', 'text', 'From acclimatization doctors to luxury dome tents — nothing on your mountain is left to chance.'),
    json_build_object('title', 'Carbon-negative journeys', 'text', 'Every booking plants 50 indigenous cedars in the Spiti Valley. Zero single-use plastic, always.'),
    json_build_object('title', 'Indigenous ownership on every route', 'text', 'Sherpa and Changpa partners hold equity in every journey we lead.'),
    json_build_object('title', 'Safety before summits', 'text', 'Experienced guides, thoughtful pacing and transparent turn-around decisions keep people first.')
  )::text, '', 2),
  ('why-us', 'stats', 'Our field record', json_build_array(
    json_build_object('title', '01', 'text', '1,420+', 'category', 'Summits guided safely'),
    json_build_object('title', '02', 'text', '100%', 'category', 'Safety track record')
  )::text, '', 3),

  ('our-story', 'story', 'We do not sell itineraries. We reconnect families of travellers to the pulse of the planet.', E'Vasudhaiva Tourism was born above Manali in 2018, when our founders realized that mountains do not divide nations — they introduce them. From Himalayan passes to Patagonian granite, every journey we lead is guided by the ancient Sanskrit maxim Vasudhaiva Kutumbakam: the world is one family.\n\nWe believe travel is at its best when it moves at the pace of trust. Our small teams work with local guides, hosts and makers who know these landscapes by heart. Together, we create journeys with room for wonder and respect for the places that make them possible.', 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=85', 1),
  ('our-story', 'features', 'The principles we carry', json_build_array(
    json_build_object('title', 'Ethical mountaineering', 'text', 'Small rope teams, honest turnarounds, and summits that respect weather over ego.'),
    json_build_object('title', 'Indigenous ownership', 'text', 'Local partners share in the value of every route we walk and every camp we pitch.'),
    json_build_object('title', 'Carbon-negative journeys', 'text', 'Each expedition supports habitat restoration and leaves single-use plastic behind.')
  )::text, '', 2),
  ('our-story', 'stats', 'Our promise', json_build_array(
    json_build_object('title', 'Summits guided', 'text', '1,420+'),
    json_build_object('title', 'Safety track record', 'text', '100%'),
    json_build_object('title', 'Single-use plastic allowed', 'text', '0g')
  )::text, '', 3),
  ('our-story', 'process', 'How an odyssey unfolds.', json_build_array(
    json_build_object('title', 'Share your dream', 'text', 'One conversation with our concierge desk — your pace, your comfort, your horizon.'),
    json_build_object('title', 'We craft the route', 'text', 'A bespoke itinerary with acclimatization built in, reviewed by our lead guides.'),
    json_build_object('title', 'Acclimatize & ascend', 'text', 'Doctors, oxygen monitoring and Sherpa-led rope teams on every departure.'),
    json_build_object('title', 'Return transformed', 'text', 'Fifty cedar trees planted in your name before you even reach the airport.')
  )::text, '', 4),

  ('about', 'hero', 'A wider world, closer together.', 'Vasudhaiva Kutumbakam — the world is one family. Meet the people and purpose behind every journey.', 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2200&q=90', 1),
  ('about', 'story', 'Travel that brings us closer.', E'We are a small team of travellers, mountain guides and curious listeners who believe a journey should leave you more connected than when you began.\n\nSince 2018, we have built thoughtful expeditions with local hosts and experienced guides. We take time to learn what matters to you, prepare carefully for the places we visit, and make space for the unscripted moments that become the best stories.\n\nFrom your first conversation to the final mile home, our promise is simple: travel with care, meet the world as family, and leave the trail better than you found it.', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&q=85', 2),
  ('about', 'features', 'What guides every journey', json_build_array(
    json_build_object('title', 'Listen first', 'text', 'We learn what matters to you before suggesting where to go.'),
    json_build_object('title', 'Choose with care', 'text', 'We favour authentic experiences and locally rooted partners.'),
    json_build_object('title', 'Make it seamless', 'text', 'We bring the details together, while leaving room for discovery.')
  )::text, '', 3),

  ('contact', 'cta', 'Ready to stand where the sky begins?', 'Tell us what inspires you. Our expedition team will help turn it into a considered, memorable journey.', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2200&q=85', 1),
  ('contact', 'contact', 'Your journey begins with one conversation.', 'Share a few details about the journey you dream of. Our team will be in touch to help shape the route, rhythm and details.', '', 2)
) AS seed(slug, section_type, title, content, media_url, sort_order)
ON p.slug = seed.slug;
