-- Persistent object storage. The app issues signed uploads through its service-role
-- server; no anonymous/authenticated insert or delete policies are granted.
-- Existing buckets are never changed or removed by this migration.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('manar-media', 'manar-media', true, 52428800),
       ('manar-private', 'manar-private', false, 52428800)
ON CONFLICT (id) DO NOTHING;
