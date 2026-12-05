// Shared types for the app (aligned with Supabase schema)

export interface QuickLink {
  id: string;
  title: string;
  url: string;
  favicon_url: string;
  category_id: string | null;
  created_at: string;
}

export interface VaultEntry {
  id: string;
  title: string;
  entry_type: 'password' | 'note';
  username_enc: string;
  password_enc: string;
  notes_enc: string;
  category_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  created_at?: string;
}

export interface FileMeta {
  id: string;
  name: string;
  size: number;
  mime_type: string;
  storage_path: string;
  created_at: string;
}

export interface Birthday {
  id: string;
  name: string;
  birth_date: string; // ISO date string YYYY-MM-DD
  relationship: string | null;
  notes: string | null;
  remind_days_before: number;
  email: string | null;
  phone: string | null;
  created_at: string;
}

export interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  mobile: string;
  email: string;
  company: string;
  job_title: string;
  address: string;
  notes: string;
  category_id: string | null;
  created_at: string;
}

export interface Address {
  id: string;
  title: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  link: string;
  notes: string;
  category_id: string | null;
  created_at: string;
}

export type ViewKey = 'links' | 'vault' | 'files' | 'birthdays' | 'contacts' | 'addresses';
