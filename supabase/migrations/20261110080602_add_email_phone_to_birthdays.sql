-- Add email and phone columns to birthdays for sending greetings
ALTER TABLE birthdays ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE birthdays ADD COLUMN IF NOT EXISTS phone text;