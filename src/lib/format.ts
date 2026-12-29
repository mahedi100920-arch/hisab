import type { Transaction, TransactionType } from '../types';

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

export const BN_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
] as const;

export const CATEGORY_COLORS: Record<TransactionType, string[]> = {
  income: ['#0D6E5E', '#15803D', '#047857', '#0F766E', '#1D4ED8', '#0369A1', '#4338CA', '#65A30D'],
  expense: ['#B91C1C', '#C2410C', '#B45309', '#9F1239', '#6D28D9', '#334155', '#0E7490', '#A16207'],
};

export const DEFAULT_CATEGORIES: { name: string; type: TransactionType; color: string }[] = [
  { name: 'বেতন', type: 'income', color: '#0D6E5E' },
  { name: 'ব্যবসা', type: 'income', color: '#15803D' },
  { name: 'ফ্রিল্যান্সিং', type: 'income', color: '#0369A1' },
  { name: 'অন্যান্য আয়', type: 'income', color: '#4338CA' },
  { name: 'বাজার ও খাবার', type: 'expense', color: '#C2410C' },
  { name: 'বাসা ভাড়া', type: 'expense', color: '#B91C1C' },
  { name: 'যাতায়াত', type: 'expense', color: '#0E7490' },
  { name: 'বিল ও ইউটিলিটি', type: 'expense', color: '#B45309' },
  { name: 'চিকিৎসা', type: 'expense', color: '#9F1239' },
  { name: 'অন্যান্য খরচ', type: 'expense', color: '#334155' },
];

export function formatTaka(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳ ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : safe % 1 === 0 ? 0 : 2,
  })}`;
}

export function formatCompactTaka(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}৳${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}৳${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}৳${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${sign}৳${abs.toFixed(0)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  return `${BN_MONTHS[monthIndex] ?? ''} ${year}`;
}

export function formatDateBn(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthName = BN_MONTHS[monthIdx] ?? parts[1];
  return `${day} ${monthName}, ${year}`;
}

export function formatDayHeader(dateStr: string): { title: string; subtitle: string } {
  const today = getTodayISO();
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const yesterday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;

  const formatted = formatDateBn(dateStr);
  if (dateStr === today) return { title: 'আজ', subtitle: formatted };
  if (dateStr === yesterday) return { title: 'গতকাল', subtitle: formatted };

  const parsed = new Date(`${dateStr}T00:00:00`);
  const weekdays = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const dayName = Number.isNaN(parsed.getTime()) ? '' : weekdays[parsed.getDay()];
  return { title: formatted, subtitle: dayName };
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  categoryNameById: Map<string, string>,
  filename: string,
): void {
  const headers = ['তারিখ', 'হিসাবের নাম', 'ধরণ', 'ক্যাটাগরি', 'টাকা (BDT)', 'নোট'];
  const rows = transactions.map((t) => [
    t.date,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    t.type === 'income' ? 'আয়' : 'ব্যয়',
    `"${(categoryNameById.get(t.categoryId) || t.categoryName || '').replace(/"/g, '""')}"`,
    t.amount.toString(),
    `"${(t.note || '').replace(/"/g, '""')}"`,
  ]);

  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
