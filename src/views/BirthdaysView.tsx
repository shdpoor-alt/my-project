import { useEffect, useMemo, useState } from 'react';
import {
  Cake,
  Plus,
  Pencil,
  Trash2,
  Search,
  Bell,
  CalendarDays,
  Heart,
  Users,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Gift,
  Send,
  Mail,
  MessageSquare,
  MessageCircle,
  Copy,
  Check,
} from 'lucide-react';
import type { Birthday } from '@/lib/types';
import { fetchBirthdays, createBirthday, updateBirthday, deleteBirthday } from '@/lib/api';
import { toPersianDigits } from '@/lib/format';
import { useToast } from '@/components/Toast';
import { Modal } from '@/components/Modal';

const PERSIAN_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

const WEEK_DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

function toJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return [jy, jm, jd];
}

function toGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  let gy = jy <= 979 ? 621 : 1600;
  jy -= jy <= 979 ? 0 : 979;
  let days =
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 + Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 + Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
  ];
  let gm = 0;
  for (gm = 0; gm < 13 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
  return [gy, gm, gd];
}

function jalaliToGregorianString(jy: number, jm: number, jd: number): string {
  const [gy, gm, gd] = toGregorian(jy, jm, jd);
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}

function gregorianToJalaliParts(dateStr: string): [number, number, number] {
  const d = new Date(dateStr + 'T00:00:00');
  return toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function gregorianToJalaliString(dateStr: string): string {
  const [jy, jm, jd] = gregorianToJalaliParts(dateStr);
  return `${toPersianDigits(jy)}/${toPersianDigits(jm).padStart(2, '۰')}/${toPersianDigits(jd).padStart(2, '۰')}`;
}

function getMonthDayKey(birthDate: string): { month: number; day: number } {
  const [, jm, jd] = gregorianToJalaliParts(birthDate);
  return { month: jm, day: jd };
}

function getAge(birthDate: string): number {
  const d = new Date(birthDate + 'T00:00:00');
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

function getNextBirthdayInfo(birthDate: string): { daysUntil: number; turningAge: number; isToday: boolean } {
  const now = new Date();
  const bd = new Date(birthDate + 'T00:00:00');
  const thisYear = new Date(now.getFullYear(), bd.getMonth(), bd.getDate());
  let next = thisYear;
  if (thisYear < now) {
    next = new Date(now.getFullYear() + 1, bd.getMonth(), bd.getDate());
  }
  const diffMs = next.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0);
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const turningAge = getAge(birthDate) + (thisYear < now ? 1 : 0);
  const isToday = daysUntil === 0;
  return { daysUntil, turningAge, isToday };
}

function jalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const isLeap = (((((jy - 474) % 2820) + 474 + 38) * 682) % 2816) < 682;
  return isLeap ? 30 : 29;
}

function getJalaliToday(): [number, number, number] {
  const now = new Date();
  return toJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function firstDayOfWeekJalali(jy: number, jm: number): number {
  const [gy, gm, gd] = toGregorian(jy, jm, 1);
  const d = new Date(gy, gm - 1, gd);
  const jsDay = d.getDay();
  return (jsDay + 1) % 7;
}

const JALALI_YEAR_MIN = 1300;
const JALALI_YEAR_MAX = 1420;

interface BirthdayForm {
  name: string;
  birth_date: string;
  relationship: string;
  notes: string;
  remind_days_before: number;
  email: string;
  phone: string;
  // Jalali date parts for the picker UI
  jy: number;
  jm: number;
  jd: number;
}

function emptyForm(): BirthdayForm {
  const [jy, jm, jd] = getJalaliToday();
  return {
    name: '',
    birth_date: '',
    relationship: '',
    notes: '',
    remind_days_before: 3,
    email: '',
    phone: '',
    jy,
    jm,
    jd,
  };
}

function jalaliToPersianString(jy: number, jm: number, jd: number): string {
  return `${toPersianDigits(jy)} ${PERSIAN_MONTHS[jm - 1]} ${toPersianDigits(jd)}`;
}

function defaultGreeting(name: string, turningAge: number): string {
  return `عزیزم ${name}، تولدت مبارک! 🎂🎉 امیدوارم ${toPersianDigits(turningAge)} سالگی پر از شادی، سلامتی و موفقیت برات باشه. هر روزت بهاری باشه و لبخند از رو لبت پاک نشه. دوستت دارم! ❤️`;
}

export function BirthdaysView() {
  const { notify } = useToast();
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Birthday | null>(null);
  const [form, setForm] = useState<BirthdayForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [calYear, setCalYear] = useState(() => getJalaliToday()[0]);
  const [calMonth, setCalMonth] = useState(() => getJalaliToday()[1]);

  // Greeting modal state
  const [greetingOpen, setGreetingOpen] = useState(false);
  const [greetingBirthday, setGreetingBirthday] = useState<Birthday | null>(null);
  const [greetingText, setGreetingText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadBirthdays();
  }, []);

  const loadBirthdays = async () => {
    setLoading(true);
    try {
      setBirthdays(await fetchBirthdays());
    } catch {
      notify('خطا در بارگذاری تولدها', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return birthdays;
    return birthdays.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.relationship ?? '').toLowerCase().includes(q)
    );
  }, [birthdays, query]);

  const upcoming = useMemo(() => {
    return [...birthdays]
      .map((b) => ({ b, info: getNextBirthdayInfo(b.birth_date) }))
      .sort((a, z) => a.info.daysUntil - z.info.daysUntil);
  }, [birthdays]);

  const reminderList = useMemo(() => {
    return upcoming.filter(({ b, info }) => info.daysUntil <= (b.remind_days_before || 0));
  }, [upcoming]);

  const birthdaysByMonthDay = useMemo(() => {
    const map: Record<string, Birthday[]> = {};
    for (const b of birthdays) {
      const { month, day } = getMonthDayKey(b.birth_date);
      const key = `${month}-${day}`;
      if (!map[key]) map[key] = [];
      map[key].push(b);
    }
    return map;
  }, [birthdays]);

  const [todayJy, todayJm, todayJd] = getJalaliToday();
  const monthDays = jalaliMonthDays(calYear, calMonth);
  const firstOffset = firstDayOfWeekJalali(calYear, calMonth);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (b: Birthday) => {
    setEditing(b);
    const [jy, jm, jd] = gregorianToJalaliParts(b.birth_date);
    setForm({
      name: b.name,
      birth_date: b.birth_date,
      relationship: b.relationship ?? '',
      notes: b.notes ?? '',
      remind_days_before: b.remind_days_before,
      email: b.email ?? '',
      phone: b.phone ?? '',
      jy,
      jm,
      jd,
    });
    setModalOpen(true);
  };

  const updateJalaliDate = (jy: number, jm: number, jd: number) => {
    const birthDate = jalaliToGregorianString(jy, jm, jd);
    setForm((prev) => ({ ...prev, jy, jm, jd, birth_date: birthDate }));
  };

  const save = async () => {
    const name = form.name.trim();
    if (!name) {
      notify('نام الزامی است', 'error');
      return;
    }
    if (!form.birth_date) {
      notify('تاریخ تولد الزامی است', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateBirthday(editing.id, {
          name,
          birth_date: form.birth_date,
          relationship: form.relationship.trim() || null,
          notes: form.notes.trim() || null,
          remind_days_before: form.remind_days_before,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
        });
        notify('تغییرات ذخیره شد');
      } else {
        const created = await createBirthday({
          name,
          birth_date: form.birth_date,
          relationship: form.relationship.trim() || null,
          notes: form.notes.trim() || null,
          remind_days_before: form.remind_days_before,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
        });
        setBirthdays([created, ...birthdays]);
        notify('تولد جدید ثبت شد');
      }
      setModalOpen(false);
      await loadBirthdays();
    } catch {
      notify('خطا در ذخیره‌سازی', 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteBirthday(id);
      setBirthdays(birthdays.filter((b) => b.id !== id));
      notify('تولد حذف شد', 'info');
    } catch {
      notify('خطا در حذف', 'error');
    }
  };

  const openGreeting = (b: Birthday) => {
    setGreetingBirthday(b);
    const info = getNextBirthdayInfo(b.birth_date);
    setGreetingText(defaultGreeting(b.name, info.turningAge));
    setGreetingOpen(true);
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      notify('پیام کپی شد', 'success');
    } catch {
      notify('خطا در کپی پیام', 'error');
    }
  };

  const sendEmail = (b: Birthday, message: string) => {
    if (!b.email) {
      notify('برای این شخص ایمیل ثبت نشده است', 'error');
      return;
    }
    const subject = 'تولدت مبارک! 🎂';
    const body = encodeURIComponent(message);
    const mailto = `mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${body}`;
    window.open(mailto, '_blank');
  };

  const sendSms = (b: Birthday, message: string) => {
    if (!b.phone) {
      notify('برای این شخص شماره موبایل ثبت نشده است', 'error');
      return;
    }
    const smsUrl = `sms:${b.phone}?body=${encodeURIComponent(message)}`;
    window.location.href = smsUrl;
  };

  const sendEitaa = (message: string) => {
    const eitaaUrl = `https://eitaa.com/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(message)}`;
    window.open(eitaaUrl, '_blank');
  };

  const sendBale = (message: string) => {
    const baleUrl = `https://bale.ai/share?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(message)}`;
    window.open(baleUrl, '_blank');
  };

  const prevMonth = () => {
    if (calMonth === 1) {
      setCalMonth(12);
      setCalYear(calYear - 1);
    } else {
      setCalMonth(calMonth - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 12) {
      setCalMonth(1);
      setCalYear(calYear + 1);
    } else {
      setCalMonth(calMonth + 1);
    }
  };

  const goToToday = () => {
    const [jy, jm] = getJalaliToday();
    setCalYear(jy);
    setCalMonth(jm);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Cake className="h-5 w-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-800">تقویم تولدها</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            تولد دوستان و آشنایان را ثبت کنید و یادآوری آن‌ها را دریافت کنید
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          ثبت تولد جدید
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      ) : (
        <>
          {/* Reminder banner */}
          {reminderList.length > 0 && (
            <div className="glass-card border-amber-200 bg-gradient-to-l from-amber-50 to-white p-4">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 animate-pulse-soft text-amber-500" />
                <h3 className="text-sm font-bold text-amber-800">
                  یادآوری تولدها ({toPersianDigits(reminderList.length)})
                </h3>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {reminderList.slice(0, 6).map(({ b, info }) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-amber-100"
                  >
                    <Gift className="h-4 w-4 text-amber-500" />
                    <div>
                      <span className="text-sm font-semibold text-slate-700">{b.name}</span>
                      <span className="mr-2 text-xs text-slate-400">
                        {info.isToday
                          ? 'امروز تولد است!'
                          : `${toPersianDigits(info.daysUntil)} روز دیگر`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Calendar */}
            <div className="lg:col-span-3">
              <div className="glass-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <button
                    onClick={prevMonth}
                    className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"
                    aria-label="مقبل"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="text-center">
                    <h3 className="text-base font-bold text-slate-800">
                      {PERSIAN_MONTHS[calMonth - 1]} {toPersianDigits(calYear)}
                    </h3>
                    <button
                      onClick={goToToday}
                      className="mt-0.5 text-xs font-medium text-emerald-600 hover:text-emerald-700"
                    >
                      امروز
                    </button>
                  </div>
                  <button
                    onClick={nextMonth}
                    className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"
                    aria-label="قبلی"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                </div>

                {/* Week day headers */}
                <div className="mb-2 grid grid-cols-7 gap-1">
                  {WEEK_DAYS.map((day) => (
                    <div key={day} className="py-1 text-center text-xs font-semibold text-slate-400">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: firstOffset }).map((_, i) => (
                    <div key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: monthDays }).map((_, i) => {
                    const day = i + 1;
                    const key = `${calMonth}-${day}`;
                    const dayBirthdays = birthdaysByMonthDay[key] ?? [];
                    const hasBirthday = dayBirthdays.length > 0;
                    const isToday =
                      calYear === todayJy && calMonth === todayJm && day === todayJd;
                    return (
                      <div
                        key={day}
                        className={`relative flex min-h-[64px] flex-col items-center rounded-xl border p-1.5 transition-all ${
                          isToday
                            ? 'border-emerald-400 bg-emerald-50'
                            : hasBirthday
                              ? 'border-amber-200 bg-amber-50/50 hover:bg-amber-50'
                              : 'border-transparent hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`text-xs font-semibold ${
                            isToday ? 'text-emerald-700' : hasBirthday ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {toPersianDigits(day)}
                        </span>
                        {hasBirthday && (
                          <div className="mt-1 flex flex-1 flex-col items-center justify-center">
                            <Cake
                              className={`h-4 w-4 ${isToday ? 'text-emerald-600' : 'text-amber-500'}`}
                            />
                            {dayBirthdays.length > 1 && (
                              <span className="text-[10px] font-bold text-amber-600">
                                {toPersianDigits(dayBirthdays.length)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Upcoming list */}
            <div className="lg:col-span-2">
              <div className="glass-card p-5">
                <div className="mb-4 flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 text-emerald-600" />
                  <h3 className="text-base font-bold text-slate-800">تولدهای پیش رو</h3>
                </div>
                {upcoming.length === 0 ? (
                  <div className="flex flex-col items-center py-10 text-center">
                    <Users className="h-10 w-10 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-400">هنوز تولدی ثبت نکرده‌اید</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[400px] overflow-y-auto pl-1">
                    {upcoming.slice(0, 12).map(({ b, info }) => (
                      <div
                        key={b.id}
                        className={`flex items-center gap-3 rounded-xl p-3 transition-all ${
                          info.isToday
                            ? 'bg-emerald-50 ring-1 ring-emerald-200'
                            : info.daysUntil <= (b.remind_days_before || 0)
                              ? 'bg-amber-50 ring-1 ring-amber-100'
                              : 'bg-slate-50'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            info.isToday
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-emerald-600 ring-1 ring-slate-100'
                          }`}
                        >
                          <Cake className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{b.name}</p>
                          <p className="text-xs text-slate-400">
                            {info.isToday
                              ? `امروز — ${toPersianDigits(info.turningAge)} ساله می‌شود`
                              : `${toPersianDigits(info.daysUntil)} روز دیگر — ${toPersianDigits(info.turningAge)} ساله`}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-slate-400">
                          {gregorianToJalaliString(b.birth_date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Search + full list */}
          <div className="relative">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در تولدها..."
              className="input-field pr-12"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="icon-badge h-16 w-16 rounded-2xl bg-emerald-50 p-4">
                <Heart className="h-8 w-8 text-emerald-500" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-700">
                {birthdays.length > 0 ? 'نتیجه‌ای یافت نشد' : 'هنوز تولدی ثبت نکرده‌اید'}
              </h3>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                تولد دوستان و عزیزانتان را ثبت کنید تا یادتان نرود
              </p>
              {birthdays.length === 0 && (
                <button onClick={openAdd} className="btn-primary mt-5">
                  <Plus className="h-4 w-4" />
                  ثبت اولین تولد
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((b) => {
                const info = getNextBirthdayInfo(b.birth_date);
                const age = getAge(b.birth_date);
                return (
                  <div
                    key={b.id}
                    className="group glass-card p-4 transition-all hover:shadow-glow hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="icon-badge h-11 w-11 shrink-0 rounded-xl bg-emerald-50 p-2.5">
                          <Cake className="h-6 w-6 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-slate-800">{b.name}</h3>
                          {b.relationship && (
                            <span className="mt-0.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                              {b.relationship}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => openGreeting(b)}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
                          aria-label="ارسال پیام تبریک"
                          title="ارسال پیام تبریک"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(b)}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-600"
                          aria-label="ویرایش"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => remove(b.id)}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-500 hover:border-red-200"
                          aria-label="حذف"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center gap-2 text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                        <span>{gregorianToJalaliString(b.birth_date)}</span>
                        <span className="text-slate-300">•</span>
                        <span>{toPersianDigits(age)} ساله</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {info.isToday ? (
                          <span className="flex items-center gap-1 font-semibold text-emerald-600">
                            <Gift className="h-3.5 w-3.5" />
                            امروز تولد است!
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-500">
                            <Bell className="h-3.5 w-3.5 text-amber-400" />
                            {toPersianDigits(info.daysUntil)} روز دیگر
                          </span>
                        )}
                        {b.remind_days_before > 0 && (
                          <span className="text-slate-400">
                            (یادآوری {toPersianDigits(b.remind_days_before)} روز قبل)
                          </span>
                        )}
                      </div>
                      {(b.email || b.phone) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {b.email && (
                            <span className="flex items-center gap-1 rounded-md bg-sky-50 px-1.5 py-0.5 text-[11px] text-sky-600">
                              <Mail className="h-3 w-3" />
                              {b.email}
                            </span>
                          )}
                          {b.phone && (
                            <span className="flex items-center gap-1 rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] text-violet-600" dir="ltr">
                              <MessageSquare className="h-3 w-3" />
                              {b.phone}
                            </span>
                          )}
                        </div>
                      )}
                      {b.notes && (
                        <p className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-500">{b.notes}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {birthdays.length > 0 && (
            <p className="text-center text-xs text-slate-400">
              مجموع {toPersianDigits(birthdays.length)} تولد ثبت شده
            </p>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش تولد' : 'ثبت تولد جدید'}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">نام</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="نام شخص"
              className="input-field"
              autoFocus
            />
          </div>

          {/* Jalali date picker */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">تاریخ تولد (شمسی)</label>
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              <select
                value={form.jy}
                onChange={(e) => updateJalaliDate(Number(e.target.value), form.jm, form.jd)}
                className="input-field appearance-none text-center"
              >
                {Array.from({ length: JALALI_YEAR_MAX - JALALI_YEAR_MIN + 1 }).map((_, i) => {
                  const y = JALALI_YEAR_MIN + i;
                  return (
                    <option key={y} value={y}>
                      {toPersianDigits(y)}
                    </option>
                  );
                })}
              </select>
              <select
                value={form.jm}
                onChange={(e) => updateJalaliDate(form.jy, Number(e.target.value), form.jd)}
                className="input-field appearance-none text-center"
              >
                {PERSIAN_MONTHS.map((m, i) => (
                  <option key={i + 1} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={form.jd}
                onChange={(e) => updateJalaliDate(form.jy, form.jm, Number(e.target.value))}
                className="input-field appearance-none text-center"
              >
                {Array.from({ length: jalaliMonthDays(form.jy, form.jm) }).map((_, i) => {
                  const d = i + 1;
                  return (
                    <option key={d} value={d}>
                      {toPersianDigits(d)}
                    </option>
                  );
                })}
              </select>
            </div>
            {form.birth_date && (
              <p className="mt-1.5 text-xs text-slate-400">
                {jalaliToPersianString(form.jy, form.jm, form.jd)}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">نسبت (اختیاری)</label>
            <input
              value={form.relationship}
              onChange={(e) => setForm({ ...form, relationship: e.target.value })}
              placeholder="مثلاً: دوست، همکار، خانواده"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              یادآوری چند روز قبل؟
            </label>
            <select
              value={form.remind_days_before}
              onChange={(e) => setForm({ ...form, remind_days_before: Number(e.target.value) })}
              className="input-field appearance-none"
            >
              <option value={0}>بدون یادآوری</option>
              <option value={1}>۱ روز قبل</option>
              <option value={3}>۳ روز قبل</option>
              <option value={7}>۷ روز قبل</option>
              <option value={14}>۱۴ روز قبل</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">ایمیل (اختیاری)</label>
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="example@email.com"
                className="input-field"
                dir="ltr"
                type="email"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">موبایل (اختیاری)</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0912xxxxxxx"
                className="input-field"
                dir="ltr"
                type="tel"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">یادداشت (اختیاری)</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="توضیحات..."
              rows={3}
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              انصراف
            </button>
            <button onClick={save} disabled={saving} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cake className="h-4 w-4" />}
              ذخیره
            </button>
          </div>
        </div>
      </Modal>

      {/* Greeting message modal */}
      <Modal
        open={greetingOpen}
        onClose={() => setGreetingOpen(false)}
        title="پیام تبریک تولد"
        maxWidth="max-w-xl"
      >
        {greetingBirthday && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3">
              <div className="icon-badge h-10 w-10 shrink-0 rounded-xl bg-emerald-100 p-2">
                <Cake className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">{greetingBirthday.name}</p>
                <p className="text-xs text-slate-400">
                  {gregorianToJalaliString(greetingBirthday.birth_date)}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">پیام تبریک</label>
              <textarea
                value={greetingText}
                onChange={(e) => setGreetingText(e.target.value)}
                rows={5}
                className="input-field resize-none"
                placeholder="پیام تبریک تولد خود را اینجا بنویسید..."
              />
              <p className="mt-1 text-xs text-slate-400">
                می‌توانید پیام را ویرایش کنید و سپس از طریق روش دلخواه ارسال کنید
              </p>
            </div>

            {/* Copy button */}
            <button
              onClick={() => copyToClipboard(greetingText)}
              className="btn-ghost w-full"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  کپی شد!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  کپی پیام
                </>
              )}
            </button>

            {/* Send options */}
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-3 text-sm font-medium text-slate-700">ارسال از طریق:</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => sendSms(greetingBirthday, greetingText)}
                  disabled={!greetingBirthday.phone}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-700 disabled:hover:border-slate-200"
                >
                  <MessageSquare className="h-5 w-5" />
                  پیامک (SMS)
                </button>
                <button
                  onClick={() => sendEmail(greetingBirthday, greetingText)}
                  disabled={!greetingBirthday.email}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-700 disabled:hover:border-slate-200"
                >
                  <Mail className="h-5 w-5" />
                  ایمیل
                </button>
                <button
                  onClick={() => sendEitaa(greetingText)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <MessageCircle className="h-5 w-5" />
                  ایتا
                </button>
                <button
                  onClick={() => sendBale(greetingText)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                >
                  <MessageCircle className="h-5 w-5" />
                  بله
                </button>
              </div>
            </div>

            {(!greetingBirthday.phone && !greetingBirthday.email) && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
                برای ارسال پیامک و ایمیل، شماره موبایل و ایمیل این شخص را در پروفایلش ثبت کنید.
                ارسال از طریق ایتا و بله نیازی به ثبت اطلاعات ندارد — پیام کپی می‌شود و در برنامه باز می‌شود.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
