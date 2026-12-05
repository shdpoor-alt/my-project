import { useState } from 'react';
import { Link2, Lock, FolderOpen, ShieldCheck, Menu, X, Cake, Loader2, LogOut, Users, MapPin } from 'lucide-react';
import type { ViewKey } from '@/lib/types';
import { ToastProvider } from '@/components/Toast';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AuthScreen } from '@/views/AuthScreen';
import { QuickLinksView } from '@/views/QuickLinksView';
import { VaultView } from '@/views/VaultView';
import { DocumentsView } from '@/views/DocumentsView';
import { BirthdaysView } from '@/views/BirthdaysView';
import { ContactsView } from '@/views/ContactsView';
import { AddressesView } from '@/views/AddressesView';

const NAV_ITEMS: { key: ViewKey; label: string; icon: typeof Link2; desc: string }[] = [
  { key: 'links', label: 'دسترسی سریع', icon: Link2, desc: 'لینک سایت‌ها و برنامه‌ها' },
  { key: 'vault', label: 'صندوقچه امن', icon: Lock, desc: 'یادداشت‌ها و رمزهای عبور' },
  { key: 'files', label: 'اسناد و فایل‌ها', icon: FolderOpen, desc: 'ذخیره‌سازی فایل‌ها' },
  { key: 'birthdays', label: 'تقویم تولدها', icon: Cake, desc: 'ثبت و یادآوری تولدها' },
  { key: 'contacts', label: 'دفتر تلفن', icon: Users, desc: 'مدیریت مخاطبین' },
  { key: 'addresses', label: 'آدرس‌ها', icon: MapPin, desc: 'مدیریت و مسیریابی آدرس‌ها' },
];

function AppContent() {
  const [view, setView] = useState<ViewKey>('links');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((n) => n.key === view)!;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/40">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur-lg lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="font-bold text-slate-800">هاب شخصی</span>
        </div>
        <button
          onClick={() => setSidebarOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="منو"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 right-0 z-40 w-72 transform border-l border-slate-100 bg-white/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="flex h-full flex-col">
            {/* Logo */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg shadow-emerald-500/20">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-base font-extrabold text-slate-800">هاب شخصی</h1>
                  <p className="text-xs text-slate-400">و صندوقچه امن</p>
                </div>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
                aria-label="بستن منو"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Nav */}
            <nav className="flex-1 space-y-1.5 p-4">
              <p className="px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                منو اصلی
              </p>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setView(item.key);
                      setSidebarOpen(false);
                    }}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-right transition-all ${
                      active
                        ? 'bg-emerald-50 text-emerald-700 shadow-sm ring-1 ring-emerald-100'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className={`block text-xs ${active ? 'text-emerald-500' : 'text-slate-400'}`}>
                        {item.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Footer */}
            <div className="border-t border-slate-100 p-4">
              <div className="mb-3 rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/50 p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold text-emerald-700">حریم خصوصی شما محفوظ است</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-600/80">
                  تمام اطلاعات شما به صورت امن در فضای ابری ذخیره می‌شوند
                </p>
              </div>
              <SignOutButton />
            </div>
          </div>
        </aside>

        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main content */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {/* Desktop header */}
            <div className="mb-6 hidden items-center gap-2 lg:flex">
              <activeItem.icon className="h-5 w-5 text-emerald-600" />
              <h2 className="text-sm font-semibold text-slate-400">
                هاب شخصی <span className="mx-1 text-slate-300">›</span>{' '}
                <span className="text-slate-600">{activeItem.label}</span>
              </h2>
            </div>

            {view === 'links' && <QuickLinksView />}
            {view === 'vault' && <VaultView />}
            {view === 'files' && <DocumentsView />}
            {view === 'birthdays' && <BirthdaysView />}
            {view === 'contacts' && <ContactsView />}
            {view === 'addresses' && <AddressesView />}
          </div>
        </main>
      </div>
    </div>
  );
}

function SignOutButton() {
  const { signOut, user } = useAuth();
  if (!user) return null;
  return (
    <button
      onClick={() => signOut()}
      className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
    >
      <LogOut className="h-4 w-4" />
      خروج از حساب کاربری
    </button>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRoot />
      </AuthProvider>
    </ToastProvider>
  );
}

function AppRoot() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-emerald-50/40">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return <AppContent />;
}
