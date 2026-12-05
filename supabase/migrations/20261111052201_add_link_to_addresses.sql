-- Add link column to addresses table
ALTER TABLE addresses ADD COLUMN IF NOT EXISTS link text DEFAULT '';