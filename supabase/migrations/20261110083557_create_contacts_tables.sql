/*
# Create contacts and contact_categories tables

1. New Tables
- `contact_categories`
  - id (uuid, pk), user_id (uuid, defaults to auth.uid(), FK to auth.users ON DELETE CASCADE)
  - name (text), color (text, default 'emerald'), created_at
- `contacts`
  - id (uuid, pk), user_id (uuid, defaults to auth.uid(), FK to auth.users ON DELETE CASCADE)
  - first_name (text, not null), last_name (text)
  - phone (text), mobile (text), email (text)
  - company (text), job_title (text)
  - address (text), notes (text)
  - category_id (uuid, nullable FK to contact_categories ON DELETE SET NULL)
  - created_at (timestamptz)

2. Security
- RLS enabled on both tables.
- CRUD granted to authenticated only.
- Owner-scoped policies: auth.uid() = user_id, 4 per table.
- user_id defaults to auth.uid() so inserts omitting it succeed.

3. Indexes
- idx_contact_categories_user, idx_contacts_user
*/

CREATE TABLE IF NOT EXISTS contact_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'emerald',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE contact_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON contact_categories TO authenticated;

DROP POLICY IF EXISTS "select_own_contact_categories" ON contact_categories;
CREATE POLICY "select_own_contact_categories" ON contact_categories FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_contact_categories" ON contact_categories;
CREATE POLICY "insert_own_contact_categories" ON contact_categories FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_contact_categories" ON contact_categories;
CREATE POLICY "update_own_contact_categories" ON contact_categories FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_contact_categories" ON contact_categories;
CREATE POLICY "delete_own_contact_categories" ON contact_categories FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text DEFAULT '',
  phone text DEFAULT '',
  mobile text DEFAULT '',
  email text DEFAULT '',
  company text DEFAULT '',
  job_title text DEFAULT '',
  address text DEFAULT '',
  notes text DEFAULT '',
  category_id uuid REFERENCES contact_categories(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON contacts TO authenticated;

DROP POLICY IF EXISTS "select_own_contacts" ON contacts;
CREATE POLICY "select_own_contacts" ON contacts FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_contacts" ON contacts;
CREATE POLICY "insert_own_contacts" ON contacts FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_contacts" ON contacts;
CREATE POLICY "update_own_contacts" ON contacts FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_contacts" ON contacts;
CREATE POLICY "delete_own_contacts" ON contacts FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_contact_categories_user ON contact_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);