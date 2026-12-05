import type { Category } from '@/lib/types';
import { loadJSON, saveJSON, uid } from '@/lib/storage';

export const CATEGORY_COLORS = [
  'emerald',
  'sky',
  'amber',
  'rose',
  'violet',
  'teal',
  'indigo',
  'orange',
] as const;

export function loadCategories(key: string): Category[] {
  return loadJSON<Category[]>(key, []);
}

export function saveCategories(key: string, cats: Category[]): void {
  saveJSON(key, cats);
}

export function addCategory(key: string, name: string, colorIndex: number): Category {
  const cats = loadCategories(key);
  const color = CATEGORY_COLORS[colorIndex % CATEGORY_COLORS.length];
  const cat: Category = { id: uid(), name, color };
  const next = [...cats, cat];
  saveCategories(key, next);
  return cat;
}

export function renameCategory(key: string, id: string, name: string): Category[] {
  const cats = loadCategories(key);
  const next = cats.map((c) => (c.id === id ? { ...c, name } : c));
  saveCategories(key, next);
  return next;
}

export function deleteCategory(key: string, id: string): Category[] {
  const cats = loadCategories(key);
  const next = cats.filter((c) => c.id !== id);
  saveCategories(key, next);
  return next;
}

// Map a color name to a set of tailwind classes for pills/badges
export function colorClasses(color: string): { pill: string; badge: string; dot: string } {
  const map: Record<string, { pill: string; badge: string; dot: string }> = {
    emerald: {
      pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      badge: 'bg-emerald-100 text-emerald-700',
      dot: 'bg-emerald-500',
    },
    sky: {
      pill: 'bg-sky-50 text-sky-700 ring-sky-200',
      badge: 'bg-sky-100 text-sky-700',
      dot: 'bg-sky-500',
    },
    amber: {
      pill: 'bg-amber-50 text-amber-700 ring-amber-200',
      badge: 'bg-amber-100 text-amber-700',
      dot: 'bg-amber-500',
    },
    rose: {
      pill: 'bg-rose-50 text-rose-700 ring-rose-200',
      badge: 'bg-rose-100 text-rose-700',
      dot: 'bg-rose-500',
    },
    violet: {
      pill: 'bg-violet-50 text-violet-700 ring-violet-200',
      badge: 'bg-violet-100 text-violet-700',
      dot: 'bg-violet-500',
    },
    teal: {
      pill: 'bg-teal-50 text-teal-700 ring-teal-200',
      badge: 'bg-teal-100 text-teal-700',
      dot: 'bg-teal-500',
    },
    indigo: {
      pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
      badge: 'bg-indigo-100 text-indigo-700',
      dot: 'bg-indigo-500',
    },
    orange: {
      pill: 'bg-orange-50 text-orange-700 ring-orange-200',
      badge: 'bg-orange-100 text-orange-700',
      dot: 'bg-orange-500',
    },
  };
  return map[color] ?? map.emerald;
}
