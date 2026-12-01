-- =============================================================================
-- v35: Add missing US states, Canadian provinces and territories, and US territories
-- =============================================================================
-- The location seed only created regions that had a city over 50,000 people, so
-- some places never appeared in the submit form's region list. A club in Vermont
-- reported it could not pick its state. Missing as of Dec 1 2026:
--   US: Vermont
--   CA: Prince Edward Island, Yukon, Northwest Territories, Nunavut
--   Countries: Guam, American Samoa, Northern Mariana Islands
--     (GeoNames lists US territories as countries; Puerto Rico and the
--     U.S. Virgin Islands are already there.)
-- Codes follow GeoNames admin1CodesASCII, the same source as the existing rows.
-- Re-running is safe: every insert skips rows that already exist.
--
-- scripts/seed-locations.mjs now seeds every GeoNames country and region, so
-- re-running it fills the remaining gaps in other countries too.
-- =============================================================================

INSERT INTO public.countries (code, name) VALUES
  ('GU', 'Guam'),
  ('AS', 'American Samoa'),
  ('MP', 'Northern Mariana Islands')
ON CONFLICT DO NOTHING;

INSERT INTO public.regions (country_id, code, name)
SELECT c.id, v.code, v.name
FROM (VALUES
  ('US', 'VT', 'Vermont'),
  ('CA', '09', 'Prince Edward Island'),
  ('CA', '12', 'Yukon'),
  ('CA', '13', 'Northwest Territories'),
  ('CA', '14', 'Nunavut')
) AS v(country_code, code, name)
JOIN public.countries c ON c.code = v.country_code
ON CONFLICT DO NOTHING;
