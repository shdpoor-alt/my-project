import { useEffect, useMemo, useState } from 'react';
import { Link2, Plus, Search, Pencil, Trash2, ExternalLink, Globe, Loader2 } from 'lucide-react';
import type { QuickLink, Category } from '@/lib/types';
import {
  fetchLinks,
  createLink,
  updateLink,
  deleteLink,
  fetchCategories,
  type CategoryScope,
} from '@/lib/api';
import { toPersianDigits } from '@/lib/format';
import { colorClasses } from '@/lib/categories';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';
import { CategoryBar } from '@/components/CategoryBar';

export function QuickLinksView() {
  const { notify } = useToast();
  const [links, setLinks] = useState<QuickLink[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<QuickLink | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [saving, setSaving] = useState(false);

  const scope: CategoryScope = 'links';

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [linksData, catsData] = await Promise.all([fetchLinks(), fetchCategories(scope)]);
      setLinks(linksData);
      setCategories(catsData);
    } catch {
      notify('خطا در بارگذاری لینک‌ها', 'error');
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: links.length, none: 0 };
    for (const cat of categories) c[cat.id] = 0;
    for (const link of links) {
      if (link.category_id && c[link.category_id] !== undefined) c[link.category_id]++;
      else if (!link.category_id) c.none++;
    }
    return c;
  }, [links, categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return links.filter((l) => {
      if (activeCategory === 'all') {
        // ok
      } else if (activeCategory === 'none') {
        if (l.category_id) return false;
      } else {
        if (l.category_id !== activeCategory) return false;
      }
      if (q && !l.title.toLowerCase().includes(q) && !l.url.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [links, query, activeCategory]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setUrl('');
    setSelectedCat(activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : '');
    setModalOpen(true);
  };

  const openEdit = (link: QuickLink) => {
    setEditing(link);
    setTitle(link.title);
    setUrl(link.url);
    setSelectedCat(link.category_id ?? '');
    setModalOpen(true);
  };

  const normalizeUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  const save = async () => {
    const cleanTitle = title.trim();
    const cleanUrl = normalizeUrl(url);
    if (!cleanTitle || !cleanUrl) {
      notify('عنوان و آدرس سایت الزامی است', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateLink(editing.id, cleanTitle, cleanUrl, selectedCat || null);
        notify('لینک با موفقیت ویرایش شد');
      } else {
        const created = await createLink(cleanTitle, cleanUrl, selectedCat || null);
        setLinks([created, ...links]);
        notify('لینک جدید اضافه شد');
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
      await deleteLink(id);
      setLinks(links.filter((l) => l.id !== id));
      notify('لینک حذف شد', 'info');
    } catch {
      notify('خطا در حذف', 'error');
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
          <h2 className="text-xl font-bold text-slate-800">دسترسی سریع</h2>
          <p className="mt-1 text-sm text-slate-500">
            لینک سایت‌ها و برنامه‌های پرکاربرد خود را در یک جا جمع کنید
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          افزودن لینک جدید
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
          placeholder="جستجو در لینک‌ها..."
          className="input-field pr-12"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState hasLinks={links.length > 0} onAdd={openAdd} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((link) => {
            const cat = catName(link.category_id);
            return (
              <div
                key={link.id}
                className="group glass-card p-4 transition-all hover:shadow-glow hover:-translate-y-0.5"
              >
                <div className="flex items-start gap-3">
                  <div className="icon-badge h-11 w-11 shrink-0 rounded-xl bg-emerald-50 p-2">
                    {link.favicon_url ? (
                      <img
                        src={link.favicon_url}
                        alt=""
                        className="h-full w-full rounded-lg object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <Globe className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-slate-800">{link.title}</h3>
                    <p className="truncate text-xs text-slate-400" dir="ltr">
                      {link.url.replace(/^https?:\/\//, '')}
                    </p>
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

                <div className="mt-4 flex items-center gap-2">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary flex-1 !py-2 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    ورود به سایت
                  </a>
                  <button
                    onClick={() => openEdit(link)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-600"
                    aria-label="ویرایش"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(link.id)}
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

      <p className="text-center text-xs text-slate-400">
        {toPersianDigits(filtered.length)} از {toPersianDigits(links.length)} لینک
      </p>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش لینک' : 'افزودن لینک جدید'}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">عنوان سایت</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: گیت‌هاب"
              className="input-field"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">آدرس سایت</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="example.com"
              className="input-field"
              dir="ltr"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">دسته‌بندی</label>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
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
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              انصراف
            </button>
            <button onClick={save} disabled={saving} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              ذخیره تغییرات
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function EmptyState({ hasLinks, onAdd }: { hasLinks: boolean; onAdd: () => void }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4">
        <Link2 className="h-8 w-8 text-emerald-500" />
      </div>
      <h3 className="mt-4 text-base font-bold text-slate-700">
        {hasLinks ? 'نتیجه‌ای یافت نشد' : 'هنوز لینکی اضافه نکرده‌اید'}
      </h3>
      <p className="mt-1 max-w-xs text-sm text-slate-500">
        {hasLinks
          ? 'عبارت جستجوی دیگری را امتحان کنید'
          : 'لینک سایت‌ها و برنامه‌های پرکاربردتان را برای دسترسی سریع اضافه کنید'}
      </p>
      {!hasLinks && (
        <button onClick={onAdd} className="btn-primary mt-5">
          <Plus className="h-4 w-4" />
          افزودن اولین لینک
        </button>
      )}
    </div>
  );
}
