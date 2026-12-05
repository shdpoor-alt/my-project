/*
# Storage policies for user_files bucket

1. Security
- Authenticated users can INSERT, SELECT, UPDATE, DELETE objects only within
  their own folder: user_files/<auth.uid()>/...
- The bucket is private (not public).
*/

-- Storage policies: allow each authenticated user to manage their own folder
DROP POLICY IF EXISTS "users_upload_own_files" ON storage.objects;
CREATE POLICY "users_upload_own_files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'user_files' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "users_read_own_files" ON storage.objects;
CREATE POLICY "users_read_own_files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'user_files' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "users_update_own_files" ON storage.objects;
CREATE POLICY "users_update_own_files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'user_files' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'user_files' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "users_delete_own_files" ON storage.objects;
CREATE POLICY "users_delete_own_files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'user_files' AND (storage.foldername(name))[1] = auth.uid()::text);
