/*
# Create file_categories table

1. New Tables
- `file_categories`
  - id (uuid, pk)
  - user_id (uuid, not null, defaults to auth.uid(), references auth.users ON DELETE CASCADE)
  - name (text, not null)
  - color (text, default 'emerald')
  - created_at (timestamptz, default now())

2. Security
- Enable RLS on `file_categories`.
- Grant CRUD to `authenticated` only (this app requires sign-in).
- Owner-scoped policies: each authenticated user can only access rows where
  user_id = auth.uid().
- user_id defaults to auth.uid() so inserts that omit it succeed.

3. Indexes
- Index on user_id for fast per-user queries.
*/

CREATE TABLE IF NOT EXISTS file_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'emerald',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE file_categories ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON file_categories TO authenticated;

DROP POLICY IF EXISTS "select_own_file_categories" ON file_categories;
CREATE POLICY "select_own_file_categories" ON file_categories FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_file_categories" ON file_categories;
CREATE POLICY "insert_own_file_categories" ON file_categories FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_file_categories" ON file_categories;
CREATE POLICY "update_own_file_categories" ON file_categories FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_file_categories" ON file_categories;
CREATE POLICY "delete_own_file_categories" ON file_categories FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_file_categories_user ON file_categories(user_id);