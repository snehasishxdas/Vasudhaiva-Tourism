-- Idempotent migration: update Andaman Islands destination with full CODE 145 brochure details.

ALTER TABLE destinations ADD COLUMN IF NOT EXISTS notes_policy TEXT NOT NULL DEFAULT '';
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS payment_terms TEXT NOT NULL DEFAULT '';

UPDATE destinations
SET
  code = 'CODE: 145',
  name = 'Come & Explore Andaman — The Forbidden Kingdom',
  region = 'Islands',
  duration = '06 Nights / 07 Days',
  nights_summary = '4N Port Blair · 1N Havelock Island · 1N Neil Island',
  trip_type = 'AC Deluxe • MAP',
  price_display = '₹22,500/-',
  price_note = 'Per Pax · Excluding Air Ticket',
  short_description = 'Port Blair · Ross Island · North Bay · Havelock Island · Neil Island · Baratang Island — private cruise & dedicated AC cab across the hidden paradise of the Andaman Sea.',
  hero_image = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85',
  gallery_images = $j$[
    {"caption":"Day 01 · Corbyn’s Cove Beach & Andaman Coast","image":"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Day 03 · Havelock Island & Radhanagar Golden Sunset","image":"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"},
    {"caption":"Day 06 · Baratang Mangrove Creek & Emerald Waterways","image":"https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"}
  ]$j$::jsonb,
  highlights = $j$[
    "AC Deluxe • MAP",
    "AC Cab & Private Cruise",
    "Forest & Jarawa Permits",
    "Cellular Jail Light & Sound"
  ]$j$::jsonb,
  glance_rows = $j$[
    {"day":"Day 1","plan":"Port Blair Arrival + Corbyn’s Cove Beach + Cellular Jail (Light & Sound) + Marina Park","stay":"Port Blair"},
    {"day":"Day 2","plan":"Port Blair + Ross Island + North Bay (Coral Island) + Port Blair","stay":"Port Blair"},
    {"day":"Day 3","plan":"Port Blair + Havelock Island (Cruise) + Kalapathar Beach + Radhanagar Sunset","stay":"Havelock Island"},
    {"day":"Day 4","plan":"Havelock + Neil Island (Cruise) + Bharatpur Beach + Natural Bridge + Laxmanpur Beach (Coral Safari & Sunset)","stay":"Neil Island"},
    {"day":"Day 5","plan":"Neil Island + Port Blair (Cruise) + Chidiya Tapu & Munda Pahad Beach Sunset","stay":"Port Blair"},
    {"day":"Day 6","plan":"Port Blair + Jarawa Reserve + Baratang (Limestone Caves, Mangrove Creek, Mud Volcano) + Jogger’s Park","stay":"Port Blair"},
    {"day":"Day 7","plan":"Port Blair + Chatham Saw Mill + Port Blair Airport Departure (to Kolkata)","stay":"Departure"}
  ]$j$::jsonb,
  inclusions = $j$[
    "Accommodation — AC Deluxe Room (06 nights).",
    "Food Plan — MAP (Breakfast & Dinner).",
    "Transportation — Dedicated AC Cab.",
    "Parking charges included.",
    "Forest Permit included.",
    "Jarawa Permit included.",
    "Airport Pick Up & Drop included.",
    "Private Cruise included (Port Blair – Havelock – Neil – Port Blair).",
    "Light and Sound Show ticket for Cellular Jail."
  ]$j$::jsonb,
  exclusions = $j$[
    "Any other island visit like Jolly Boy Island, Barren Island, Elephant Beach, and others.",
    "Limestone Cave & Mangrove Safari charges.",
    "Any kind of water activity (jet ski, snorkelling, glass-bottom boat, coral safari, etc.).",
    "Air ticket to and from Port Blair, Andaman.",
    "Unspecified meals (lunch and dinner).",
    "Camera fees and fun rides in the Water Sports Complex.",
    "Personal expenses such as telephone, fax, internet, and laundry.",
    "Any extra excursions or sightseeing apart from the confirmed itinerary.",
    "Guide charges at historical places such as Cellular Jail."
  ]$j$::jsonb,
  itinerary = $j$[
    {
      "day": "DAY 01",
      "title": "Into the Forbidden Kingdom",
      "description": "Leaving behind the monotonous rhythm of city life, your journey opens toward Andaman — “The Forbidden Kingdom”. Upon arrival at Port Blair, you are welcomed and transferred to your hotel to pause and unwind. As the afternoon softens, step out to feel the sea breeze along Corbyn’s Cove Beach before walking into the solemn corridors of Cellular Jail, where the heroic saga of India’s freedom struggle still echoes through stone and silence. At dusk, witness the moving Light and Sound Show at Cellular Jail, followed by a peaceful evening visit to Marina Park (Rajiv Gandhi Park) before returning to your hotel for the night.",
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
      "description": "An early adventure calls today: rise in the pre-dawn hours (around 3:00 AM – 3:30 AM) and depart the hotel early morning (approximately 4:00 AM – 4:30 AM) toward Baratang Island, travelling along the emerald corridor of the Jarawa Reserve Forest. Reach the convoy entry gate in the early morning (approximately 6:00 AM – 6:30 AM), where travellers cross the restricted tribal reserve together under police security—an unforgettable drive of roughly an hour through untouched wilderness leading to Baratang Island. From the jetty, glide by shared speedboat through winding emerald waterways to discover the ancient Limestone Caves and Mangrove Creek. Return to Baratang Jetty around midday for lunch before visiting the rare geological wonder of the Mud Volcano. Later, join the afternoon return convoy (approximately 2:30 PM – 3:30 PM) back to Port Blair. In the evening, take a leisurely walk to Jogger’s Park to enjoy a breathtaking view of the airport runway and flights taking off and landing against the evening sky before returning to your hotel to relax.",
      "stay": "Port Blair",
      "meals": "MAP (Breakfast & Dinner)"
    },
    {
      "day": "DAY 07",
      "title": "Historic Chatham & Carrying the Islands Home",
      "description": "Enjoy a relaxed island breakfast before checking out of your hotel. Before heading to the airport, visit the historic Chatham Saw Mill—one of Asia’s oldest and largest saw mills, standing as a fascinating living reminder of the islands’ heritage. Afterward, proceed to Port Blair Airport for your flight back toward Kolkata, carrying a heart full of salt breeze, golden sunsets, and remarkable memories to inspire a fresh beginning in everyday life.",
      "stay": "Departure",
      "meals": "Breakfast"
    }
  ]$j$::jsonb,
  notes_policy = $txt$1. Child age up to 03 years: 00% of package cost and scheduled cruise fare.
2. Child age above 03 years to 05 years: 20% of package cost and scheduled cruise fare.
3. Child above 05 years: treated as an adult.
4. This is a tentative tour programme. Tour programme may change due to weather conditions and any other circumstances.$txt$,
  payment_terms = $txt$Booking amount: 50% as an advance of total package value.
Remaining payment: to be completed within 03 hours of check-in at Port Blair accommodation.
All payments should be cleared before the commencement of services.

Contacts: Biswajit Dutta / Aditi Ghosh — +91 8584071770 / +91 8902766034 · info@vasudhaivatourism.com
Kolkata Office: Kundu Bagan, Mandir Para, P.O. Birati, P.S. Nimta, Kolkata - 700051, West Bengal, India.
Port Blair Office: Naya Gaon, Fisheries Colony, Port Blair, Pincode - 744101, Andaman & Nicobar Islands, India.$txt$,
  is_featured_home = TRUE,
  is_visible = TRUE,
  updated_at = NOW()
WHERE slug = 'andaman-islands';
