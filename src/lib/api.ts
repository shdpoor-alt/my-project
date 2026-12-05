import { supabase } from '@/lib/supabase';
import type { QuickLink, VaultEntry, Category, FileMeta, Birthday, Contact, Address } from '@/lib/types';
import { faviconFor } from '@/lib/format';

// ============================================================
// Categories (two separate tables: link_categories, vault_categories)
// ============================================================

const CAT_TABLES = {
  links: 'link_categories',
  vault: 'vault_categories',
  files: 'file_categories',
  contacts: 'contact_categories',
  addresses: 'address_categories',
} as const;

export type CategoryScope = keyof typeof CAT_TABLES;

export async function fetchCategories(scope: CategoryScope): Promise<Category[]> {
  const { data, error } = await supabase
    .from(CAT_TABLES[scope])
    .select('id, name, color, created_at')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function createCategory(scope: CategoryScope, name: string, color: string): Promise<Category> {
  const { data, error } = await supabase
    .from(CAT_TABLES[scope])
    .insert({ name, color })
    .select('id, name, color, created_at')
    .single();
  if (error) throw error;
  return data as Category;
}

export async function renameCategory(scope: CategoryScope, id: string, name: string): Promise<void> {
  const { error } = await supabase.from(CAT_TABLES[scope]).update({ name }).eq('id', id);
  if (error) throw error;
}

export async function deleteCategory(scope: CategoryScope, id: string): Promise<void> {
  const { error } = await supabase.from(CAT_TABLES[scope]).delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// Quick Links
// ============================================================

export async function fetchLinks(): Promise<QuickLink[]> {
  const { data, error } = await supabase
    .from('quick_links')
    .select('id, title, url, favicon_url, category_id, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as QuickLink[];
}

export async function createLink(title: string, url: string, categoryId: string | null): Promise<QuickLink> {
  const { data, error } = await supabase
    .from('quick_links')
    .insert({ title, url, favicon_url: faviconFor(url), category_id: categoryId })
    .select('id, title, url, favicon_url, category_id, created_at')
    .single();
  if (error) throw error;
  return data as QuickLink;
}

export async function updateLink(
  id: string,
  title: string,
  url: string,
  categoryId: string | null
): Promise<void> {
  const { error } = await supabase
    .from('quick_links')
    .update({ title, url, favicon_url: faviconFor(url), category_id: categoryId })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteLink(id: string): Promise<void> {
  const { error } = await supabase.from('quick_links').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// Vault Entries
// ============================================================

export async function fetchVaultEntries(): Promise<VaultEntry[]> {
  const { data, error } = await supabase
    .from('vault_entries')
    .select('id, title, entry_type, username_enc, password_enc, notes_enc, category_id, created_at, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as VaultEntry[];
}

export async function createVaultEntry(entry: {
  title: string;
  entry_type: 'password' | 'note';
  username_enc: string;
  password_enc: string;
  notes_enc: string;
  category_id: string | null;
}): Promise<VaultEntry> {
  const { data, error } = await supabase
    .from('vault_entries')
    .insert(entry)
    .select('id, title, entry_type, username_enc, password_enc, notes_enc, category_id, created_at, updated_at')
    .single();
  if (error) throw error;
  return data as VaultEntry;
}

export async function updateVaultEntry(
  id: string,
  entry: {
    title: string;
    entry_type: 'password' | 'note';
    username_enc: string;
    password_enc: string;
    notes_enc: string;
    category_id: string | null;
  }
): Promise<void> {
  const { error } = await supabase.from('vault_entries').update({ ...entry, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function deleteVaultEntry(id: string): Promise<void> {
  const { error } = await supabase.from('vault_entries').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// Files (metadata in DB + blob in Storage)
// ============================================================

const BUCKET = 'user_files';

export async function fetchFiles(): Promise<FileMeta[]> {
  const { data, error } = await supabase
    .from('files')
    .select('id, name, size, mime_type, storage_path, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FileMeta[];
}

export async function uploadFile(file: File): Promise<FileMeta> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('not authenticated');

  const ext = file.name.includes('.') ? file.name.split('.').pop() : '';
  const storagePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext ? '.' + ext : ''}`;

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('files')
    .insert({
      name: file.name,
      size: file.size,
      mime_type: file.type || 'application/octet-stream',
      storage_path: storagePath,
    })
    .select('id, name, size, mime_type, storage_path, created_at')
    .single();
  if (error) {
    // rollback upload
    await supabase.storage.from(BUCKET).remove([storagePath]);
    throw error;
  }
  return data as FileMeta;
}

export async function getFileUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function downloadFile(storagePath: string, fileName: string): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).download(storagePath);
  if (error) throw error;
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function deleteFile(id: string, storagePath: string): Promise<void> {
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([storagePath]);
  if (storageError) throw storageError;
  const { error } = await supabase.from('files').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// Contacts (Phonebook)
// ============================================================

export async function fetchContacts(): Promise<Contact[]> {
  const { data, error } = await supabase
    .from('contacts')
    .select('id, first_name, last_name, phone, mobile, email, company, job_title, address, notes, category_id, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Contact[];
}

export async function createContact(entry: {
  first_name: string;
  last_name?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  company?: string;
  job_title?: string;
  address?: string;
  notes?: string;
  category_id?: string | null;
}): Promise<Contact> {
  const { data, error } = await supabase
    .from('contacts')
    .insert({
      first_name: entry.first_name,
      last_name: entry.last_name ?? '',
      phone: entry.phone ?? '',
      mobile: entry.mobile ?? '',
      email: entry.email ?? '',
      company: entry.company ?? '',
      job_title: entry.job_title ?? '',
      address: entry.address ?? '',
      notes: entry.notes ?? '',
      category_id: entry.category_id ?? null,
    })
    .select('id, first_name, last_name, phone, mobile, email, company, job_title, address, notes, category_id, created_at')
    .single();
  if (error) throw error;
  return data as Contact;
}

export async function updateContact(
  id: string,
  entry: {
    first_name: string;
    last_name?: string;
    phone?: string;
    mobile?: string;
    email?: string;
    company?: string;
    job_title?: string;
    address?: string;
    notes?: string;
    category_id?: string | null;
  }
): Promise<void> {
  const { error } = await supabase
    .from('contacts')
    .update({
      first_name: entry.first_name,
      last_name: entry.last_name ?? '',
      phone: entry.phone ?? '',
      mobile: entry.mobile ?? '',
      email: entry.email ?? '',
      company: entry.company ?? '',
      job_title: entry.job_title ?? '',
      address: entry.address ?? '',
      notes: entry.notes ?? '',
      category_id: entry.category_id ?? null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteContact(id: string): Promise<void> {
  const { error } = await supabase.from('contacts').delete().eq('id', id);
  if (error) throw error;
}

export async function bulkCreateContacts(entries: Array<{
  first_name: string;
  last_name?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  company?: string;
  job_title?: string;
  address?: string;
  notes?: string;
  category_id?: string | null;
}>): Promise<Contact[]> {
  const rows = entries.map((e) => ({
    first_name: e.first_name,
    last_name: e.last_name ?? '',
    phone: e.phone ?? '',
    mobile: e.mobile ?? '',
    email: e.email ?? '',
    company: e.company ?? '',
    job_title: e.job_title ?? '',
    address: e.address ?? '',
    notes: e.notes ?? '',
    category_id: e.category_id ?? null,
  }));
  const { data, error } = await supabase
    .from('contacts')
    .insert(rows)
    .select('id, first_name, last_name, phone, mobile, email, company, job_title, address, notes, category_id, created_at');
  if (error) throw error;
  return (data ?? []) as Contact[];
}

// ============================================================
// Addresses
// ============================================================

export async function fetchAddresses(): Promise<Address[]> {
  const { data, error } = await supabase
    .from('addresses')
    .select('id, title, address, city, lat, lng, phone, link, notes, category_id, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Address[];
}

export async function createAddress(entry: {
  title: string;
  address?: string;
  city?: string;
  lat?: number | null;
  lng?: number | null;
  phone?: string;
  link?: string;
  notes?: string;
  category_id?: string | null;
}): Promise<Address> {
  const { data, error } = await supabase
    .from('addresses')
    .insert({
      title: entry.title,
      address: entry.address ?? '',
      city: entry.city ?? '',
      lat: entry.lat ?? null,
      lng: entry.lng ?? null,
      phone: entry.phone ?? '',
      link: entry.link ?? '',
      notes: entry.notes ?? '',
      category_id: entry.category_id ?? null,
    })
    .select('id, title, address, city, lat, lng, phone, link, notes, category_id, created_at')
    .single();
  if (error) throw error;
  return data as Address;
}

export async function updateAddress(
  id: string,
  entry: {
    title: string;
    address?: string;
    city?: string;
    lat?: number | null;
    lng?: number | null;
    phone?: string;
    link?: string;
    notes?: string;
    category_id?: string | null;
  }
): Promise<void> {
  const { error } = await supabase
    .from('addresses')
    .update({
      title: entry.title,
      address: entry.address ?? '',
      city: entry.city ?? '',
      lat: entry.lat ?? null,
      lng: entry.lng ?? null,
      phone: entry.phone ?? '',
      link: entry.link ?? '',
      notes: entry.notes ?? '',
      category_id: entry.category_id ?? null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteAddress(id: string): Promise<void> {
  const { error } = await supabase.from('addresses').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// Birthdays
// ============================================================

export async function fetchBirthdays(): Promise<Birthday[]> {
  const { data, error } = await supabase
    .from('birthdays')
    .select('id, name, birth_date, relationship, notes, remind_days_before, email, phone, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Birthday[];
}

export async function createBirthday(entry: {
  name: string;
  birth_date: string;
  relationship?: string | null;
  notes?: string | null;
  remind_days_before?: number;
  email?: string | null;
  phone?: string | null;
}): Promise<Birthday> {
  const { data, error } = await supabase
    .from('birthdays')
    .insert({
      name: entry.name,
      birth_date: entry.birth_date,
      relationship: entry.relationship ?? null,
      notes: entry.notes ?? null,
      remind_days_before: entry.remind_days_before ?? 3,
      email: entry.email ?? null,
      phone: entry.phone ?? null,
    })
    .select('id, name, birth_date, relationship, notes, remind_days_before, email, phone, created_at')
    .single();
  if (error) throw error;
  return data as Birthday;
}

export async function updateBirthday(
  id: string,
  entry: {
    name: string;
    birth_date: string;
    relationship?: string | null;
    notes?: string | null;
    remind_days_before?: number;
    email?: string | null;
    phone?: string | null;
  }
): Promise<void> {
  const { error } = await supabase
    .from('birthdays')
    .update({
      name: entry.name,
      birth_date: entry.birth_date,
      relationship: entry.relationship ?? null,
      notes: entry.notes ?? null,
      remind_days_before: entry.remind_days_before ?? 3,
      email: entry.email ?? null,
      phone: entry.phone ?? null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteBirthday(id: string): Promise<void> {
  const { error } = await supabase.from('birthdays').delete().eq('id', id);
  if (error) throw error;
}
