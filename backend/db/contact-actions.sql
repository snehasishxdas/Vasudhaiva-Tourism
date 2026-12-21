INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('contact_email', 'info@vasudhaivatourism.com'),
  ('contact_phone', '+91 8584071770'),
  ('social_whatsapp_url', 'https://wa.me/919432110710?text=Hello%2C%20I%27d%20like%20to%20talk%20to%20a%20guide.')
ON CONFLICT (setting_key) DO NOTHING;

UPDATE site_settings
SET setting_value = '+91 8584071770', updated_at = NOW()
WHERE setting_key = 'contact_phone'
  AND setting_value IN ('', '08902766034');

UPDATE site_settings
SET setting_value = 'info@vasudhaivatourism.com', updated_at = NOW()
WHERE setting_key = 'contact_email'
  AND setting_value IN ('', 'me.aditighosh22@gmail.com');

UPDATE site_settings
SET setting_value = 'https://wa.me/919432110710?text=Hello%2C%20I%27d%20like%20to%20talk%20to%20a%20guide.',
    updated_at = NOW()
WHERE setting_key = 'social_whatsapp_url'
  AND setting_value = '';
