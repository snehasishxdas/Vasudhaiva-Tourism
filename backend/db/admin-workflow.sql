WITH ordered_items AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order ASC, id ASC) AS position
  FROM navbar_items
)
UPDATE navbar_items AS item
SET sort_order = ordered_items.position
FROM ordered_items
WHERE item.id = ordered_items.id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_navbar_items_sort_order_unique
  ON navbar_items(sort_order);

UPDATE site_settings
SET setting_value = ''
WHERE setting_key = 'social_instagram_url'
  AND setting_value !~* '^https://(www\.)?instagram\.com/[^[:space:]]+$';

UPDATE site_settings
SET setting_value = ''
WHERE setting_key = 'social_facebook_url'
  AND setting_value !~* '^https://(www\.)?(facebook\.com|m\.facebook\.com|fb\.com)/[^[:space:]]+$';

UPDATE site_settings
SET setting_value = ''
WHERE setting_key = 'social_whatsapp_url'
  AND setting_value !~* '^https://(wa\.me|www\.whatsapp\.com|api\.whatsapp\.com)/[^[:space:]]+([?][^[:space:]]*)?$';

UPDATE site_settings AS social_email
SET setting_value = COALESCE(
  (
    SELECT 'mailto:' || contact.setting_value
    FROM site_settings AS contact
    WHERE contact.setting_key = 'contact_email'
      AND contact.setting_value ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  ''
)
WHERE social_email.setting_key = 'social_email_url'
  AND social_email.setting_value !~* '^mailto:[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$';

UPDATE site_settings AS social_phone
SET setting_value = COALESCE(
  (
    SELECT 'tel:' || regexp_replace(contact.setting_value, '[^0-9+]', '', 'g')
    FROM site_settings AS contact
    WHERE contact.setting_key = 'contact_phone'
      AND contact.setting_value ~ '[0-9]{5,}'
  ),
  ''
)
WHERE social_phone.setting_key = 'social_phone_url'
  AND social_phone.setting_value !~* '^tel:\+?[0-9(). -]+$';
