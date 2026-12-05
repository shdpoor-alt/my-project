import { useEffect, useMemo, useState, useRef } from 'react';
import {
  Phone,
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  Users,
  PhoneCall,
  MessageSquare,
  Mail,
  Upload,
  Download,
  X,
  Building2,
  MapPin,
  Briefcase,
} from 'lucide-react';
import type { Contact, Category } from '@/lib/types';
import {
  fetchContacts,
  createContact,
  updateContact,
  deleteContact,
  bulkCreateContacts,
  fetchCategories,
  type CategoryScope,
} from '@/lib/api';
import { colorClasses } from '@/lib/categories';
import { toPersianDigits } from '@/lib/format';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';
import { CategoryBar } from '@/components/CategoryBar';

interface ContactForm {
  first_name: string;
  last_name: string;
  phone: string;
  mobile: string;
  email: string;
  company: string;
  job_title: string;
  address: string;
  notes: string;
  category_id: string;
}

function emptyForm(): ContactForm {
  return {
    first_name: '',
    last_name: '',
    phone: '',
    mobile: '',
    email: '',
    company: '',
    job_title: '',
    address: '',
    notes: '',
    category_id: '',
  };
}

function formFromContact(c: Contact): ContactForm {
  return {
    first_name: c.first_name,
    last_name: c.last_name,
    phone: c.phone,
    mobile: c.mobile,
    email: c.email,
    company: c.company,
    job_title: c.job_title,
    address: c.address,
    notes: c.notes,
    category_id: c.category_id ?? '',
  };
}

function fullName(c: { first_name: string; last_name: string }): string {
  return `${c.first_name} ${c.last_name}`.trim();
}

function initials(c: { first_name: string; last_name: string }): string {
  const f = c.first_name.charAt(0);
  const l = c.last_name.charAt(0);
  return (f + l).trim() || c.first_name.charAt(0) || '؟';
}

// CSV utilities
function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function csvParseLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

const CSV_HEADERS = ['نام', 'نام خانوادگی', 'تلفن', 'موبایل', 'ایمیل', 'شرکت', 'سمت', 'آدرس', 'یادداشت'];

function contactsToCsv(contacts: Contact[]): string {
  const lines = [CSV_HEADERS.join(',')];
  for (const c of contacts) {
    lines.push(
      [
        csvEscape(c.first_name),
        csvEscape(c.last_name),
        csvEscape(c.phone),
        csvEscape(c.mobile),
        csvEscape(c.email),
        csvEscape(c.company),
        csvEscape(c.job_title),
        csvEscape(c.address),
        csvEscape(c.notes),
      ].join(',')
    );
  }
  return lines.join('\n');
}

function parseCsv(text: string): ContactForm[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return [];

  // Check if first line is header
  const firstLine = csvParseLine(lines[0]);
  const hasHeader = firstLine.some((h) => CSV_HEADERS.includes(h.trim()));
  const startIdx = hasHeader ? 1 : 0;

  const results: ContactForm[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const fields = csvParseLine(lines[i]);
    results.push({
      first_name: (fields[0] ?? '').trim(),
      last_name: (fields[1] ?? '').trim(),
      phone: (fields[2] ?? '').trim(),
      mobile: (fields[3] ?? '').trim(),
      email: (fields[4] ?? '').trim(),
      company: (fields[5] ?? '').trim(),
      job_title: (fields[6] ?? '').trim(),
      address: (fields[7] ?? '').trim(),
      notes: (fields[8] ?? '').trim(),
      category_id: '',
    });
  }
  return results.filter((r) => r.first_name);
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const AVATAR_COLORS = [
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-violet-100 text-violet-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
  'bg-orange-100 text-orange-700',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function ContactsView() {
  const { notify } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState<ContactForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detailContact, setDetailContact] = useState<Contact | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scope: CategoryScope = 'contacts';

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [contactsData, catsData] = await Promise.all([fetchContacts(), fetchCategories(scope)]);
      setContacts(contactsData);
      setCategories(catsData);
    } catch {
      notify('خطا در بارگذاری مخاطبین', 'error');
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: contacts.length, none: 0 };
    for (const cat of categories) c[cat.id] = 0;
    for (const contact of contacts) {
      if (contact.category_id && c[contact.category_id] !== undefined) c[contact.category_id]++;
      else if (!contact.category_id) c.none++;
    }
    return c;
  }, [contacts, categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (activeCategory === 'all') {
        // ok
      } else if (activeCategory === 'none') {
        if (c.category_id) return false;
      } else {
        if (c.category_id !== activeCategory) return false;
      }
      if (!q) return true;
      const haystack = [
        c.first_name,
        c.last_name,
        c.phone,
        c.mobile,
        c.email,
        c.company,
        c.job_title,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [contacts, query, activeCategory]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyForm(),
      category_id: activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Contact) => {
    setEditing(c);
    setForm(formFromContact(c));
    setModalOpen(true);
  };

  const save = async () => {
    const firstName = form.first_name.trim();
    if (!firstName) {
      notify('نام الزامی است', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        first_name: firstName,
        last_name: form.last_name.trim(),
        phone: form.phone.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        job_title: form.job_title.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        category_id: form.category_id || null,
      };
      if (editing) {
        await updateContact(editing.id, payload);
        notify('مخاطب ویرایش شد');
      } else {
        await createContact(payload);
        notify('مخاطب جدید اضافه شد');
      }
      setModalOpen(false);
      await loadAll();
    } catch {
      notify('خطا در ذخیره‌سازی', 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteContact(id);
      setContacts(contacts.filter((c) => c.id !== id));
      notify('مخاطب حذف شد', 'info');
    } catch {
      notify('خطا در حذف', 'error');
    }
  };

  const callPhone = (phone: string) => {
    if (!phone) {
      notify('شماره تلفن ثبت نشده است', 'error');
      return;
    }
    window.location.href = `tel:${phone}`;
  };

  const sendSms = (mobile: string) => {
    if (!mobile) {
      notify('شماره موبایل ثبت نشده است', 'error');
      return;
    }
    window.location.href = `sms:${mobile}`;
  };

  const sendEmail = (email: string) => {
    if (!email) {
      notify('ایمیل ثبت نشده است', 'error');
      return;
    }
    window.location.href = `mailto:${email}`;
  };

  const exportContacts = () => {
    if (contacts.length === 0) {
      notify('مخاطبی برای خروجی گرفتن وجود ندارد', 'error');
      return;
    }
    const csv = contactsToCsv(filtered.length > 0 ? filtered : contacts);
    downloadFile('\uFEFF' + csv, 'contacts.csv', 'text/csv;charset=utf-8');
    notify(`${toPersianDigits(filtered.length || contacts.length)} مخاطب خروجی گرفته شد`);
  };

  const handleFileImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result ?? ''));
      setImportOpen(true);
    };
    reader.onerror = () => notify('خطا در خواندن فایل', 'error');
    reader.readAsText(file, 'UTF-8');
  };

  const doImport = async () => {
    const parsed = parseCsv(importText);
    if (parsed.length === 0) {
      notify('هیچ مخاطب معتبری برای ایمپورت یافت نشد', 'error');
      return;
    }
    setImporting(true);
    try {
      const catId = activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : null;
      const entries = parsed.map((p) => ({ ...p, category_id: catId }));
      await bulkCreateContacts(entries);
      notify(`${toPersianDigits(parsed.length)} مخاطب ایمپورت شد`);
      setImportOpen(false);
      setImportText('');
      await loadAll();
    } catch {
      notify('خطا در ایمپورت مخاطبین', 'error');
    } finally {
      setImporting(false);
    }
  };

  const catName = (id: string | null): { name: string; color: string } | null => {
    if (!id) return null;
    const cat = categories.find((c) => c.id === id);
    return cat ? { name: cat.name, color: cat.color } : null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-800">دفتر تلفن</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            مخاطبین خود را با مشخصات کامل مدیریت کنید
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={exportContacts}
            className="btn-ghost flex items-center gap-1.5 !py-2.5"
            title="خروجی CSV"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">خروجی</span>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost flex items-center gap-1.5 !py-2.5"
            title="ایمپورت CSV"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">ایمپورت</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileImport(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <button onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" />
            مخاطب جدید
          </button>
        </div>
      </div>

      <CategoryBar
        scope={scope}
        categories={categories}
        setCategories={setCategories}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        counts={counts}
      />

      <div className="relative">
        <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو در مخاطبین..."
          className="input-field pr-12"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4">
            <Users className="h-8 w-8 text-emerald-500" />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-700">
            {contacts.length > 0 ? 'نتیجه‌ای یافت نشد' : 'هنوز مخاطبی ثبت نکرده‌اید'}
          </h3>
          <p className="mt-1 max-w-xs text-sm text-slate-500">
            {contacts.length > 0
              ? 'عبارت جستجوی دیگری را امتحان کنید'
              : 'مخاطبین خود را به صورت تکی یا گروهی اضافه کنید'}
          </p>
          {contacts.length === 0 && (
            <div className="mt-5 flex gap-2">
              <button onClick={openAdd} className="btn-primary">
                <Plus className="h-4 w-4" />
                افزودن مخاطب
              </button>
              <button onClick={() => fileInputRef.current?.click()} className="btn-ghost">
                <Upload className="h-4 w-4" />
                ایمپورت فایل
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((c) => {
            const cat = catName(c.category_id);
            const name = fullName(c);
            return (
              <div
                key={c.id}
                className="group glass-card p-4 transition-all hover:shadow-glow hover:-translate-y-0.5"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${avatarColor(name)}`}
                  >
                    {initials(c)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="cursor-pointer truncate font-semibold text-slate-800 hover:text-emerald-600"
                      onClick={() => setDetailContact(c)}
                    >
                      {name}
                    </h3>
                    {c.job_title && c.company && (
                      <p className="truncate text-xs text-slate-400">
                        {c.job_title} در {c.company}
                      </p>
                    )}
                    {c.company && !c.job_title && (
                      <p className="truncate text-xs text-slate-400">{c.company}</p>
                    )}
                    {cat && (
                      <span
                        className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${colorClasses(cat.color).badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${colorClasses(cat.color).dot}`} />
                        {cat.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    onClick={() => callPhone(c.mobile || c.phone)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    تماس
                  </button>
                  <button
                    onClick={() => sendSms(c.mobile)}
                    disabled={!c.mobile}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    پیامک
                  </button>
                  <button
                    onClick={() => openEdit(c)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-600"
                    aria-label="ویرایش"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(c.id)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-500 hover:border-red-200"
                    aria-label="حذف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {contacts.length > 0 && (
        <p className="text-center text-xs text-slate-400">
          {toPersianDigits(filtered.length)} از {toPersianDigits(contacts.length)} مخاطب
        </p>
      )}

      {/* Add/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش مخاطب' : 'افزودن مخاطب جدید'}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">نام *</label>
              <input
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                placeholder="نام"
                className="input-field"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">نام خانوادگی</label>
              <input
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                placeholder="نام خانوادگی"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">موبایل</label>
              <input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="0912xxxxxxx"
                className="input-field"
                dir="ltr"
                type="tel"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">تلفن ثابت</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="021xxxxxxxx"
                className="input-field"
                dir="ltr"
                type="tel"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">ایمیل</label>
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="email@example.com"
              className="input-field"
              dir="ltr"
              type="email"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">شرکت</label>
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="نام شرکت"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">سمت</label>
              <input
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                placeholder="سمت شغلی"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">آدرس</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="آدرس"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">دسته‌بندی</label>
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              className="input-field appearance-none"
            >
              <option value="">بدون دسته</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">یادداشت</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="توضیحات..."
              rows={2}
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              انصراف
            </button>
            <button onClick={save} disabled={saving} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}
              ذخیره
            </button>
          </div>
        </div>
      </Modal>

      {/* Detail modal */}
      <Modal
        open={!!detailContact}
        onClose={() => setDetailContact(null)}
        title={detailContact ? fullName(detailContact) : ''}
        maxWidth="max-w-md"
      >
        {detailContact && (
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold ${avatarColor(fullName(detailContact))}`}
              >
                {initials(detailContact)}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">{fullName(detailContact)}</h3>
                {detailContact.job_title && (
                  <p className="flex items-center gap-1 text-sm text-slate-500">
                    <Briefcase className="h-3.5 w-3.5" />
                    {detailContact.job_title}
                  </p>
                )}
                {detailContact.company && (
                  <p className="flex items-center gap-1 text-sm text-slate-500">
                    <Building2 className="h-3.5 w-3.5" />
                    {detailContact.company}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-4">
              {detailContact.mobile && (
                <DetailRow icon={<PhoneCall className="h-4 w-4 text-emerald-600" />} label="موبایل" value={detailContact.mobile} ltr action={() => callPhone(detailContact.mobile)} />
              )}
              {detailContact.phone && (
                <DetailRow icon={<Phone className="h-4 w-4 text-sky-600" />} label="تلفن" value={detailContact.phone} ltr action={() => callPhone(detailContact.phone)} />
              )}
              {detailContact.email && (
                <DetailRow icon={<Mail className="h-4 w-4 text-violet-600" />} label="ایمیل" value={detailContact.email} ltr action={() => sendEmail(detailContact.email)} />
              )}
              {detailContact.address && (
                <DetailRow icon={<MapPin className="h-4 w-4 text-rose-600" />} label="آدرس" value={detailContact.address} />
              )}
              {detailContact.notes && (
                <div className="border-t border-slate-200 pt-2">
                  <p className="text-xs font-medium text-slate-400">یادداشت</p>
                  <p className="mt-0.5 text-sm text-slate-600">{detailContact.notes}</p>
                </div>
              )}
              {!detailContact.mobile && !detailContact.phone && !detailContact.email && !detailContact.address && !detailContact.notes && (
                <p className="py-4 text-center text-sm text-slate-400">اطلاعات تماسی ثبت نشده است</p>
              )}
            </div>

            <div className="flex gap-2">
              {detailContact.mobile && (
                <button onClick={() => callPhone(detailContact.mobile)} className="btn-primary flex-1 !py-2.5">
                  <PhoneCall className="h-4 w-4" />
                  تماس
                </button>
              )}
              {detailContact.mobile && (
                <button onClick={() => sendSms(detailContact.mobile)} className="btn-ghost flex-1 !py-2.5">
                  <MessageSquare className="h-4 w-4" />
                  پیامک
                </button>
              )}
              {detailContact.email && (
                <button onClick={() => sendEmail(detailContact.email)} className="btn-ghost flex-1 !py-2.5">
                  <Mail className="h-4 w-4" />
                  ایمیل
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Import modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="ایمپورت مخاطبین از فایل CSV"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            فایل CSV شما خوانده شد. محتوای زیر را بررسی کنید و برای ایمپورت تایید کنید.
          </p>
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            <p className="font-medium text-slate-600">فرمت مورد انتظار (ستون‌ها به این ترتیب):</p>
            <p className="mt-1" dir="ltr">نام, نام خانوادگی, تلفن, موبایل, ایمیل, شرکت, سمت, آدرس, یادداشت</p>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={8}
            className="input-field resize-none font-mono text-xs"
            dir="ltr"
            placeholder="نام,نام خانوادگی,تلفن,موبایل,ایمیل,شرکت,سمت,آدرس,یادداشت&#10;علی,رضایی,02112345678,09121234567,ali@example.com,شرکت نمونه,مدیر,تهران,توضیحات"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setImportOpen(false)} className="btn-ghost">
              انصراف
            </button>
            <button onClick={doImport} disabled={importing} className="btn-primary">
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              ایمپورت مخاطبین
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
  ltr,
  action,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  ltr?: boolean;
  action?: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="w-16 shrink-0 text-xs font-medium text-slate-400">{label}</span>
      {action ? (
        <button
          onClick={action}
          className="flex-1 truncate text-sm text-slate-700 hover:text-emerald-600 hover:underline"
          dir={ltr ? 'ltr' : undefined}
        >
          {value}
        </button>
      ) : (
        <span className="flex-1 text-sm text-slate-700" dir={ltr ? 'ltr' : undefined}>
          {value}
        </span>
      )}
    </div>
  );
}
