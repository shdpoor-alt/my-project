/*
# Create addresses and address_categories tables

1. New Tables
- `address_categories`
  - id (uuid, pk), user_id (uuid, defaults to auth.uid(), FK to auth.users ON DELETE CASCADE)
  - name (text), color (text, default 'emerald'), created_at
- `addresses`
  - id (uuid, pk), user_id (uuid, defaults to auth.uid(), FK to auth.users ON DELETE CASCADE)
  - title (text, not null) — name/label for the address (e.g. "خانه", "دفتر")
  - address (text) — full street address text
  - city (text) — city name
  - lat (numeric, nullable) — latitude
  - lng (numeric, nullable) — longitude
  - phone (text) — associated phone number
  - notes (text)
  - category_id (uuid, nullable FK to address_categories ON DELETE SET NULL)
  - created_at (timestamptz)

2. Security
- RLS enabled on both tables, CRUD to authenticated only.
- Owner-scoped policies: auth.uid() = user_id, 4 per table.
- user_id defaults to auth.uid().

3. Indexes
- idx_address_categories_user, idx_addresses_user
*/

CREATE TABLE IF NOT EXISTS address_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'emerald',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE address_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON address_categories TO authenticated;

DROP POLICY IF EXISTS "select_own_address_categories" ON address_categories;
CREATE POLICY "select_own_address_categories" ON address_categories FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_address_categories" ON address_categories;
CREATE POLICY "insert_own_address_categories" ON address_categories FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_address_categories" ON address_categories;
CREATE POLICY "update_own_address_categories" ON address_categories FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_address_categories" ON address_categories;
CREATE POLICY "delete_own_address_categories" ON address_categories FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  address text DEFAULT '',
  city text DEFAULT '',
  lat double precision,
  lng double precision,
  phone text DEFAULT '',
  notes text DEFAULT '',
  category_id uuid REFERENCES address_categories(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON addresses TO authenticated;

DROP POLICY IF EXISTS "select_own_addresses" ON addresses;
CREATE POLICY "select_own_addresses" ON addresses FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_addresses" ON addresses;
CREATE POLICY "insert_own_addresses" ON addresses FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_addresses" ON addresses;
CREATE POLICY "update_own_addresses" ON addresses FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_addresses" ON addresses;
CREATE POLICY "delete_own_addresses" ON addresses FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_address_categories_user ON address_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);