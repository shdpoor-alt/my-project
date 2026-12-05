import { useState } from 'react';
import { Plus, FolderPlus, Pencil, Trash2, Check, X, Folder, Loader2 } from 'lucide-react';
import type { Category } from '@/lib/types';
import { CATEGORY_COLORS, colorClasses } from '@/lib/categories';
import type { CategoryScope } from '@/lib/api';
import { createCategory, renameCategory, deleteCategory } from '@/lib/api';
import { toPersianDigits } from '@/lib/format';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';

interface CategoryBarProps {
  scope: CategoryScope;
  categories: Category[];
  setCategories: (cats: Category[]) => void;
  activeCategory: string;
  setActiveCategory: (id: string) => void;
  counts: Record<string, number>;
}

export function CategoryBar({
  scope,
  categories,
  setCategories,
  activeCategory,
  setActiveCategory,
  counts,
}: CategoryBarProps) {
  const { notify } = useToast();
  const [manageOpen, setManageOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    const name = newName.trim();
    if (!name) {
      notify('نام دسته‌بندی الزامی است', 'error');
      return;
    }
    setBusy(true);
    try {
      const cat = await createCategory(scope, name, CATEGORY_COLORS[newColor % CATEGORY_COLORS.length]);
      setCategories([...categories, cat]);
      setNewName('');
      setNewColor((newColor + 1) % CATEGORY_COLORS.length);
      notify('دسته‌بندی جدید اضافه شد');
    } catch {
      notify('خطا در افزودن دسته‌بندی', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (id: string) => {
    const name = editName.trim();
    if (!name) {
      notify('نام دسته‌بندی الزامی است', 'error');
      return;
    }
    setBusy(true);
    try {
      await renameCategory(scope, id, name);
      setCategories(categories.map((c) => (c.id === id ? { ...c, name } : c)));
      setEditingId(null);
      notify('دسته‌بندی ویرایش شد');
    } catch {
      notify('خطا در ویرایش', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteCategory(scope, id);
      setCategories(categories.filter((c) => c.id !== id));
      if (activeCategory === id) setActiveCategory('all');
      notify('دسته‌بندی حذف شد', 'info');
    } catch {
      notify('خطا در حذف', 'error');
    } finally {
      setBusy(false);
    }
  };

  const pills: { id: string; label: string; color?: string }[] = [
    { id: 'all', label: 'همه' },
    { id: 'none', label: 'بدون دسته' },
    ...categories.map((c) => ({ id: c.id, label: c.name, color: c.color })),
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {pills.map((pill) => {
          const active = activeCategory === pill.id;
          const cc = pill.color ? colorClasses(pill.color) : null;
          return (
            <button
              key={pill.id}
              onClick={() => setActiveCategory(pill.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-all ${
                active
                  ? cc
                    ? `${cc.pill} ring-2 shadow-sm`
                    : 'bg-slate-800 text-white ring-slate-800 shadow-sm'
                  : cc
                    ? 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                    : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {cc && <span className={`h-2 w-2 rounded-full ${cc.dot}`} />}
              {pill.label}
              {counts[pill.id] !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-[11px] ${active ? 'bg-white/30' : 'bg-slate-100 text-slate-500'}`}>
                  {toPersianDigits(counts[pill.id] ?? 0)}
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={() => setManageOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:border-emerald-400 hover:text-emerald-600"
        >
          <FolderPlus className="h-4 w-4" />
          مدیریت دسته‌ها
        </button>
      </div>

      <Modal open={manageOpen} onClose={() => setManageOpen(false)} title="مدیریت دسته‌بندی‌ها" maxWidth="max-w-md">
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 text-sm font-bold text-slate-700">افزودن دسته‌بندی جدید</h4>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="نام دسته‌بندی..."
              className="input-field mb-3"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
              }}
            />
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((color, i) => {
                const cc = colorClasses(color);
                return (
                  <button
                    key={color}
                    onClick={() => setNewColor(i)}
                    className={`h-7 w-7 rounded-full ${cc.dot} transition-all ${
                      newColor === i ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    aria-label={color}
                  />
                );
              })}
            </div>
            <button onClick={handleAdd} disabled={busy} className="btn-primary mt-4 w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              افزودن دسته‌بندی
            </button>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-bold text-slate-700">دسته‌بندی‌های موجود</h4>
            {categories.length === 0 ? (
              <div className="flex flex-col items-center rounded-xl bg-slate-50 py-8 text-center">
                <Folder className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm text-slate-400">هنوز دسته‌بندی‌ای نساخته‌اید</p>
              </div>
            ) : (
              <div className="space-y-2">
                {categories.map((cat) => {
                  const cc = colorClasses(cat.color);
                  const isEditing = editingId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                    >
                      <span className={`h-3 w-3 shrink-0 rounded-full ${cc.dot}`} />
                      {isEditing ? (
                        <>
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="input-field !py-1.5 !text-sm"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRename(cat.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                          <button
                            onClick={() => handleRename(cat.id)}
                            className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                            aria-label="تایید"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            aria-label="انصراف"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 text-sm font-medium text-slate-700">{cat.name}</span>
                          <button
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                            }}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                            aria-label="ویرایش"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(cat.id)}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                            aria-label="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button onClick={() => setManageOpen(false)} className="btn-ghost">
              بستن
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
