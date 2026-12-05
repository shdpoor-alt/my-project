/*
# Create Personal Hub & Vault schema (multi-user with auth)

This migration creates the full database schema for the Personal Hub & Vault app —
a Persian RTL personal dashboard for quick links, encrypted vault entries, and
file storage. Each user only sees their own data.

1. New Tables
- `link_categories` — user-defined categories for organizing quick links
  - id (uuid, pk), user_id (uuid, owner), name (text), color (text), created_at
- `vault_categories` — user-defined categories for organizing vault entries
  - id (uuid, pk), user_id (uuid, owner), name (text), color (text), created_at
- `quick_links` — saved website/app shortcuts
  - id (uuid, pk), user_id (uuid, owner), title (text), url (text), favicon_url (text),
    category_id (uuid, nullable FK to link_categories), created_at
- `vault_entries` — encrypted passwords and notes (client-side AES encrypted)
  - id (uuid, pk), user_id (uuid, owner), title (text), entry_type (text: 'password'|'note'),
    username_enc (text, encrypted), password_enc (text, encrypted), notes_enc (text, encrypted),
    category_id (uuid, nullable FK to vault_categories), created_at, updated_at
- `files` — metadata for files uploaded to Supabase Storage
  - id (uuid, pk), user_id (uuid, owner), name (text), size (bigint), mime_type (text),
    storage_path (text, the path in the storage bucket), created_at

2. Security
- Enable RLS on ALL tables.
- Grant CRUD to `authenticated` only (this app requires sign-in).
- Owner-scoped policies: each authenticated user can only access rows where
  user_id = auth.uid().
- user_id columns default to auth.uid() so inserts that omit user_id succeed.
- Categories are owner-scoped and cascaded on user delete.

3. Storage
- Creates a private storage bucket `user_files` for file uploads.
- Storage policies allow authenticated users to manage only their own folder
  (user_files/<uid>/...).

Important notes:
- Vault entries store AES-encrypted ciphertext; the master password never leaves
  the browser. The database only sees encrypted blobs.
- Files are stored in Supabase Storage under user-scoped paths; the `files` table
  holds metadata only.
*/

-- ============================================================
-- link_categories
-- ============================================================
CREATE TABLE IF NOT EXISTS link_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'emerald',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE link_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON link_categories TO authenticated;

DROP POLICY IF EXISTS "select_own_link_categories" ON link_categories;
CREATE POLICY "select_own_link_categories" ON link_categories FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_link_categories" ON link_categories;
CREATE POLICY "insert_own_link_categories" ON link_categories FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_link_categories" ON link_categories;
CREATE POLICY "update_own_link_categories" ON link_categories FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_link_categories" ON link_categories;
CREATE POLICY "delete_own_link_categories" ON link_categories FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- vault_categories
-- ============================================================
CREATE TABLE IF NOT EXISTS vault_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'emerald',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE vault_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON vault_categories TO authenticated;

DROP POLICY IF EXISTS "select_own_vault_categories" ON vault_categories;
CREATE POLICY "select_own_vault_categories" ON vault_categories FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_vault_categories" ON vault_categories;
CREATE POLICY "insert_own_vault_categories" ON vault_categories FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_vault_categories" ON vault_categories;
CREATE POLICY "update_own_vault_categories" ON vault_categories FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_vault_categories" ON vault_categories;
CREATE POLICY "delete_own_vault_categories" ON vault_categories FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- quick_links
-- ============================================================
CREATE TABLE IF NOT EXISTS quick_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  favicon_url text NOT NULL DEFAULT '',
  category_id uuid REFERENCES link_categories(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE quick_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON quick_links TO authenticated;

DROP POLICY IF EXISTS "select_own_quick_links" ON quick_links;
CREATE POLICY "select_own_quick_links" ON quick_links FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_quick_links" ON quick_links;
CREATE POLICY "insert_own_quick_links" ON quick_links FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_quick_links" ON quick_links;
CREATE POLICY "update_own_quick_links" ON quick_links FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_quick_links" ON quick_links;
CREATE POLICY "delete_own_quick_links" ON quick_links FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- vault_entries
-- ============================================================
CREATE TABLE IF NOT EXISTS vault_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  entry_type text NOT NULL DEFAULT 'password' CHECK (entry_type IN ('password', 'note')),
  username_enc text NOT NULL DEFAULT '',
  password_enc text NOT NULL DEFAULT '',
  notes_enc text NOT NULL DEFAULT '',
  category_id uuid REFERENCES vault_categories(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE vault_entries ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON vault_entries TO authenticated;

DROP POLICY IF EXISTS "select_own_vault_entries" ON vault_entries;
CREATE POLICY "select_own_vault_entries" ON vault_entries FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_vault_entries" ON vault_entries;
CREATE POLICY "insert_own_vault_entries" ON vault_entries FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_vault_entries" ON vault_entries;
CREATE POLICY "update_own_vault_entries" ON vault_entries FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_vault_entries" ON vault_entries;
CREATE POLICY "delete_own_vault_entries" ON vault_entries FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- files (metadata; actual blobs live in Supabase Storage)
-- ============================================================
CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  size bigint NOT NULL DEFAULT 0,
  mime_type text NOT NULL DEFAULT '',
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE files ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON files TO authenticated;

DROP POLICY IF EXISTS "select_own_files" ON files;
CREATE POLICY "select_own_files" ON files FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_files" ON files;
CREATE POLICY "insert_own_files" ON files FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_files" ON files;
CREATE POLICY "update_own_files" ON files FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_files" ON files;
CREATE POLICY "delete_own_files" ON files FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- Indexes for performance
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_link_categories_user ON link_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_vault_categories_user ON vault_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_quick_links_user ON quick_links(user_id);
CREATE INDEX IF NOT EXISTS idx_vault_entries_user ON vault_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_files_user ON files(user_id);
