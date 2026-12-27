-- Idempotent migration: add 4 new tour packages from brochures
--   1. Andaman Grandeur — The Emerald Archipelago (CODE: 154, 07N/08D)
--   2. Andaman Odyssey — The Twin Islands Expedition (CODE: 162, 08N/09D)
--   3. Kashmir Tulip Festival & Vaishnodevi — Katra First (CODE: K008, 08N/09D)
--   4. Kashmir Tulip Festival & Vaishnodevi — Srinagar First (CODE: K009, 08N/09D)

ALTER TABLE destinations ADD COLUMN IF NOT EXISTS notes_policy TEXT NOT NULL DEFAULT '';
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS payment_terms TEXT NOT NULL DEFAULT '';

-- 1) Andaman Grandeur — CODE: 154
INSERT INTO destinations (
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  notes_policy, payment_terms, is_featured_home, is_visible, sort_order
)
VALUES (
  'andaman-grandeur-code-154',
  'CODE: 154',
  'Andaman Grandeur — The Emerald Archipelago',
  'Islands',
  '07 Nights / 08 Days',
  '5N Port Blair · 1N Havelock Island · 1N Neil Island',
  'AC Deluxe • MAP',
  'On Request',
  'Per Pax · Excluding Air Ticket (Update exact rate in Admin)',
  'Port Blair • Ross Island • North Bay • Havelock • Neil • Baratang • Mount Manipur / Jolly Buoy — AC Cab & Private Cruise across the Emerald Archipelago.',
  'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1600&q=85',
  $j$[
    {"caption":"Havelock Island — Turquoise Waters & Kalapathar Coast","image":"https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Jolly Buoy Island — Crystal Coral Sanctuary","image":"https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Chidiya Tapu — Crimson Twilight Sunset Over the Bay","image":"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Baratang Island — Emerald Mangrove Creek","image":"https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Mount Manipur (Mount Harriet) — Iconic View Across the Bay","image":"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"}
  ]$j$::jsonb,
  $j$[
    "AC Deluxe • MAP",
    "AC Cab & Private Cruise",
    "Forest & Jarawa Permits",
    "Mount Manipur or Jolly Buoy"
  ]$j$::jsonb,
  $j$[
    {"day":"Day 1","plan":"Port Blair Arrival + Corbyn’s Cove Beach + Cellular Jail (Light & Sound) + Marina Park","stay":"Port Blair"},
    {"day":"Day 2","plan":"Port Blair + Ross Island + North Bay (Coral Island) + Port Blair","stay":"Port Blair"},
    {"day":"Day 3","plan":"Port Blair + Havelock Island (Cruise) + Kalapathar Beach + Radhanagar Sunset","stay":"Havelock Island"},
    {"day":"Day 4","plan":"Havelock + Neil Island (Cruise) + Bharatpur Beach + Natural Bridge + Laxmanpur Beach (Coral Safari & Sunset)","stay":"Neil Island"},
    {"day":"Day 5","plan":"Neil Island + Port Blair (Cruise) + Chidiya Tapu & Munda Pahad Beach Sunset","stay":"Port Blair"},
    {"day":"Day 6","plan":"Port Blair + Jarawa Reserve + Baratang (Limestone Caves, Mangrove Creek, Mud Volcano) + Jogger’s Park","stay":"Port Blair"},
    {"day":"Day 7","plan":"Port Blair + Option 1: Mount Manipur National Park, Chatham Saw Mill & Aquarium Museum | Option 2: Jolly Buoy Island","stay":"Port Blair"},
    {"day":"Day 8","plan":"Port Blair + Port Blair Airport Departure (to Kolkata)","stay":"Departure"}
  ]$j$::jsonb,
  $j$[
    "Accommodation — AC Deluxe Room.",
    "Food Plan — MAP.",
    "Transportation — Dedicated AC Cab.",
    "Parking.",
    "Forest Permit — Included.",
    "Jarawa Permit — Included.",
    "Airport Pick Up & Drop — Included.",
    "Private Cruise Included.",
    "Light and Sound Show ticket for Cellular Jail."
  ]$j$::jsonb,
  $j$[
    "Any other island visit like Jolly Boy Island, Barren Island, Elephant Beach, and others.",
    "Limestone Cave & Mangrove Safari charges.",
    "Any kind of water activity.",
    "Air ticket to and from Port Blair, Andaman.",
    "Unspecified meals (lunch and dinner).",
    "Camera fees and fun rides in the Water Sports Complex.",
    "Personal expenses such as telephone, fax, internet, and laundry.",
    "Any extra excursions or sightseeing apart from the confirmed itinerary.",
    "Guide charges at historical places such as Cellular Jail."
  ]$j$::jsonb,
  $j$[
    {
      "day": "DAY 01",
      "title": "Into the Emerald Archipelago",
      "description": "Leaving behind the monotonous rhythm of city life, your journey opens toward the Emerald Archipelago of Andaman. Upon arrival at Port Blair, you are welcomed and transferred to your hotel to pause and unwind. As the afternoon softens, step out to feel the sea breeze along Corbyn’s Cove Beach before walking into the solemn corridors of Cellular Jail, where the heroic saga of India’s freedom struggle still echoes through stone and silence. At dusk, witness the moving Light and Sound Show at Cellular Jail, followed by a peaceful evening visit to Marina Park (Rajiv Gandhi Park) before returning to your hotel for the night.",
      "stay": "Port Blair",
      "meals": "MAP (Dinner)"
    },
    {
      "day": "DAY 02",
      "title": "Echoes of History & Coral Gardens",
      "description": "After a hearty morning breakfast, set out across the glistening waters to Ross Island—once the residential and administrative headquarters of the British and Japanese during their rule of South East Asia, and fondly nicknamed the Paris of the East, where banyan roots now gently embrace historic ruins. From there, continue to North Bay (Coral Island), where translucent waters reveal vibrant coral reefs, exotic ornamental fish, and thriving marine life—an ideal sanctuary for snorkelling and water adventures. By afternoon, sail back to Port Blair and rest for the evening.",
      "stay": "Port Blair",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 03",
      "title": "Sailing to Havelock & Golden Horizons",
      "description": "Rise early with the island dawn, enjoy breakfast, and transfer by cab to Port Blair jetty to board your cruise to Havelock Island—a scenic voyage of around 1.5 to 2 hours across open blue seas (weather permitting), arriving mid-morning (approximately 8:45 AM – 10:00 AM). A private A/C cab awaits at Havelock jetty to escort you to your hotel for check-in and a brief rest. Your first encounter with the island begins at Kalapathar Beach, where pristine blue waters meet dramatic dark shoreline rocks in hushed beauty. After unhurried moments by the sea and lunch at your hotel or a local restaurant, head toward the legendary Radhanagar Beach—celebrated by TripAdvisor as the 8th best beach in the world. Stay as the sky melts into amber and gold; the sunset at Radhanagar Beach is one of the finest in the islands and a memory for a lifetime. Return to your hotel after dusk to retire for the day.",
      "stay": "Havelock Island",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 04",
      "title": "The Quiet Charm of Neil Island",
      "description": "Wake early for breakfast and check out, heading to Havelock jetty to sail onward to tranquil Neil Island, arriving mid-morning (approximately 9:30 AM – 10:30 AM). Your private A/C cab welcomes you at the jetty and transfers you to your hotel to settle in and rest. Soon after, step onto the soft sands of Bharatpur Beach—one of Neil Island’s brightest gems—where shallow turquoise waters invite optional water sports such as jet skiing and glass-bottom boat rides (on spot payment). Return to the hotel for your scheduled lunch, then spend a wonder-filled afternoon exploring the sculpted coral arch of Natural Bridge / Howrah Bridge. Later, head to Laxmanpur Beach to enjoy a memorable Coral Safari (on spot payment) and witness another unforgettable island sunset painting the horizon before returning to your hotel for the night.",
      "stay": "Neil Island",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 05",
      "title": "Island Farewells & Sunset at Chidiya Tapu",
      "description": "After breakfast, bid farewell to the quiet shores of Neil Island—carrying sweet memories of its blue waters—and board your cruise back to Port Blair. Check in to your hotel, enjoy lunch, and unwind for a while before setting out toward Chidiya Tapu, a serene bird sanctuary framed by dense tropical greenery. Nearby Munda Pahad Beach is one of Port Blair’s most scenic coastal viewpoints, where birdsong meets the gentle tide and a truly spectacular sunset closes the day. After twilight settles over the bay, return to your hotel to rest.",
      "stay": "Port Blair",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 06",
      "title": "Into the Wild: Baratang, Caves & Jogger’s Park",
      "description": "An early adventure calls today: rise in the pre-dawn hours (around 3:00 AM – 3:30 AM) and depart the hotel early morning (approximately 4:00 AM – 4:30 AM) toward Baratang Island, travelling along the emerald corridor of the Jarawa Reserve Forest. Reach the convoy entry gate in the early morning (approximately 6:00 AM – 6:30 AM), crossing the restricted tribal reserve under police security—an unforgettable drive of roughly an hour through untouched wilderness. From the jetty, glide by shared speedboat through winding emerald waterways to discover the ancient Limestone Caves and Mangrove Creek. Return to Baratang Jetty around midday for lunch before visiting the rare Mud Volcano. Later, join the afternoon return convoy (approximately 2:30 PM – 3:30 PM) back to Port Blair. In the evening, take a leisurely walk to Jogger’s Park to enjoy a breathtaking view of the airport runway and flights taking off and landing against the evening sky before returning to your hotel.",
      "stay": "Port Blair",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 07",
      "title": "Choose Your Experience: Mount Manipur or Jolly Buoy",
      "description": "Option 1 — Mount Manipur & Island Heritage: After breakfast and some relaxed rest, take a scenic ferry ride from Port Blair toward Mount Harriet—officially named Mount Manipur National Park, South Andaman’s highest viewpoint and famously featured on the old ₹20 note—for sweeping island panoramas, serene rainforest trails, rich birdlife, and poignant freedom-struggle history. Later, visit the historic Chatham Saw Mill and the Aquarium Museum before returning to your hotel.\n\nOption 2 — Jolly Buoy Island (Coral Sanctuary): Alternatively, set out after an early breakfast toward Wandoor Jetty and sail into the protected Mahatma Gandhi Marine National Park to discover Jolly Buoy Island—a pristine, plastic-free eco-paradise where crystal-clear turquoise waters reveal vibrant underwater coral gardens and colourful marine life. Enjoy unhurried moments along its untouched white sands or glide over the reefs before returning to Port Blair by afternoon to unwind (subject to permit & seasonal opening).",
      "stay": "Port Blair",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 08",
      "title": "Carrying the Islands Home",
      "description": "Enjoy a relaxed island breakfast and a few quiet moments before checking out of your hotel and proceeding to Port Blair Airport. As you board your flight back toward Kolkata, you carry more than photographs—you return with a heart full of salt breeze, rainforest vistas, golden sunsets, and remarkable memories to inspire a fresh beginning in everyday life.",
      "stay": "Departure",
      "meals": "Breakfast"
    }
  ]$j$::jsonb,
  $txt$1. Child age within up to 03 years: 00% of package cost and schedule cruise fare.
2. Child age within up to 03 years to 05 years: 20% of package cost and schedule cruise fare.
3. Child above 05 years: treated as an adult.
4. This is a tentative tour programme. Tour programme will change due to weather condition and any other circumstances.
Package cost excludes air ticket.$txt$,
  $txt$PAYMENT TERMS & CONDITIONS
• Booking amount 50% as an advance of total package value.
• Remaining payment should commence within 03 hours of check-in at Port Blair accommodation.
• All payment should be cleared before the commencement of the services.

FOR FURTHER CLARIFICATION
Biswajit Dutta / Aditi Ghosh
M: 0 8584071770 / 0 8902766034 | info@vasudhaivatourism.com

KOLKATA OFFICE — Vasudhaiva Tourism Pvt. Ltd.
Kundu Bagan, Mandir Para, P.O- Birati, P.S - Nimta, Kolkata - 700051, West Bengal, India.

PORT BLAIR OFFICE — Vasudhaiva Tourism Pvt. Ltd.
Naya Gaon, Fisheries Colony, Port Blair, Pincode - 744101, Andaman & Nicobar Island, India.

“Beauty Lies in the eye of Beholder…”$txt$,
  FALSE,
  TRUE,
  (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM destinations)
)
ON CONFLICT (slug) DO NOTHING;

-- 2) Andaman Odyssey — CODE: 162
INSERT INTO destinations (
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  notes_policy, payment_terms, is_featured_home, is_visible, sort_order
)
VALUES (
  'andaman-odyssey-code-162',
  'CODE: 162',
  'Andaman Odyssey — The Twin Islands Expedition',
  'Islands',
  '08 Nights / 09 Days',
  '4N Port Blair · 1N Havelock · 1N Neil · 1N Diglipur · 1N Rangat',
  'AC Deluxe • All Meals',
  'On Request',
  'Per Pax · Excluding Air Ticket (Update exact rate in Admin)',
  'Port Blair • Ross & North Bay • Havelock • Neil • Chidiya Tapu • Diglipur • Ross & Smith • Rangat • Baratang — “Come, Walk Where Two Islands Meet the Tide”.',
  'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?auto=format&fit=crop&w=1600&q=85',
  $j$[
    {"caption":"Ross & Smith Twin Islands — Natural Sandbar Expedition","image":"https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Dhaninallah, Rangat — The 713-Metre Mangrove Boardwalk","image":"https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Kalapathar Beach, Havelock — Black Boulders & Jade Waters","image":"https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Bharatpur Beach, Neil Island — Crystal-Clear Coral Lagoon","image":"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85"}
  ]$j$::jsonb,
  $j$[
    "AC Deluxe • All Meals",
    "Ross & Smith Twin Islands",
    "AC Cab & Private Cruise",
    "Dhaninallah 713m Boardwalk"
  ]$j$::jsonb,
  $j$[
    {"day":"Day 01","plan":"Port Blair Arrival + Corbyn’s Cove Beach + Cellular Jail & Light & Sound Show + Marina Park","stay":"Port Blair"},
    {"day":"Day 02","plan":"Port Blair + Ross Island Heritage Walk + North Bay (Coral Island) Excursion","stay":"Port Blair"},
    {"day":"Day 03","plan":"Port Blair + Private Cruise to Havelock + Kalapathar Beach + Radhanagar Beach Sunset","stay":"Havelock Island"},
    {"day":"Day 04","plan":"Havelock + Private Cruise to Neil Island + Bharatpur Beach + Natural Bridge + Laxmanpur Beach","stay":"Neil Island"},
    {"day":"Day 05","plan":"Neil Island + Return Cruise to Port Blair + Chidiya Tapu Bird Sanctuary & Munda Pahad Sunset","stay":"Port Blair"},
    {"day":"Day 06","plan":"Port Blair + Jarawa Reserve Convoy + Dhaninallah (713m Bridge), Aamkunj, Morrice Dera & Panchavati + Diglipur","stay":"Diglipur"},
    {"day":"Day 07","plan":"Diglipur (Aerial Bay Jetty) + Ross & Smith Twin Islands Sandbar Excursion + Drive to Rangat","stay":"Rangat"},
    {"day":"Day 08","plan":"Rangat + Baratang Island + Mangrove Creek & Limestone Caves + Mud Volcano (Opt.) + Port Blair","stay":"Port Blair"},
    {"day":"Day 09","plan":"Port Blair Leisure Morning + Airport Drop for Return Flight to Kolkata","stay":"Departure"}
  ]$j$::jsonb,
  $j$[
    "Accommodation — AC Deluxe Room.",
    "Food — (Breakfast, Lunch & Dinner).",
    "Transportation — (AC).",
    "Boat for (Ross Island & North Bay Island).",
    "Parking.",
    "Toll Tax.",
    "Forest Permit.",
    "Jarawa Permit.",
    "Airport Pick Up & Drop.",
    "Private Cruise.",
    "Light and Sound Show — Cellular Jail.",
    "Ross and Smith Island Trip."
  ]$j$::jsonb,
  $j$[
    "Any other island visit like Jolly Boy Island, Barren Island, Elephant Beach, and others.",
    "Limestone Cave & Mangrove Safari charges.",
    "Any kind of water activity.",
    "Air ticket to and from Port Blair, Andaman.",
    "Unspecified meals, snacks, mineral water, or beverages.",
    "Camera fees and fun rides in the Water Sports Complex.",
    "Personal expenses such as telephone, fax, internet, and laundry.",
    "Any extra excursions or sightseeing apart from the confirmed itinerary.",
    "Guide charges at historical places such as Cellular Jail."
  ]$j$::jsonb,
  $j$[
    {
      "day": "DAY 01",
      "title": "Echoes of Freedom & Coastal Twilight",
      "description": "Touch down at Port Blair, where salt-kissed breezes and palm-lined horizons welcome you to the Andaman archipelago. After a warm airport reception and a smooth hotel check-in, take an unhurried breather before setting out for the golden arc of Corbyn’s Cove Beach, a tranquil crescent bay ideal for your first seaside stroll. As afternoon mellows into twilight, step inside the solemn corridors of the historic Cellular Jail—a poignant monument to India’s freedom struggle—followed by the stirring Light and Sound Show that brings its untold stories to life beneath the stars. Round off your opening evening with a breezy promenade along Marina Park (Rajiv Gandhi Park) before retiring to your hotel.",
      "stay": "Port Blair",
      "meals": "All Meals"
    },
    {
      "day": "DAY 02",
      "title": "Ghosts of Empire & Coral Gardens",
      "description": "After breakfast, skim across the harbour waters by boat to Ross Island, the former administrative headquarters of both British and Japanese regimes, once fondly nicknamed the “Paris of the East.” Today, giant banyan roots drape gracefully over crumbling colonial arches, ballrooms, and chapels while friendly deer wander through dappled sunlight. Continue across the bay to North Bay (Coral Island), where translucent shallows reveal flourishing coral reefs and kaleidoscopic ornamental fish. Guests may unwind along the shore or opt for snorkelling and underwater activities before cruising back to Port Blair for a relaxed evening.",
      "stay": "Port Blair",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 03",
      "title": "Sailing to the Emerald Shores of Havelock",
      "description": "Enjoy an early breakfast and board your private cruise from Port Blair Jetty for a scenic one-and-a-half to two-hour voyage across the deep turquoise Andaman Sea, reaching Havelock Island around late morning (approx. 8:45 AM – 10:00 AM). A private A/C cab transfers you to your island resort to refresh and settle in. Begin your exploration at serene Kalapathar Beach, famed for its striking black volcanic boulders framed by silvery sand and jade water. After lunch, journey to the crown jewel of the archipelago—Radhanagar Beach, celebrated by TripAdvisor as the 8th best beach in the world—where velvety white sands, lush rainforest cliffs, and a radiant sunset create pure tropical magic.",
      "stay": "Havelock Island",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 04",
      "title": "Natural Bridges & Coral Safaris of Neil Island",
      "description": "After an early breakfast and check-out, glide across gentle blue waters on a private cruise to Neil Island, arriving around mid-morning (approx. 9:30 AM – 10:30 AM). Your private A/C cab escorts you to the resort before whisking you to Bharatpur Beach, a sun-drenched lagoon where optional water adventures such as jet skiing and glass-bottom boat rides await on spot payment. Following lunch, marvel at the sculpted rock archway of the Natural Bridge (Howrah Bridge), carved over centuries by ocean tides, and conclude your afternoon at Laxmanpur Beach—renowned for its optional Coral Safari (on spot payment) and a breathtaking pastel sunset.",
      "stay": "Neil Island",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 05",
      "title": "Returning to the Mainland & Chidiya Tapu Sunset",
      "description": "Savour an unhurried island breakfast, check out from your resort, and board the return private cruise back to Port Blair. Upon arrival, check into your hotel and enjoy a hearty lunch before setting off on a scenic coastal drive southward to Chidiya Tapu, an enchanting wooded sanctuary alive with the chorus of endemic island birds. Follow the shaded forest edge to Munda Pahad Beach, where dramatic silhouetted trees meet calm tidal waters and the sun sinks in molten shades of amber and crimson—widely hailed as one of the finest sunset viewpoints in the Andamans.",
      "stay": "Port Blair",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 06",
      "title": "Into the Northern Wilds: Rangat to Diglipur",
      "description": "Rise before dawn (approx. 3:00 AM – 3:30 AM) and depart early (approx. 4:00 AM – 4:30 AM) on an unforgettable overland expedition along the Andaman Trunk Road. Reach the Jarawa Reserve Forest convoy gate around early morning (approx. 6:00 AM – 6:30 AM) for an awe-inspiring, roughly one-hour police-escorted drive through untouched primeval rainforest. Continuing northward through Middle Andaman via Rangat toward Diglipur, pause at hidden coastal wonders: stroll the iconic 713-metre wooden mangrove boardwalk at Dhaninallah Beach, admire the eco-friendly sands of Aamkunj Beach, take in the twin rock formations of Morrice Dera Beach, and pause by the cascading Panchavati Waterfalls before checking in at Diglipur.",
      "stay": "Diglipur",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 07",
      "title": "The Disappearing Sandbar of Ross & Smith Islands",
      "description": "Wake to a tranquil North Andaman morning and enjoy a hearty breakfast before heading to Aerial Bay Jetty at Diglipur. Board a speedboat across crystalline waters to the showstopping twin gems of Ross and Smith Islands. Joined by a sweeping curve of dazzling white sand amidst gem-green shallows, this natural sandbar vanishes beneath the waves at high tide and magically re-emerges as the tide recedes—allowing you to walk right from one island to the other. Encircled by a protected Marine Sanctuary teeming with vibrant coral gardens and tropical fish, it is an experience unlike anywhere else in India. Later, cruise back to Aerial Bay Jetty and drive south to Rangat for a restful overnight stay.",
      "stay": "Rangat",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 08",
      "title": "Mangrove Creeks, Limestone Caves & Return",
      "description": "After an early breakfast and a leisurely look around serene Rangat, check out and journey toward Baratang Island. From the jetty, board a shared speedboat that threads through dramatic canopies of Mangrove Creeks, leading to a shaded forest walk into the ancient Limestone Caves, where millennia of mineral formations glow like natural sculptures. Return to Baratang Jetty around midday for lunch, with an optional excursion to the rare, gently bubbling Mud Volcano. By mid-afternoon (approx. 2:30 PM – 3:30 PM), join the return convoy through the lush tribal reserve and reach your Port Blair hotel by evening.",
      "stay": "Port Blair",
      "meals": "Breakfast, Lunch & Dinner"
    },
    {
      "day": "DAY 09",
      "title": "Farewell to the Emerald Archipelago",
      "description": "Enjoy a relaxed final morning breakfast and take a quiet moment to soak in the island calm. After hotel check-out, our private A/C vehicle transfers you smoothly to Port Blair Airport for your onward flight back to Kolkata, carrying home sunlit memories of twin sandbars, glowing sunsets, and untamed tropical wilderness.",
      "stay": "Departure: Port Blair",
      "meals": "Breakfast"
    }
  ]$j$::jsonb,
  $txt$1. Child age within up to 03 years: 00% of package cost and schedule cruise fare.
2. Child age within up to 03 years to 05 years: 20% of package cost and schedule cruise fare.
3. Child above 05 years is treated as an adult.
4. This is a tentative tour programme. Tour programme will change due to weather conditions and any other circumstances.
Note: All timings are approximate and subject to ferry schedules, convoy windows, tide cycles & island weather conditions. Package cost excludes air ticket.$txt$,
  $txt$PAYMENT TERMS & CONDITIONS
• Booking amount: 50% as an advance of total package value.
• Remaining payment should commence within 03 hours of check-in at Port Blair accommodation.
• All payment should be cleared before the commencement of the services.

FOR FURTHER CLARIFICATION
Biswajit Dutta / Aditi Ghosh
M: 0 8584071770 / 0 8902766034 | info@vasudhaivatourism.com

KOLKATA HEAD OFFICE — Vasudhaiva Tourism Pvt. Ltd.
Kundu Bagan, Mandir Para, P.O- Birati, P.S- Nimta, Kolkata - 700051, West Bengal, India.

PORT BLAIR OFFICE — Vasudhaiva Tourism Pvt. Ltd.
Naya Gaon, Fisheries Colony, Port Blair, Pincode - 744101, Andaman & Nicobar Island, India.

“Beauty Lies in the eye of Beholder…”$txt$,
  FALSE,
  TRUE,
  (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM destinations)
)
ON CONFLICT (slug) DO NOTHING;

-- 3) Kashmir Tulip Festival & Vaishnodevi — CODE: K008 (Katra First)
INSERT INTO destinations (
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  notes_policy, payment_terms, is_featured_home, is_visible, sort_order
)
VALUES (
  'kashmir-tulip-festival-vaishnodevi-k008',
  'CODE: K008',
  'Kashmir Tulip Festival & Vaishnodevi (Katra First)',
  'North Himalaya',
  '08 Nights / 09 Days',
  '2N Katra · 4N Srinagar · 2N Pahalgam',
  'Deluxe Hotel • AP',
  '₹22,500/-',
  'Per Head · Incl. Sleeper Class Train · Min 02 PAX (AC Train/Room & GST extra)',
  'Jammu • Katra • Srinagar • Gulmarg • Sonamarg • Pahalgam • Jammu — Spring Special: Where Sacred Blessings Meet a Symphony of Spring Blooms (Tulip Garden, Mar–Apr).',
  'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1600&q=85',
  $j$[
    {"caption":"Indira Gandhi Memorial Tulip Garden, Srinagar — Spring Special (March–April)","image":"https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Golden Sunset Reflections on Dal Lake — Signature Floating Shikara Ride","image":"https://images.unsplash.com/photo-1566837497312-7be7830ae9b1?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Alpine Meadows of Gulmarg & Himalayan Ranges","image":"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85"}
  ]$j$::jsonb,
  $j$[
    "Tulip Garden (Mar–Apr)",
    "Mata Vaishnodevi Darshan",
    "Train (Sleeper Incl.)",
    "Floating Shikara Ride"
  ]$j$::jsonb,
  $j$[
    {"day":"Day 01","plan":"Arrival at Jammu + Scenic Drive to Katra + Local Market Leisure","stay":"Katra"},
    {"day":"Day 02","plan":"Sacred Pilgrimage to Mata Vaishnodevi (Mata Ki Darbar)","stay":"Katra"},
    {"day":"Day 03","plan":"Katra to Srinagar + Chashme Shahi + Pari Mahal & Dal Lake Vistas","stay":"Srinagar"},
    {"day":"Day 04","plan":"Tulip Festival (Indira Gandhi Memorial Tulip Garden) + Shankaracharya Temple + Mughal Gardens + Golden Sunset Shikara","stay":"Srinagar"},
    {"day":"Day 05","plan":"Drang Eco Village + Alpine Wonders of Gulmarg + Local Shopping","stay":"Srinagar"},
    {"day":"Day 06","plan":"Sonamarg — The Golden Meadow Excursion + Return to Srinagar","stay":"Srinagar"},
    {"day":"Day 07","plan":"Srinagar to Pahalgam via Kesar Saffron Fields, Apple Valley & Lidder River","stay":"Pahalgam"},
    {"day":"Day 08","plan":"Aru Valley + Chandanwari & Betaab Valley Excursion","stay":"Pahalgam"},
    {"day":"Day 09","plan":"Pahalgam to Jammu + Local Market + Return Train Journey","stay":"Return Journey"}
  ]$j$::jsonb,
  $j$[
    "Accommodation — Super Deluxe Hotel / Resort.",
    "Food Plan — AP (Veg or Non-Veg).",
    "Car Type — Xylo, Innova, Traveller as per occupancy.",
    "Car parking, toll tax.",
    "Pick up from & drop at Jammu.",
    "Welcome Kit.",
    "Primary health facility.",
    "Cab for Pahalgam sightseeing included.",
    "A Floating Shikara ride with melodious songs of the golden era in Dal Lake.",
    "Sleeper Class (Up/Down) Train Ticket included."
  ]$j$::jsonb,
  $j$[
    "Gondola ride in Gulmarg, pony ride & any type of personal activities.",
    "Sonamarg local union cab for Zero Point, horse/pony riding for Thajiwas Glacier & other Sonamarg activities/sightseeing (at own cost).",
    "River rafting at Rafting Point (en route to Pahalgam) or Sind River (at own cost).",
    "Meal or any kind of food item during train journey.",
    "Mineral water, cold drinks, ice cream and any type of beverage."
  ]$j$::jsonb,
  $j$[
    {
      "day": "DAY 01",
      "title": "Arrival at Jammu & Scenic Drive to Katra",
      "description": "Your story begins as you step into Jammu at 00:00 P.M., where our warm representative greets you with a welcoming smile. Soon, the hum of the city fades into winding roads leading toward the sacred foothills of Katra, where you arrive by 00:00 P.M. (tentative). Check in to your hotel, take a slow breath, and let the mountain calm settle in. The rest of the day unfolds at your own pace—wander through Katra’s lively local market if you wish—before returning for an early, comforting dinner and a deep, restful sleep beneath the Trikuta hills.",
      "stay": "Katra",
      "meals": "AP (Dinner)"
    },
    {
      "day": "DAY 02",
      "title": "Sacred Pilgrimage to Mata Vaishnodevi",
      "description": "The morning arrives crisp and filled with devotion. Wake up very early in the morning, freshen up with a bath, and step out into Katra’s quiet rhythm to begin the sacred ascent to “Mata Ki Darbar.” With every step, chanting echoes through the hills as you make your way to offer heartfelt prayers and seek the divine blessings of Mata Vaishnodevi. By evening, you return to the warmth of your hotel, carrying a quiet peace within. Enjoy an early dinner, pack your bags with anticipation for the valley waiting tomorrow, and drift off to sleep.",
      "stay": "Katra",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 03",
      "title": "Katra to Srinagar & Royal Mughal Vistas",
      "description": "After an early breakfast, you bid farewell to Katra and set off toward the jewel of the Himalayas—Srinagar. Along the journey, watch the scenery unfold like a painted scroll, giving way to emerald valleys and towering peaks. Upon arriving in Srinagar, we aim to visit the timeless Chashme Shahi and the terraced heights of Pari Mahal. Pause here for a moment and take it all in: Shankaracharya Temple stands watch on one side, Hazratbal Mosque shimmers on the other, soft clouds drift like canoes across the mountains behind Pari Mahal, and the whole of Srinagar lies reflected gracefully upon the canvas of Dal Lake.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 04",
      "title": "The Tulip Festival Experience, Mughal Gardens & Golden Sunset Shikara [FESTIVAL HIGHLIGHT]",
      "description": "This morning writes the most colourful chapter of your journey. After breakfast, step into the crown jewel of Kashmir’s spring—the iconic Indira Gandhi Memorial Tulip Garden (March–April)—where endless waves of crimson, gold, and violet tulips sway beneath the watchful Zabarwan hills. From there, your day meanders through history and beauty across Shankaracharya Temple, Nishat Bagh, the Botanical Garden, and Shalimar Bagh. As twilight softens the sky, drift across Dal Lake on our signature “Floating Shikara Ride,” accompanied by nostalgic melodies of the golden era. Watch the sunset melt slowly behind the Zabarwan, Pir Panjal, and Mahadev ranges—a timeless frame you will carry forever. For couples seeking pure romance, an intimate Candlelight Dinner on the Shikara can also be arranged on request.\n\n# Optional Experience: A special Shikara tour covering Kabutarkhana, Chaar Chinar, Floating Garden, Mughal Lake, Lotus Lake, and Fobara can be arranged at a nominal cost.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 05",
      "title": "Drang Eco Village & Alpine Wonders of Gulmarg",
      "description": "Begin the morning quietly at Drang Eco Village, where rushing glacial streams turn a quaint local hydroelectric project into a living harmony of nature and craft. After breakfast, climb higher toward the enchanting alpine meadows of Gulmarg, where crisp pine-scented air and sweeping snow-kissed vistas slow time down. Wander freely through this mountain wonderland before beginning your descent back toward Srinagar, with time to pause for local shopping along the way. Back at your hotel, a warm, scheduled evening meal awaits.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 06",
      "title": "Sonamarg — The Golden Meadow",
      "description": "Today unfolds like an adventure tale as you leave Srinagar for Sonamarg—lovingly called the ‘Golden Meadow’—cradled between dense emerald forests and dramatic snowy peaks. Spend your day soaking in the breathtaking mountain vistas around the meadow. If you wish to explore further—such as Thajiwas Glacier (via horse/pony ride), Zero Point (via local union cab), or spots like Gadibal Fish Point, Baltal Base Camp, Vishansar & Kishansar Lakes, and Nilgrat—or indulge in trekking, river rafting, and fishing in the Sind River, these can be arranged locally at your own cost (excluded from package). By evening, return to Srinagar for a warm dinner and a comfortable night’s rest, packing your bags for tomorrow’s valley escape.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 07",
      "title": "Srinagar to Pahalgam — Valley of Shepherds",
      "description": "After an early breakfast, check out from your hotel and follow the scenic road south toward the idyllic town of Pahalgam. Along the way, watch the valley open up in unforgettable shades of beauty—pause at the fragrant Kesar (Saffron) Fields, stroll past the lush orchards of Apple Valley, take in the sweeping serenity from the Lidder River Bed View Point, and pass by the lively Rafting Point (river rafting available at own cost if desired). All the while, the Lidder River greets you with its soothing, melancholic song as you wind past pine-fringed slopes and timeless rural charm. Arrive in Pahalgam and spend the afternoon unhurried—wandering its quiet lanes and letting the unspoiled serenity of the surrounding valley wash over you.",
      "stay": "Pahalgam",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 08",
      "title": "Aru Valley, Chandanwari & Betaab Valley",
      "description": "After breakfast, venture deeper into the mountains toward Aru Valley—the last village and a cherished haven for trekkers. Ringed by towering snow-capped peaks and dense forests, this tranquil corner of earth is where the Lidder River dances restlessly down the slopes. Should your heart wish for more, you may also visit the cinematic beauty of Chandanwari or Betaab Valley. Return to Pahalgam by evening for one last cozy night beneath the starlit Himalayan sky.",
      "stay": "Pahalgam",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 09",
      "title": "Pahalgam to Jammu — A Heartfelt Farewell",
      "description": "Savour one final early breakfast in the crisp mountain air before beginning your journey back to Jammu. On arrival, take a leisurely stroll through the local market to gather keepsakes and little pieces of Kashmir for loved ones. As you leave Paradise on Earth behind and return toward the familiar rhythm of city life, you carry far more than photographs—you leave with a quiet oath to return to these valleys again.",
      "stay": "Return Journey",
      "meals": "Breakfast"
    }
  ]$j$::jsonb,
  $txt$CHILD POLICY
• Up to 02 Years: 10% of Package Cost
• Between 03 to 05 Years: 40% of Package Cost
• Above 06 Years: Treated as an Adult

IMPORTANT NOTE
This is a tentative tour programme. Tour programme will be changed due to weather conditions and any other circumstances. AC Train, AC Room, and GST (if bill required) will be charged extra. Suitable for at least 02 PAX.$txt$,
  $txt$PAYMENT TERMS & CONDITIONS
• Booking Amount: 50% as an advance of total package value.
• Final Payment: Full payments must be paid before 15 days from date of journey.
• All payment should be cleared before the commencement of the services.

CANCELLATION RULES
• Before 45 Days from DOJ: 15%
• Before 30 Days from DOJ: 30%
• Before 15 Days from DOJ: 40%
• Before 07 Days from DOJ: 55%
• Within 01 to 07 Days DOJ: No Cancellation

FOR FURTHER CLARIFICATION
Biswajit Dutta
Contact: 0 8584071770 / 0 8902766034 | info@vasudhaivatourism.com

HEAD OFFICE (KOLKATA) — Vasudhaiva Tourism Pvt. Ltd.
Kundu Bagan, Mandir Para, P.O. Birati, P.S. Nimta, Kolkata - 700051, West Bengal, India

BRANCH OFFICE (KASHMIR) — Vasudhaiva Tourism Pvt. Ltd.
Check Sari, Warpora, Pattan, Baramullah, Pin Code - 193121, Jammu & Kashmir, India

“Beauty lies in the eye of the beholder…” — Thank you for your time.$txt$,
  FALSE,
  TRUE,
  (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM destinations)
)
ON CONFLICT (slug) DO NOTHING;

-- 4) Kashmir Tulip Festival & Vaishnodevi — CODE: K009 (Srinagar First)
INSERT INTO destinations (
  slug, code, name, region, duration, nights_summary, trip_type,
  price_display, price_note, short_description, hero_image,
  gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
  notes_policy, payment_terms, is_featured_home, is_visible, sort_order
)
VALUES (
  'kashmir-tulip-festival-vaishnodevi-k009',
  'CODE: K009',
  'Kashmir Tulip Festival & Vaishnodevi (Srinagar First)',
  'North Himalaya',
  '08 Nights / 09 Days',
  '4N Srinagar · 2N Pahalgam · 2N Katra',
  'Super Deluxe Hotel • AP',
  '₹22,500/-',
  'Per Head · Incl. Sleeper Class Train · Min 02 PAX (AC Train/Room & GST extra)',
  'Jammu • Srinagar • Gulmarg • Sonamarg • Pahalgam • Katra • Jammu — Spring Special: Where Sacred Blessings Meet a Symphony of Spring Blooms (Tulip Garden, Mar–Apr).',
  'https://images.unsplash.com/photo-1566837497312-7be7830ae9b1?auto=format&fit=crop&w=1600&q=85',
  $j$[
    {"caption":"Indira Gandhi Memorial Tulip Garden, Srinagar — Blooming beneath the Zabarwan Range","image":"https://images.unsplash.com/photo-1566837497312-7be7830ae9b1?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Golden Sunset Reflections on Dal Lake — Signature Floating Shikara Ride","image":"https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Serene Vistas of Dal Lake & Snow-Dusted Zabarwan Mountains","image":"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=85"}
  ]$j$::jsonb,
  $j$[
    "Tulip Garden (Mar–Apr)",
    "Super Deluxe Hotel • AP",
    "Train (Sleeper Incl.)",
    "Mata Vaishnodevi Darshan"
  ]$j$::jsonb,
  $j$[
    {"day":"Day 01","plan":"Arrival at Jammu + Drive to Srinagar + Chashme Shahi & Pari Mahal","stay":"Srinagar"},
    {"day":"Day 02","plan":"Tulip Festival (Indira Gandhi Memorial Tulip Garden) + Mughal Gardens + Golden Sunset Shikara","stay":"Srinagar"},
    {"day":"Day 03","plan":"Drang Eco Village + Alpine Wonders of Gulmarg + Local Shopping","stay":"Srinagar"},
    {"day":"Day 04","plan":"Sonamarg — The Golden Meadow Excursion + Return to Srinagar","stay":"Srinagar"},
    {"day":"Day 05","plan":"Srinagar to Pahalgam via Kesar Saffron Fields, Apple Valley & Lidder River","stay":"Pahalgam"},
    {"day":"Day 06","plan":"Aru Valley + Chandanwari & Betaab Valley Excursion","stay":"Pahalgam"},
    {"day":"Day 07","plan":"Pahalgam to Katra — From Valley Whispers to Sacred Foothills","stay":"Katra"},
    {"day":"Day 08","plan":"Sacred Pilgrimage to Mata Vaishnodevi (Mata Ki Darbar)","stay":"Katra"},
    {"day":"Day 09","plan":"Katra to Jammu + Local Market + Return Train Journey","stay":"Return Journey"}
  ]$j$::jsonb,
  $j$[
    "Accommodation — Super Deluxe Hotel / Resort.",
    "Food Plan — AP (Veg or Non-Veg).",
    "Car Type — Xylo, Innova, Traveller as per occupancy.",
    "Car parking, toll tax.",
    "Pick up from & drop at Jammu.",
    "Welcome Kit.",
    "Primary health facility.",
    "Cab for Pahalgam sightseeing included.",
    "A Floating Shikara ride with melodious songs of the golden era in Dal Lake.",
    "Sleeper Class (Up/Down) Train Ticket included."
  ]$j$::jsonb,
  $j$[
    "Gondola ride in Gulmarg, pony ride & any type of personal activities.",
    "Sonamarg local union cab for Zero Point, horse/pony riding for Thajiwas Glacier & other Sonamarg activities/sightseeing (at own cost).",
    "River rafting at Rafting Point (en route to Pahalgam) or Sind River (at own cost).",
    "Meal or any kind of food item during train journey.",
    "Mineral water, cold drinks, ice cream and any type of beverage."
  ]$j$::jsonb,
  $j$[
    {
      "day": "DAY 01",
      "title": "Arrival at Jammu & Drive to Srinagar",
      "description": "Arrive at Jammu and proceed directly toward Srinagar by road. Enjoy the shifting mountain scenery along the highway (subject to weather and traffic conditions), check in to your hotel in Srinagar, unwind with dinner, and rest for the night. Upon arriving in Srinagar, we aim to visit the timeless Chashme Shahi and the terraced heights of Pari Mahal. Pause here for a moment and take it all in: Shankaracharya Temple stands watch on one side, Hazratbal Mosque shimmers on the other, soft clouds drift like canoes across the mountains behind Pari Mahal, and the whole of Srinagar lies reflected gracefully upon the canvas of Dal Lake.",
      "stay": "Srinagar",
      "meals": "AP (Dinner)"
    },
    {
      "day": "DAY 02",
      "title": "The Tulip Festival Experience, Mughal Gardens & Golden Sunset Shikara",
      "description": "This morning writes the most colourful chapter of your journey. After breakfast, step into the crown jewel of Kashmir’s spring—the iconic Indira Gandhi Memorial Tulip Garden (March–April)—where endless waves of crimson, gold, and violet tulips sway beneath the watchful Zabarwan hills. From there, your day meanders through history and beauty across Shankaracharya Temple, Nishat Bagh, the Botanical Garden, and Shalimar Bagh. As twilight softens the sky, drift across Dal Lake on our signature “Floating Shikara Ride,” accompanied by nostalgic melodies of the golden era. Watch the sunset melt slowly behind the Zabarwan, Pir Panjal, and Mahadev ranges—a timeless frame you will carry forever. For couples seeking pure romance, an intimate Candlelight Dinner on the Shikara can also be arranged on request.\n\n# Optional Experience: A special Shikara tour covering Kabutarkhana, Chaar Chinar, Floating Garden, Mughal Lake, Lotus Lake, and Fobara can be arranged at a nominal cost.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 03",
      "title": "Drang Eco Village & Alpine Wonders of Gulmarg",
      "description": "Begin the morning quietly at Drang Eco Village, where rushing glacial streams turn a quaint local hydroelectric project into a living harmony of nature and craft. After breakfast, climb higher toward the enchanting alpine meadows of Gulmarg, where crisp pine-scented air and sweeping snow-kissed vistas slow time down. Wander freely through this mountain wonderland before beginning your descent back toward Srinagar, with time to pause for local shopping along the way. Back at your hotel, a warm, scheduled evening meal awaits.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 04",
      "title": "Sonamarg — The Golden Meadow",
      "description": "Today unfolds like an adventure tale as you leave Srinagar for Sonamarg—lovingly called the ‘Golden Meadow’—cradled between dense emerald forests and dramatic snowy peaks. Spend your day soaking in the breathtaking mountain vistas around the meadow. If you wish to explore further—such as Thajiwas Glacier (via horse/pony ride), Zero Point (via local union cab), or spots like Gadibal Fish Point, Baltal Base Camp, Vishansar & Kishansar Lakes, and Nilgrat—or indulge in trekking, river rafting, and fishing in the Sind River, these can be arranged locally at your own cost (excluded from package). By evening, return to Srinagar for a warm dinner and a comfortable night’s rest, packing your bags for tomorrow’s valley escape.",
      "stay": "Srinagar",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 05",
      "title": "Srinagar to Pahalgam — Valley of Shepherds",
      "description": "After an early breakfast, check out from your hotel and follow the scenic road south toward the idyllic town of Pahalgam. Along the way, watch the valley open up in unforgettable shades of beauty—pause at the fragrant Kesar (Saffron) Fields, stroll past the lush orchards of Apple Valley, take in the sweeping serenity from the Lidder River Bed View Point, and pass by the lively Rafting Point (river rafting available at own cost if desired). All the while, the Lidder River greets you with its soothing, melancholic song as you wind past pine-fringed slopes and timeless rural charm. Arrive in Pahalgam and spend the afternoon unhurried—wandering its quiet lanes and letting the unspoiled serenity of the surrounding valley wash over you.",
      "stay": "Pahalgam",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 06",
      "title": "Aru Valley, Chandanwari & Betaab Valley",
      "description": "After breakfast, venture deeper into the mountains toward Aru Valley—the last village and a cherished haven for trekkers. Ringed by towering snow-capped peaks and dense forests, this tranquil corner of earth is where the Lidder River dances restlessly down the slopes. Should your heart wish for more, you may also visit the cinematic beauty of Chandanwari or Betaab Valley. Return to Pahalgam by evening for one last cozy night beneath the starlit Himalayan sky.",
      "stay": "Pahalgam",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 07",
      "title": "Pahalgam to Katra — From Valley Whispers to Sacred Foothills",
      "description": "After one last unhurried morning beside the Lidder River, bid farewell to Pahalgam’s pine-clad slopes and set out on a long, soulful journey south toward Katra. Along the way, the landscape shifts gradually—river valleys give way to winding mountain passes, highway chai stops, and the quiet anticipation of devotion. By the time you reach the foothills of the Trikuta hills, the air feels different—charged with faith and stillness. Check in to your hotel, rest your legs from the road, take a slow evening stroll through Katra’s lively bazaar if you wish, and settle in for a comforting dinner and a restful night before tomorrow’s sacred ascent.",
      "stay": "Katra",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 08",
      "title": "Sacred Pilgrimage to Mata Vaishnodevi",
      "description": "The morning arrives crisp and filled with devotion. Wake up very early in the morning, freshen up with a bath, and step out into Katra’s quiet rhythm to begin the sacred ascent to “Mata Ki Darbar.” With every step, chanting echoes through the hills as you make your way to offer heartfelt prayers and seek the divine blessings of Mata Vaishnodevi. By evening, you return to the warmth of your hotel, carrying a quiet peace within. Enjoy an early dinner, pack your bags with anticipation for tomorrow’s return journey, and drift off to sleep.",
      "stay": "Katra",
      "meals": "AP (All Meals)"
    },
    {
      "day": "DAY 09",
      "title": "Katra to Jammu — A Heartfelt Farewell",
      "description": "Savour one final, unhurried breakfast in the crisp mountain air before bidding goodbye to the sacred foothills of Katra and rolling back toward Jammu. Along the way, the bells and chants of the hills slowly give way to the familiar hum of the highway—yet the warmth of your prayers and the colours of Kashmir stay right beside you. On arrival in Jammu, take a leisurely stroll through the local market if time permits to gather keepsakes and little pieces of the valley for loved ones. As you board your return train toward the rhythm of everyday life, you carry far more than photographs—you leave with a quiet oath to return to these valleys again.",
      "stay": "Return Journey",
      "meals": "Breakfast"
    }
  ]$j$::jsonb,
  $txt$CHILD POLICY
• Up to 02 Years: 10% of Package Cost
• Between 03 to 05 Years: 40% of Package Cost
• Above 06 Years: Treated as an Adult

IMPORTANT NOTE
This is a tentative tour programme. Tour programme will be changed due to weather conditions and any other circumstances. AC Train, AC Room, and GST (if bill required) will be charged extra. Suitable for at least 02 PAX.$txt$,
  $txt$PAYMENT TERMS & CONDITIONS
• Booking Amount: 50% as an advance of total package value.
• Final Payment: Full payments must be paid before 15 days from date of journey.
• All payment should be cleared before the commencement of the services.

CANCELLATION RULES
• Before 45 Days from DOJ: 15%
• Before 30 Days from DOJ: 30%
• Before 15 Days from DOJ: 40%
• Before 07 Days from DOJ: 55%
• Within 01 to 07 Days DOJ: No Cancellation

FOR FURTHER CLARIFICATION
Biswajit Dutta
Contact: 0 8584071770 / 0 8902766034 | info@vasudhaivatourism.com

HEAD OFFICE (KOLKATA) — Vasudhaiva Tourism Pvt. Ltd.
Kundu Bagan, Mandir Para, P.O. Birati, P.S. Nimta, Kolkata - 700051, West Bengal, India

BRANCH OFFICE (KASHMIR) — Vasudhaiva Tourism Pvt. Ltd.
Check Sari, Warpora, Pattan, Baramullah, Pin Code - 193121, Jammu & Kashmir, India

“Beauty lies in the eye of the beholder…” — Thank you for your time.$txt$,
  FALSE,
  TRUE,
  (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM destinations)
)
ON CONFLICT (slug) DO NOTHING;
