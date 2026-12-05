import { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  Navigation,
  Share2,
  Phone,
  Copy,
  Check,
  X,
  MessageCircle,
  Send,
  Link as LinkIcon,
  ExternalLink,
} from 'lucide-react';
import type { Address, Category } from '@/lib/types';
import {
  fetchAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  fetchCategories,
  type CategoryScope,
} from '@/lib/api';
import { colorClasses } from '@/lib/categories';
import { toPersianDigits } from '@/lib/format';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';
import { CategoryBar } from '@/components/CategoryBar';

interface AddressForm {
  title: string;
  address: string;
  city: string;
  lat: string;
  lng: string;
  phone: string;
  link: string;
  notes: string;
  category_id: string;
}

function emptyForm(): AddressForm {
  return {
    title: '',
    address: '',
    city: '',
    lat: '',
    lng: '',
    phone: '',
    link: '',
    notes: '',
    category_id: '',
  };
}

function formFromAddress(a: Address): AddressForm {
  return {
    title: a.title,
    address: a.address,
    city: a.city,
    lat: a.lat != null ? String(a.lat) : '',
    lng: a.lng != null ? String(a.lng) : '',
    phone: a.phone,
    link: a.link,
    notes: a.notes,
    category_id: a.category_id ?? '',
  };
}

function buildShareText(a: Address): string {
  const parts = [a.title];
  if (a.address) parts.push(a.address);
  if (a.city) parts.push(a.city);
  if (a.phone) parts.push(`تماس: ${a.phone}`);
  if (a.notes) parts.push(a.notes);
  let text = parts.join('، ');
  if (a.link) {
    text += `\n${a.link}`;
  } else if (a.lat != null && a.lng != null) {
    text += `\nhttps://maps.google.com/?q=${a.lat},${a.lng}`;
  } else {
    const q = encodeURIComponent([a.address, a.city].filter(Boolean).join(', '));
    text += `\nhttps://maps.google.com/?q=${q}`;
  }
  return text;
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

function pinColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function AddressesView() {
  const { notify } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [form, setForm] = useState<AddressForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [shareAddr, setShareAddr] = useState<Address | null>(null);
  const [shareText, setShareText] = useState('');
  const [copied, setCopied] = useState(false);

  const scope: CategoryScope = 'addresses';

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [addrData, catsData] = await Promise.all([fetchAddresses(), fetchCategories(scope)]);
      setAddresses(addrData);
      setCategories(catsData);
    } catch {
      notify('خطا در بارگذاری آدرس‌ها', 'error');
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: addresses.length, none: 0 };
    for (const cat of categories) c[cat.id] = 0;
    for (const a of addresses) {
      if (a.category_id && c[a.category_id] !== undefined) c[a.category_id]++;
      else if (!a.category_id) c.none++;
    }
    return c;
  }, [addresses, categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return addresses.filter((a) => {
      if (activeCategory === 'all') {
        // ok
      } else if (activeCategory === 'none') {
        if (a.category_id) return false;
      } else {
        if (a.category_id !== activeCategory) return false;
      }
      if (!q) return true;
      return [a.title, a.address, a.city, a.link, a.notes].join(' ').toLowerCase().includes(q);
    });
  }, [addresses, query, activeCategory]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyForm(),
      category_id: activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: Address) => {
    setEditing(a);
    setForm(formFromAddress(a));
    setModalOpen(true);
  };

  const save = async () => {
    const title = form.title.trim();
    if (!title) {
      notify('عنوان آدرس الزامی است', 'error');
      return;
    }
    const lat = form.lat.trim() ? parseFloat(form.lat) : null;
    const lng = form.lng.trim() ? parseFloat(form.lng) : null;
    if ((lat != null && isNaN(lat)) || (lng != null && isNaN(lng))) {
      notify('مختصات جغرافیایی نامعتبر است', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        address: form.address.trim(),
        city: form.city.trim(),
        lat: lat != null && !isNaN(lat) ? lat : null,
        lng: lng != null && !isNaN(lng) ? lng : null,
        phone: form.phone.trim(),
        link: form.link.trim(),
        notes: form.notes.trim(),
        category_id: form.category_id || null,
      };
      if (editing) {
        await updateAddress(editing.id, payload);
        notify('آدرس ویرایش شد');
      } else {
        await createAddress(payload);
        notify('آدرس جدید اضافه شد');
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
      await deleteAddress(id);
      setAddresses(addresses.filter((a) => a.id !== id));
      notify('آدرس حذف شد', 'info');
    } catch {
      notify('خطا در حذف', 'error');
    }
  };

  // Navigation apps
  const openInNeshan = (a: Address) => {
    if (a.link) {
      window.open(a.link, '_blank');
    } else if (a.lat != null && a.lng != null) {
      window.open(`https://neshan.org/maps/?lat=${a.lat}&lng=${a.lng}&z=15`, '_blank');
    } else {
      const q = encodeURIComponent([a.address, a.city].filter(Boolean).join(', '));
      window.open(`https://neshan.org/maps/?q=${q}`, '_blank');
    }
  };

  const openInBalad = (a: Address) => {
    if (a.link) {
      window.open(a.link, '_blank');
    } else {
      const q = encodeURIComponent([a.title, a.address, a.city].filter(Boolean).join(', '));
      window.open(`https://balad.ir/search?query=${q}`, '_blank');
    }
  };

  const openInGoogleMaps = (a: Address) => {
    if (a.link) {
      window.open(a.link, '_blank');
    } else if (a.lat != null && a.lng != null) {
      window.open(`https://maps.google.com/?q=${a.lat},${a.lng}`, '_blank');
    } else {
      const q = encodeURIComponent([a.address, a.city].filter(Boolean).join(', '));
      window.open(`https://maps.google.com/?q=${q}`, '_blank');
    }
  };

  const openLink = (a: Address) => {
    if (a.link) {
      window.open(a.link, '_blank');
    } else {
      notify('برای این آدرس لینک ثبت نشده است', 'error');
    }
  };

  // Social sharing
  const openShare = (a: Address) => {
    setShareAddr(a);
    setShareText(buildShareText(a));
    setCopied(false);
  };

  const copyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      notify('آدرس کپی شد');
    } catch {
      notify('خطا در کپی', 'error');
    }
  };

  const shareTelegram = () => {
    window.open(`https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const shareEitaa = () => {
    window.open(`https://eitaa.com/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const shareBale = () => {
    window.open(`https://bale.ai/share?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const callPhone = (phone: string) => {
    if (!phone) {
      notify('شماره تلفن ثبت نشده است', 'error');
      return;
    }
    window.location.href = `tel:${phone}`;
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
            <MapPin className="h-5 w-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-800">آدرس‌ها</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            آدرس‌های خود را با امکان مسیریابی و اشتراک‌گذاری مدیریت کنید
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          افزودن آدرس جدید
        </button>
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
          placeholder="جستجو در آدرس‌ها..."
          className="input-field pr-12"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4">
            <MapPin className="h-8 w-8 text-emerald-500" />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-700">
            {addresses.length > 0 ? 'نتیجه‌ای یافت نشد' : 'هنوز آدرسی ثبت نکرده‌اید'}
          </h3>
          <p className="mt-1 max-w-xs text-sm text-slate-500">
            {addresses.length > 0
              ? 'عبارت جستجوی دیگری را امتحان کنید'
              : 'آدرس‌های مهم خود را با مشخصات کامل ذخیره کنید'}
          </p>
          {addresses.length === 0 && (
            <button onClick={openAdd} className="btn-primary mt-5">
              <Plus className="h-4 w-4" />
              افزودن اولین آدرس
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => {
            const cat = catName(a.category_id);
            return (
              <div
                key={a.id}
                className="group glass-card p-4 transition-all hover:shadow-glow hover:-translate-y-0.5"
              >
                <div className="flex items-start gap-3">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${pinColor(a.title)}`}>
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-slate-800">{a.title}</h3>
                    {(a.address || a.city) && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {[a.address, a.city].filter(Boolean).join('، ')}
                      </p>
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

                {a.phone && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span dir="ltr">{a.phone}</span>
                  </div>
                )}

                {a.link && (
                  <button
                    onClick={() => openLink(a)}
                    className="mt-2 flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="truncate" dir="ltr">{a.link}</span>
                  </button>
                )}

                {a.notes && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-500">{a.notes}</p>
                )}

                {/* Action buttons */}
                <div className="mt-4 flex items-center gap-1.5">
                  <button
                    onClick={() => openInGoogleMaps(a)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    مسیریاب
                  </button>
                  <button
                    onClick={() => openShare(a)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-600"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    ارسال
                  </button>
                  <button
                    onClick={() => openEdit(a)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-600"
                    aria-label="ویرایش"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(a.id)}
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

      {addresses.length > 0 && (
        <p className="text-center text-xs text-slate-400">
          {toPersianDigits(filtered.length)} از {toPersianDigits(addresses.length)} آدرس
        </p>
      )}

      {/* Add/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش آدرس' : 'افزودن آدرس جدید'}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">عنوان *</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="مثلاً: خانه، دفتر کار، ..." 
              className="input-field"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">آدرس کامل</label>
            <textarea
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="خیابان، پلاک، واحد..."
              rows={2}
              className="input-field resize-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">شهر</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="نام شهر"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">تلفن (اختیاری)</label>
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
            <label className="mb-1.5 block text-sm font-medium text-slate-700">لینک آدرس (اختیاری)</label>
            <input
              value={form.link}
              onChange={(e) => setForm({ ...form, link: e.target.value })}
              placeholder="https://maps.google.com/... یا لینک نشان/بلد"
              className="input-field"
              dir="ltr"
              type="url"
            />
            <p className="mt-1 text-xs text-slate-400">
              اگر لینک ثبت کنید، دکمه مسیریاب مستقیم همین لینک را باز می‌کند
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">عرض جغرافیایی (اختیاری)</label>
              <input
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                placeholder="35.6892"
                className="input-field"
                dir="ltr"
                type="number"
                step="any"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">طول جغرافیایی (اختیاری)</label>
              <input
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                placeholder="51.3890"
                className="input-field"
                dir="ltr"
                type="number"
                step="any"
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-slate-400">
            برای مسیریابی دقیق‌تر می‌توانید مختصات جغرافیایی را وارد کنید
          </p>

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
            <label className="mb-1.5 block text-sm font-medium text-slate-700">یادداشت (اختیاری)</label>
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
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
              ذخیره
            </button>
          </div>
        </div>
      </Modal>

      {/* Navigation + Share modal */}
      <Modal
        open={!!shareAddr}
        onClose={() => setShareAddr(null)}
        title={shareAddr ? shareAddr.title : ''}
        maxWidth="max-w-md"
      >
        {shareAddr && (
          <div className="space-y-5">
            {/* Address preview */}
            <div className="rounded-xl bg-slate-50 p-4">
              {shareAddr.address && (
                <p className="text-sm text-slate-700">{shareAddr.address}</p>
              )}
              {shareAddr.city && (
                <p className="mt-1 text-xs text-slate-400">{shareAddr.city}</p>
              )}
              {shareAddr.phone && (
                <button
                  onClick={() => callPhone(shareAddr.phone)}
                  className="mt-2 flex items-center gap-1 text-xs text-sky-600 hover:underline"
                  dir="ltr"
                >
                  <Phone className="h-3 w-3" />
                  {shareAddr.phone}
                </button>
              )}
              {shareAddr.link && (
                <button
                  onClick={() => openLink(shareAddr)}
                  className="mt-2 flex items-center gap-1 text-xs text-emerald-600 hover:underline"
                  dir="ltr"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span className="truncate">باز کردن لینک آدرس</span>
                </button>
              )}
            </div>

            {/* Navigation apps */}
            <div>
              <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                <Navigation className="h-4 w-4 text-emerald-600" />
                باز کردن در برنامه مسیریاب
              </p>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => openInGoogleMaps(shareAddr)}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-700 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <span className="text-lg">🗺️</span>
                  گوگل مپ
                </button>
                <button
                  onClick={() => openInNeshan(shareAddr)}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-700 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <span className="text-lg">🧭</span>
                  نشان
                </button>
                <button
                  onClick={() => openInBalad(shareAddr)}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-700 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <span className="text-lg">📍</span>
                  بلد
                </button>
              </div>
            </div>

            {/* Share text preview */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                <Share2 className="h-4 w-4 text-sky-600" />
                ارسال آدرس
              </p>
              <textarea
                value={shareText}
                onChange={(e) => setShareText(e.target.value)}
                rows={3}
                className="input-field resize-none text-xs"
                placeholder="متن ارسال..."
              />
              <button onClick={copyShareText} className="btn-ghost mt-2 w-full">
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    کپی شد!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    کپی متن
                  </>
                )}
              </button>
            </div>

            {/* Social share buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={shareTelegram}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
              >
                <Send className="h-5 w-5" />
                تلگرام
              </button>
              <button
                onClick={shareWhatsApp}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <MessageCircle className="h-5 w-5" />
                واتس اپ
              </button>
              <button
                onClick={shareEitaa}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              >
                <MessageCircle className="h-5 w-5" />
                ایتا
              </button>
              <button
                onClick={shareBale}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
              >
                <MessageCircle className="h-5 w-5" />
                بله
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
