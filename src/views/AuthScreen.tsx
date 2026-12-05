import { useState } from 'react';
import { ShieldCheck, Mail, Lock, Loader2, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { notify } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      notify('ایمیل و رمز عبور الزامی است', 'error');
      return;
    }
    setLoading(true);
    const result = mode === 'signin' ? await signIn(cleanEmail, password) : await signUp(cleanEmail, password);
    setLoading(false);

    if (result.error) {
      notify(translateError(result.error), 'error');
      return;
    }
    if (mode === 'signup') {
      notify('حساب کاربری ایجاد شد. وارد شوید.');
      setMode('signin');
      setPassword('');
    } else {
      notify('خوش آمدید');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-xl shadow-emerald-500/20">
            <ShieldCheck className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-800">هاب شخصی و صندوقچه امن</h1>
          <p className="mt-1 text-sm text-slate-500">اطلاعات و اسناد شما در فضای امن ابری</p>
        </div>

        <div className="glass-card p-7">
          {/* Tab switcher */}
          <div className="mb-6 flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setMode('signin')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
                mode === 'signin' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <LogIn className="h-4 w-4" />
              ورود
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
                mode === 'signup' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              ثبت‌نام
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">ایمیل</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="input-field pr-12"
                  dir="ltr"
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">رمز عبور</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pr-12"
                  dir="ltr"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'signin' ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {mode === 'signin' ? 'ورود به حساب' : 'ایجاد حساب کاربری'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-slate-400">
            {mode === 'signin'
              ? 'اگر حساب کاربری ندارید، روی «ثبت‌نام» کلیک کنید'
              : 'با ثبت‌نام، یک حساب کاربری شخصی ایجاد می‌شود و اطلاعات شما فقط برای شما قابل دسترس خواهد بود'}
          </p>
        </div>
      </div>
    </div>
  );
}

function translateError(msg: string): string {
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login') || lower.includes('invalid credentials')) return 'ایمیل یا رمز عبور نادرست است';
  if (lower.includes('user already') || lower.includes('already registered')) return 'این ایمیل قبلاً ثبت شده است';
  if (lower.includes('email not confirmed')) return 'ایمیل تایید نشده است';
  if (lower.includes('password should be')) return 'رمز عبور باید حداقل ۶ کاراکتر باشد';
  if (lower.includes('unable to send')) return 'ارسال ایمیل ناموفق بود';
  if (lower.includes('network') || lower.includes('fetch')) return 'خطای شبکه — اتصال اینترنت را بررسی کنید';
  return 'خطایی رخ داد. دوباره تلاش کنید';
}
