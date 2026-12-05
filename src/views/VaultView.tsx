import { useMemo, useState } from 'react';
import {
  Lock,
  Plus,
  KeyRound,
  StickyNote,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Pencil,
  ShieldCheck,
  Search,
  LogOut,
} from 'lucide-react';
import type { VaultEntry, Category } from '@/lib/types';
import { loadJSON, saveJSON, uid } from '@/lib/storage';
import { encrypt, decrypt, setMasterPassword, verifyMasterPassword, hasMasterPassword } from '@/lib/crypto';
import { toPersianDigits, formatPersianDate } from '@/lib/format';
import { loadCategories, colorClasses } from '@/lib/categories';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';
import { CategoryBar } from '@/components/CategoryBar';

const STORAGE_KEY = 'vault_entries';
const CAT_KEY = 'vault_categories';

type Tab = 'password' | 'note';

export function VaultView() {
  const { notify } = useToast();
  const [unlocked, setUnlocked] = useState(false);
  const [masterPwd, setMasterPwd] = useState('');
  const [setupMode, setSetupMode] = useState(!hasMasterPassword());
  const [confirmPwd, setConfirmPwd] = useState('');
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('password');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [categories, setCategories] = useState<Category[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaultEntry | null>(null);

  // form fields (plaintext while editing)
  const [fTitle, setFTitle] = useState('');
  const [fUsername, setFUsername] = useState('');
  const [fPassword, setFPassword] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fType, setFType] = useState<Tab>('password');
  const [fCategory, setFCategory] = useState('');

  const categoryCounts = useMemo(() => {
    const c: Record<string, number> = { all: 0, none: 0 };
    for (const cat of categories) c[cat.id] = 0;
    for (const e of entries) {
      if (e.entry_type !== activeTab) continue;
      c.all++;
      if (e.category_id && c[e.category_id] !== undefined) c[e.category_id]++;
      else if (!e.category_id) c.none++;
    }
    return c;
  }, [entries, categories, activeTab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (e.entry_type !== activeTab) return false;
      if (activeCategory === 'all') {
        // ok
      } else if (activeCategory === 'none') {
        if (e.category_id) return false;
      } else {
        if (e.category_id !== activeCategory) return false;
      }
      if (q && !e.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [entries, query, activeTab, activeCategory]);

  const handleSetup = () => {
    if (masterPwd.length < 4) {
      notify('رمز عبور اصلی باید حداقل ۴ کاراکتر باشد', 'error');
      return;
    }
    if (masterPwd !== confirmPwd) {
      notify('رمز عبور و تکرار آن یکسان نیستند', 'error');
      return;
    }
    setMasterPassword(masterPwd);
    setSetupMode(false);
    setUnlocked(true);
    setEntries(loadJSON<VaultEntry[]>(STORAGE_KEY, []));
    setCategories(loadCategories(CAT_KEY));
    setMasterPwd('');
    setConfirmPwd('');
    notify('صندوقچه امن ایجاد شد');
  };

  const handleUnlock = () => {
    if (verifyMasterPassword(masterPwd)) {
      setUnlocked(true);
      setEntries(loadJSON<VaultEntry[]>(STORAGE_KEY, []));
      setCategories(loadCategories(CAT_KEY));
      setMasterPwd('');
      notify('صندوقچه باز شد');
    } else {
      notify('رمز عبور اصلی نادرست است', 'error');
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setEntries([]);
    setMasterPwd('');
    notify('صندوقچه قفل شد', 'info');
  };

  const persist = (next: VaultEntry[]) => {
    setEntries(next);
    saveJSON(STORAGE_KEY, next);
  };

  const openAdd = () => {
    setEditing(null);
    setFTitle('');
    setFUsername('');
    setFPassword('');
    setFNotes('');
    setFType(activeTab);
    setFCategory(activeCategory !== 'all' && activeCategory !== 'none' ? activeCategory : '');
    setModalOpen(true);
  };

  const openEdit = (entry: VaultEntry) => {
    setEditing(entry);
    setFType(entry.entry_type);
    setFTitle(entry.title);
    setFCategory(entry.category_id ?? '');
    try {
      setFUsername(entry.entry_type === 'password' ? decrypt(entry.username_enc, masterPwd) : '');
      setFPassword(entry.entry_type === 'password' ? decrypt(entry.password_enc, masterPwd) : '');
      setFNotes(entry.notes_enc ? decrypt(entry.notes_enc, masterPwd) : '');
    } catch {
      notify('خطا در بازگشایی رمز', 'error');
    }
    setModalOpen(true);
  };

  const save = () => {
    const cleanTitle = fTitle.trim();
    if (!cleanTitle) {
      notify('عنوان الزامی است', 'error');
      return;
    }
    const now = Date.now();
    if (editing) {
      persist(
        entries.map((e) =>
          e.id === editing.id
            ? {
                ...e,
                title: cleanTitle,
                entry_type: fType,
                username_enc: fType === 'password' ? encrypt(fUsername, masterPwd) : '',
                password_enc: fType === 'password' ? encrypt(fPassword, masterPwd) : '',
                notes_enc: encrypt(fNotes, masterPwd),
                category_id: fCategory || null,
                updated_at: new Date(now).toISOString(),
              }
            : e
        )
      );
      notify('تغییرات ذخیره شد');
    } else {
      const entry: VaultEntry = {
        id: uid(),
        title: cleanTitle,
        entry_type: fType,
        username_enc: fType === 'password' ? encrypt(fUsername, masterPwd) : '',
        password_enc: fType === 'password' ? encrypt(fPassword, masterPwd) : '',
        notes_enc: encrypt(fNotes, masterPwd),
        category_id: fCategory || null,
        created_at: new Date(now).toISOString(),
        updated_at: new Date(now).toISOString(),
      };
      persist([entry, ...entries]);
      notify('مورد جدید به صندوقچه اضافه شد');
    }
    setModalOpen(false);
  };

  const remove = (id: string) => {
    persist(entries.filter((e) => e.id !== id));
    notify('مورد حذف شد', 'info');
  };

  if (!unlocked) {
    return (
      <LockScreen
        setupMode={setupMode}
        masterPwd={masterPwd}
        confirmPwd={confirmPwd}
        setMasterPwd={setMasterPwd}
        setConfirmPwd={setConfirmPwd}
        onSetup={handleSetup}
        onUnlock={handleUnlock}
      />
    );
  }

  const passwordCount = entries.filter((e) => e.entry_type === 'password').length;
  const noteCount = entries.filter((e) => e.entry_type === 'note').length;

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-800">صندوقچه امن</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            یادداشت‌ها و رمزهای عبور شما با رمزگذاری AES محافظت می‌شوند
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" />
            افزودن مورد جدید
          </button>
          <button onClick={handleLock} className="btn-ghost">
            <LogOut className="h-4 w-4" />
            قفل
          </button>
        </div>
      </div>

      <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
        <TabButton active={activeTab === 'password'} onClick={() => setActiveTab('password')} count={passwordCount}>
          <KeyRound className="h-4 w-4" />
          رمزهای عبور
        </TabButton>
        <TabButton active={activeTab === 'note'} onClick={() => setActiveTab('note')} count={noteCount}>
          <StickyNote className="h-4 w-4" />
          یادداشت‌ها
        </TabButton>
      </div>

      <CategoryBar
        scope="vault"
        categories={categories}
        setCategories={setCategories}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        counts={categoryCounts}
      />

      <div className="relative">
        <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو..."
          className="input-field pr-12"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4">
            {activeTab === 'password' ? <KeyRound className="h-8 w-8 text-emerald-500" /> : <StickyNote className="h-8 w-8 text-emerald-500" />}
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-700">
            {entries.length > 0 ? 'موردی یافت نشد' : 'صندوقچه خالی است'}
          </h3>
          <p className="mt-1 max-w-xs text-sm text-slate-500">
            {activeTab === 'password'
              ? 'رمزهای عبور محرمانه خود را به صورت رمزگذاری شده ذخیره کنید'
              : 'یادداشت‌های محرمانه خود را امن نگه دارید'}
          </p>
          <button onClick={openAdd} className="btn-primary mt-5">
            <Plus className="h-4 w-4" />
            افزودن اولین مورد
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <VaultCard
              key={entry.id}
              entry={entry}
              masterPwd={masterPwd}
              category={categories.find((c) => c.id === entry.category_id) ?? null}
              onEdit={() => openEdit(entry)}
              onDelete={() => remove(entry.id)}
              onCopy={(text, label) => {
                navigator.clipboard.writeText(text);
                notify(`${label} کپی شد`);
              }}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش مورد' : 'افزودن مورد جدید'}
      >
        <div className="space-y-4">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            <TabButton active={fType === 'password'} onClick={() => setFType('password')} count={undefined}>
              <KeyRound className="h-4 w-4" />
              رمز عبور
            </TabButton>
            <TabButton active={fType === 'note'} onClick={() => setFType('note')} count={undefined}>
              <StickyNote className="h-4 w-4" />
              یادداشت
            </TabButton>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">عنوان</label>
            <input
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              placeholder={fType === 'password' ? 'مثلاً: ایمیل کاری' : 'مثلاً: یادداشت مالی'}
              className="input-field"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">دسته‌بندی</label>
            <select
              value={fCategory}
              onChange={(e) => setFCategory(e.target.value)}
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

          {fType === 'password' && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">نام کاربری</label>
                <input
                  value={fUsername}
                  onChange={(e) => setFUsername(e.target.value)}
                  placeholder="نام کاربری یا ایمیل"
                  className="input-field"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">رمز عبور</label>
                <input
                  value={fPassword}
                  onChange={(e) => setFPassword(e.target.value)}
                  placeholder="رمز عبور"
                  className="input-field"
                  dir="ltr"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {fType === 'password' ? 'یادداشت (اختیاری)' : 'متن یادداشت'}
            </label>
            <textarea
              value={fNotes}
              onChange={(e) => setFNotes(e.target.value)}
              placeholder="توضیحات یا متن محرمانه..."
              rows={4}
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              انصراف
            </button>
            <button onClick={save} className="btn-primary">
              ذخیره تغییرات
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
        active ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      {children}
      {count !== undefined && (
        <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
          {toPersianDigits(count)}
        </span>
      )}
    </button>
  );
}

function VaultCard({
  entry,
  masterPwd,
  category,
  onEdit,
  onDelete,
  onCopy,
}: {
  entry: VaultEntry;
  masterPwd: string;
  category: Category | null;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: (text: string, label: string) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  let username = '';
  let password = '';
  let notes = '';
  try {
    username = entry.username_enc ? decrypt(entry.username_enc, masterPwd) : '';
    password = entry.password_enc ? decrypt(entry.password_enc, masterPwd) : '';
    notes = entry.notes_enc ? decrypt(entry.notes_enc, masterPwd) : '';
  } catch {
    /* ignore */
  }

  const masked = '•'.repeat(10);

  return (
    <div className="glass-card p-4 transition-all hover:shadow-glow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="icon-badge h-10 w-10 shrink-0 rounded-xl bg-emerald-50 p-2.5">
            {entry.entry_type === 'password' ? (
              <KeyRound className="h-5 w-5 text-emerald-600" />
            ) : (
              <StickyNote className="h-5 w-5 text-emerald-600" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-slate-800">{entry.title}</h3>
            <div className="mt-0.5 flex items-center gap-2">
              <p className="text-xs text-slate-400">{formatPersianDate(entry.updated_at)}</p>
              {category && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${colorClasses(category.color).badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${colorClasses(category.color).dot}`} />
                  {category.name}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onEdit}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-600"
            aria-label="ویرایش"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-500 hover:border-red-200"
            aria-label="حذف"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {entry.entry_type === 'password' && (
        <div className="mt-3 space-y-2">
          {username && (
            <FieldRow label="نام کاربری" value={username} onCopy={() => onCopy(username, 'نام کاربری')} dir="ltr" />
          )}
          <FieldRow
            label="رمز عبور"
            value={revealed ? password : masked}
            onCopy={() => onCopy(password, 'رمز عبور')}
            dir="ltr"
            onToggleReveal={() => setRevealed((r) => !r)}
            revealed={revealed}
          />
        </div>
      )}

      {notes && (
        <div className="mt-3">
          {entry.entry_type === 'note' || expanded ? (
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{notes}</p>
          ) : (
            <button
              onClick={() => setExpanded(true)}
              className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
            >
              نمایش یادداشت
            </button>
          )}
          {expanded && entry.entry_type === 'password' && (
            <button
              onClick={() => setExpanded(false)}
              className="mt-1 text-xs font-medium text-slate-400 hover:text-slate-600"
            >
              مخفی کردن یادداشت
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FieldRow({
  label,
  value,
  onCopy,
  dir,
  onToggleReveal,
  revealed,
}: {
  label: string;
  value: string;
  onCopy: () => void;
  dir?: 'ltr' | 'rtl';
  onToggleReveal?: () => void;
  revealed?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
      <span className="w-24 shrink-0 text-xs font-medium text-slate-500">{label}</span>
      <span className="min-w-0 flex-1 truncate text-sm text-slate-700" dir={dir}>
        {value}
      </span>
      <div className="flex shrink-0 items-center gap-1">
        {onToggleReveal && (
          <button
            onClick={onToggleReveal}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
            aria-label={revealed ? 'مخفی کردن' : 'نمایش'}
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
        <button
          onClick={onCopy}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-emerald-600"
          aria-label="کپی"
        >
          <Copy className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function LockScreen({
  setupMode,
  masterPwd,
  confirmPwd,
  setMasterPwd,
  setConfirmPwd,
  onSetup,
  onUnlock,
}: {
  setupMode: boolean;
  masterPwd: string;
  confirmPwd: string;
  setMasterPwd: (v: string) => void;
  setConfirmPwd: (v: string) => void;
  onSetup: () => void;
  onUnlock: () => void;
}) {
  return (
    <div className="animate-fade-in flex min-h-[60vh] items-center justify-center">
      <div className="glass-card w-full max-w-md p-8">
        <div className="flex flex-col items-center text-center">
          <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4 ring-8 ring-emerald-50/50">
            <Lock className="h-8 w-8 text-emerald-600" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-slate-800">
            {setupMode ? 'ایجاد صندوقچه امن' : 'ورود به صندوقچه'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {setupMode
              ? 'یک رمز عبور اصلی انتخاب کنید تا با آن یادداشت‌ها و رمزهایتان رمزگذاری شوند'
              : 'برای دسترسی به یادداشت‌ها و رمزهای عبور، رمز عبور اصلی را وارد کنید'}
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">رمز عبور اصلی</label>
            <input
              type="password"
              value={masterPwd}
              onChange={(e) => setMasterPwd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (setupMode ? onSetup : onUnlock)();
              }}
              placeholder="رمز عبور اصلی"
              className="input-field"
              dir="ltr"
              autoFocus
            />
          </div>

          {setupMode && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">تکرار رمز عبور اصلی</label>
              <input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSetup();
                }}
                placeholder="تکرار رمز عبور اصلی"
                className="input-field"
                dir="ltr"
              />
            </div>
          )}

          <div className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-700">
            {setupMode
              ? 'هشدار: رمز عبور اصلی قابل بازیابی نیست. آن را در جای امنی نگه دارید، چون بدون آن دسترسی به اطلاعات صندوقچه غیرممکن خواهد بود.'
              : 'رمز عبور اصلی هرگز ذخیره نمی‌شود و فقط در مرورگر شما برای رمزگشایی استفاده می‌شود.'}
          </div>

          <button onClick={setupMode ? onSetup : onUnlock} className="btn-primary w-full">
            {setupMode ? 'ایجاد صندوقچه' : 'باز کردن صندوقچه'}
          </button>
        </div>
      </div>
    </div>
  );
}
