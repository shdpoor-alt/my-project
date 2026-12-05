import { useEffect, useCallback, useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  File,
  Download,
  Trash2,
  Eye,
  Search,
  X,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import type { FileMeta } from '@/lib/filedb';
import { getAllFileMetas, putFile, getFileBlob, deleteFile, setFileCategory } from '@/lib/filedb';
import { uid } from '@/lib/storage';
import { formatBytes, formatPersianDate, toPersianDigits } from '@/lib/format';
import { colorClasses } from '@/lib/categories';
import { fetchCategories, type CategoryScope } from '@/lib/api';
import type { Category } from '@/lib/types';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';
import { CategoryBar } from '@/components/CategoryBar';

export function DocumentsView() {
  const { notify } = useToast();
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string; type: string } | null>(null);
  const [catModalFile, setCatModalFile] = useState<FileMeta | null>(null);
  const [selectedCat, setSelectedCat] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const scope: CategoryScope = 'files';

  const refresh = useCallback(async () => {
    try {
      setFiles(await getAllFileMetas());
    } catch {
      notify('خطا در خواندن فایل‌ها', 'error');
    }
  }, [notify]);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await fetchCategories(scope));
    } catch {
      notify('خطا در بارگذاری دسته‌بندی‌ها', 'error');
    }
  }, [notify, scope]);

  useEffect(() => {
    Promise.all([refresh(), loadCategories()]).finally(() => setLoading(false));
  }, [refresh, loadCategories]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const counts = useCallback(() => {
    const c: Record<string, number> = { all: files.length, none: 0 };
    for (const cat of categories) c[cat.id] = 0;
    for (const f of files) {
      if (f.categoryId && c[f.categoryId] !== undefined) c[f.categoryId]++;
      else if (!f.categoryId) c.none++;
    }
    return c;
  }, [files, categories]);

  const filtered = files.filter((f) => {
    if (activeCategory === 'all') {
      // ok
    } else if (activeCategory === 'none') {
      if (f.categoryId) return false;
    } else {
      if (f.categoryId !== activeCategory) return false;
    }
    if (query.trim() && !f.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  const storeFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    let added = 0;
    for (const file of arr) {
      try {
        await putFile({
          id: uid(),
          name: file.name,
          size: file.size,
          type: file.type || 'unknown',
          blob: file,
          uploadedAt: Date.now(),
          categoryId: activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : null,
        });
        added++;
      } catch {
        notify(`خطا در ذخیره ${file.name}`, 'error');
      }
    }
    if (added > 0) {
      notify(`${toPersianDigits(added)} فایل ذخیره شد`);
      refresh();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    storeFiles(e.dataTransfer.files);
  };

  const handleDownload = async (id: string, name: string) => {
    const stored = await getFileBlob(id);
    if (!stored) {
      notify('فایل یافت نشد', 'error');
      return;
    }
    const url = URL.createObjectURL(stored.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('دانلود شروع شد');
  };

  const handlePreview = async (id: string, name: string, type: string) => {
    const stored = await getFileBlob(id);
    if (!stored) {
      notify('فایل یافت نشد', 'error');
      return;
    }
    const url = URL.createObjectURL(stored.blob);
    setPreview({ url, name, type });
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFile(id);
      notify('فایل حذف شد', 'info');
      refresh();
    } catch {
      notify('خطا در حذف فایل', 'error');
    }
  };

  const openCatModal = (file: FileMeta) => {
    setCatModalFile(file);
    setSelectedCat(file.categoryId ?? '');
  };

  const saveCategory = async () => {
    if (!catModalFile) return;
    try {
      await setFileCategory(catModalFile.id, selectedCat || null);
      notify('دسته‌بندی فایل به‌روزرسانی شد');
      setCatModalFile(null);
      refresh();
    } catch {
      notify('خطا در ذخیره‌سازی', 'error');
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
      <div>
        <h2 className="text-xl font-bold text-slate-800">مدیریت اسناد و فایل‌ها</h2>
        <p className="mt-1 text-sm text-slate-500">
          فایل‌های خود را دسته‌بندی و مدیریت کنید
        </p>
      </div>

      <CategoryBar
        scope={scope}
        categories={categories}
        setCategories={setCategories}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        counts={counts()}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragging(false);
        }}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
          dragging
            ? 'border-emerald-400 bg-emerald-50/60 scale-[1.01]'
            : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) storeFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 p-4">
          <UploadCloud className={`h-8 w-8 text-emerald-500 transition-transform ${dragging ? 'scale-110' : ''}`} />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-700">
          فایل‌ها را اینجا رها کنید یا برای انتخاب کلیک کنید
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {activeCategory !== 'all' && activeCategory !== 'none'
            ? `فایل‌ها در دسته‌بندی «${catName(activeCategory)?.name ?? ''}» ذخیره می‌شوند`
            : 'پشتیبانی از چندین فایل به صورت همزمان'}
        </p>
      </div>

      {files.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در فایل‌ها..."
            className="input-field pr-12"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        files.length === 0 ? null : (
          <div className="glass-card py-12 text-center">
            <FolderOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">فایلی در این دسته‌بندی یافت نشد</p>
          </div>
        )
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                  <th className="px-4 py-3 font-semibold">نام فایل</th>
                  <th className="px-4 py-3 font-semibold">دسته‌بندی</th>
                  <th className="px-4 py-3 font-semibold">حجم</th>
                  <th className="px-4 py-3 font-semibold">تاریخ آپلود</th>
                  <th className="px-4 py-3 text-center font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((file) => {
                  const cat = catName(file.categoryId);
                  return (
                    <tr
                      key={file.id}
                      className="border-b border-slate-50 transition-colors last:border-0 hover:bg-emerald-50/30"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <FileIcon type={file.type} />
                          <span className="max-w-[200px] truncate font-medium text-slate-700" title={file.name}>
                            {file.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {cat ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${colorClasses(cat.color).badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${colorClasses(cat.color).dot}`} />
                            {cat.name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatBytes(file.size)}</td>
                      <td className="px-4 py-3 text-slate-500">{formatPersianDate(file.uploadedAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openCatModal(file)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-emerald-600"
                            aria-label="دسته‌بندی"
                            title="دسته‌بندی"
                          >
                            <FolderOpen className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handlePreview(file.id, file.name, file.type)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-emerald-100 hover:text-emerald-600"
                            aria-label="پیش‌نمایش"
                            title="پیش‌نمایش"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDownload(file.id, file.name)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-sky-100 hover:text-sky-600"
                            aria-label="دانلود"
                            title="دانلود"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(file.id)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-500"
                            aria-label="حذف"
                            title="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {files.length > 0 && (
        <p className="text-center text-xs text-slate-400">
          مجموع {toPersianDigits(files.length)} فایل ذخیره شده
        </p>
      )}

      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.name ?? ''} maxWidth="max-w-3xl">
        {preview && <PreviewContent url={preview.url} type={preview.type} />}
      </Modal>

      {/* Category assignment modal */}
      <Modal
        open={!!catModalFile}
        onClose={() => setCatModalFile(null)}
        title="انتخاب دسته‌بندی فایل"
        maxWidth="max-w-sm"
      >
        {catModalFile && (
          <div className="space-y-4">
            <p className="truncate text-sm text-slate-500">
              فایل: <span className="font-medium text-slate-700">{catModalFile.name}</span>
            </p>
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
              <button onClick={() => setCatModalFile(null)} className="btn-ghost">
                انصراف
              </button>
              <button onClick={saveCategory} className="btn-primary">
                ذخیره
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function PreviewContent({ url, type }: { url: string; type: string }) {
  if (type.startsWith('image/')) {
    return (
      <div className="flex items-center justify-center">
        <img src={url} alt="پیش‌نمایش" className="max-h-[70vh] rounded-xl object-contain" />
      </div>
    );
  }
  if (type.startsWith('video/')) {
    return (
      <div className="flex items-center justify-center">
        <video src={url} controls className="max-h-[70vh] rounded-xl" />
      </div>
    );
  }
  if (type.startsWith('audio/')) {
    return (
      <div className="rounded-xl bg-slate-50 p-6">
        <audio src={url} controls className="w-full" />
      </div>
    );
  }
  if (type === 'application/pdf' || type.startsWith('text/')) {
    return (
      <iframe src={url} title="پیش‌نمایش" className="h-[70vh] w-full rounded-xl border border-slate-200" />
    );
  }
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <File className="h-12 w-12 text-slate-300" />
      <p className="mt-3 text-sm text-slate-500">پیش‌نمایش برای این نوع فایل پشتیبانی نمی‌شود</p>
      <a
        href={url}
        download
        className="btn-primary mt-4"
        onClick={(e) => e.stopPropagation()}
      >
        <Download className="h-4 w-4" />
        دانلود فایل
      </a>
    </div>
  );
}

function FileIcon({ type }: { type: string }) {
  if (type.startsWith('image/')) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50">
        <ImageIcon className="h-5 w-5 text-amber-500" />
      </div>
    );
  }
  if (type.startsWith('video/') || type.startsWith('audio/')) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50">
        <FileText className="h-5 w-5 text-sky-500" />
      </div>
    );
  }
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50">
      <File className="h-5 w-5 text-emerald-500" />
    </div>
  );
}
