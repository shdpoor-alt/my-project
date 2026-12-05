/*
# Create birthdays table for birthday calendar & reminders

1. New Tables
- `birthdays`
  - id (uuid, pk)
  - user_id (uuid, not null, defaults to auth.uid(), references auth.users ON DELETE CASCADE)
  - name (text, not null) — the person's name
  - birth_date (date, not null) — the birth date (year optional in UI, stored as full date)
  - relationship (text, nullable) — e.g. friend, family, colleague
  - notes (text, nullable) — optional notes about the person
  - remind_days_before (int, default 3) — how many days before the birthday to show a reminder
  - created_at (timestamptz, default now())

2. Security
- Enable RLS on `birthdays`.
- Grant CRUD to `authenticated` only (this app requires sign-in).
- Owner-scoped policies: each authenticated user can only access rows where
  user_id = auth.uid().
- user_id defaults to auth.uid() so inserts that omit it succeed.

3. Indexes
- Index on user_id for fast per-user queries.
*/

CREATE TABLE IF NOT EXISTS birthdays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  birth_date date NOT NULL,
  relationship text,
  notes text,
  remind_days_before int NOT NULL DEFAULT 3,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE birthdays ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON birthdays TO authenticated;

DROP POLICY IF EXISTS "select_own_birthdays" ON birthdays;
CREATE POLICY "select_own_birthdays" ON birthdays FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_birthdays" ON birthdays;
CREATE POLICY "insert_own_birthdays" ON birthdays FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_birthdays" ON birthdays;
CREATE POLICY "update_own_birthdays" ON birthdays FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_birthdays" ON birthdays;
CREATE POLICY "delete_own_birthdays" ON birthdays FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_birthdays_user ON birthdays(user_id);
