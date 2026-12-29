import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CATEGORY_COLORS, formatCompactTaka, formatMonthLabel, formatTaka } from '../lib/format';
import { SCHEMA_LIMITS, type Category, type CategoryDraft, type Transaction, type TransactionType } from '../types';

interface CategoriesViewProps {
  year: number;
  monthIndex: number;
  categories: Category[];
  monthTransactions: Transaction[];
  yearTransactions: Transaction[];
  defaultCategoriesSeeded: boolean;
  seeding: boolean;
  onSeedDefaults: () => void;
  onCreateCategory: (draft: CategoryDraft) => Promise<string>;
  onUpdateCategory: (id: string, patch: { name: string; color: string }) => Promise<void>;
  onDeleteCategory: (category: Category, txCount: number) => void;
}

export function CategoriesView({
  year,
  monthIndex,
  categories,
  monthTransactions,
  yearTransactions,
  defaultCategoriesSeeded,
  seeding,
  onSeedDefaults,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoriesViewProps) {
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [newColor, setNewColor] = useState(CATEGORY_COLORS.expense[0]);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const activeTransactions = period === 'month' ? monthTransactions : yearTransactions;

  const statsByCategory = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const tx of activeTransactions) {
      const existing = map.get(tx.categoryId);
      if (existing) {
        existing.total += tx.amount;
        existing.count += 1;
      } else {
        map.set(tx.categoryId, { total: tx.amount, count: 1 });
      }
    }
    return map;
  }, [activeTransactions]);

  const yearCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of yearTransactions) {
      map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + 1);
    }
    return map;
  }, [yearTransactions]);

  const expenseCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .map((c) => ({
          ...c,
          total: statsByCategory.get(c.id)?.total || 0,
          count: statsByCategory.get(c.id)?.count || 0,
          yearCount: yearCountByCategory.get(c.id) || 0,
        }))
        .sort((a, b) => b.total - a.total),
    [categories, statsByCategory, yearCountByCategory],
  );

  const incomeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'income')
        .map((c) => ({
          ...c,
          total: statsByCategory.get(c.id)?.total || 0,
          count: statsByCategory.get(c.id)?.count || 0,
          yearCount: yearCountByCategory.get(c.id) || 0,
        }))
        .sort((a, b) => b.total - a.total),
    [categories, statsByCategory, yearCountByCategory],
  );

  const expenseChartData = useMemo(
    () => expenseCategories.filter((c) => c.total > 0).slice(0, 8),
    [expenseCategories],
  );

  const incomeChartData = useMemo(
    () => incomeCategories.filter((c) => c.total > 0).slice(0, 8),
    [incomeCategories],
  );

  function handleTypeSwitch(t: TransactionType) {
    setNewType(t);
    setNewColor(CATEGORY_COLORS[t][0]);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError('ক্যাটাগরির নাম লিখুন।');
      return;
    }
    const duplicate = categories.some(
      (c) => c.type === newType && c.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setFormError('এই নামে একটি ক্যাটাগরি ইতিমধ্যে আছে।');
      return;
    }

    setCreating(true);
    try {
      await onCreateCategory({ name: trimmed, type: newType, color: newColor });
      setNewName('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ক্যাটাগরি যোগ করা যায়নি।');
    } finally {
      setCreating(false);
    }
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
  }

  async function saveEdit(catId: string) {
    const trimmed = editName.trim();
    if (!trimmed) return;
    setSavingEdit(true);
    try {
      await onUpdateCategory(catId, { name: trimmed, color: editColor });
      setEditingId(null);
    } finally {
      setSavingEdit(false);
    }
  }

  function renderCategoryList(
    title: string,
    type: TransactionType,
    items: (Category & { total: number; count: number; yearCount: number })[],
  ) {
    const grandTotal = items.reduce((acc, c) => acc + c.total, 0);
    return (
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
            <p className="text-xs text-[#64748B] mt-0.5">{items.length} টি ক্যাটাগরি</p>
          </div>
          <span
            className={`font-mono tabular-nums text-sm font-semibold ${
              type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {formatTaka(grandTotal)}
          </span>
        </div>

        {items.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-[#64748B]">
            এখনো কোনো {type === 'income' ? 'আয়ের' : 'ব্যয়ের'} ক্যাটাগরি যোগ করা হয়নি।
          </p>
        ) : (
          <ul className="divide-y divide-[#E4E7EC]">
            {items.map((cat) => {
              const pct = grandTotal > 0 ? Math.round((cat.total / grandTotal) * 100) : 0;
              const isEditing = editingId === cat.id;

              return (
                <li key={cat.id} className="px-6 py-3.5 hover:bg-[#F8FAFC] transition-colors">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0D6E5E]"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(cat.id)}
                          disabled={savingEdit}
                          className="p-2 rounded-lg bg-[#0D6E5E] text-white hover:bg-[#095447]"
                          aria-label="সংরক্ষণ"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-2 rounded-lg border border-[#E4E7EC] text-[#64748B] hover:text-[#0F172A]"
                          aria-label="বাতিল"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {CATEGORY_COLORS[cat.type].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setEditColor(hex)}
                            className={`w-6 h-6 rounded-md transition-transform ${
                              editColor === hex ? 'ring-2 ring-offset-1 ring-[#0F172A] scale-105' : ''
                            }`}
                            style={{ backgroundColor: hex }}
                            aria-label={`রঙ ${hex}`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: cat.color }}
                            aria-hidden="true"
                          />
                          <p className="text-sm font-medium text-[#0F172A] truncate">{cat.name}</p>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5 pl-5.5">
                          {cat.count} টি লেনদেন
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          {pct}% অংশ
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
                          {formatTaka(cat.total)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md hover:bg-[#E2E8F0]/60 transition-colors"
                            aria-label={`${cat.name} সম্পাদনা`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCategory(cat, cat.yearCount)}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded-md hover:bg-red-50 transition-colors"
                            aria-label={`${cat.name} মুছে ফেলুন`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Add New Category Card */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">নতুন ক্যাটাগরি যুক্ত করুন</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              আয় ও ব্যয়ের জন্য আলাদা ক্যাটাগরি তৈরি করে প্রতিটির হিসাব সহজেই ট্র্যাক করুন
            </p>
          </div>
          {!defaultCategoriesSeeded && categories.length === 0 && (
            <button
              type="button"
              onClick={onSeedDefaults}
              disabled={seeding}
              className="px-3.5 py-2 rounded-lg border border-[#0D6E5E] text-[#0D6E5E] text-xs font-medium hover:bg-[#0D6E5E]/5 transition-colors whitespace-nowrap"
            >
              {seeding ? 'যোগ হচ্ছে...' : 'ডিফল্ট ১০টি ক্যাটাগরি আনুন'}
            </button>
          )}
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-[#475569] mb-1.5">ধরণ</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  newType === 'expense'
                    ? 'bg-white text-[#B91C1C] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                ব্যয়
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  newType === 'income'
                    ? 'bg-white text-[#15803D] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                আয়
              </button>
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="new-cat-name" className="block text-xs font-medium text-[#475569] mb-1.5">
              ক্যাটাগরির নাম
            </label>
            <input
              id="new-cat-name"
              type="text"
              maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
              placeholder={
                newType === 'income' ? 'যেমন: বাড়ি ভাড়া আয়, বোনাস' : 'যেমন: পড়াশোনা, ইন্টারনেট বিল'
              }
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
            />
          </div>

          <div className="md:col-span-3">
            <span className="block text-xs font-medium text-[#475569] mb-1.5">রঙ নির্বাচন</span>
            <div className="flex items-center gap-1.5 flex-wrap py-1">
              {CATEGORY_COLORS[newType].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setNewColor(hex)}
                  className={`w-6 h-6 rounded-md transition-transform ${
                    newColor === hex ? 'ring-2 ring-offset-1 ring-[#0F172A] scale-105' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`রঙ ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {creating ? 'যোগ হচ্ছে...' : 'যোগ করুন'}
            </button>
          </div>
        </form>

        {formError && (
          <p className="text-sm text-[#B91C1C] mt-3" role="alert">
            {formError}
          </p>
        )}
      </section>

      {/* Period Switcher for Breakdown */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-[#0F172A]">
          ক্যাটাগরি অনুযায়ী হিসাব ({period === 'month' ? formatMonthLabel(year, monthIndex) : `${year} সাল`})
        </h2>
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setPeriod('month')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              period === 'month'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            চলতি মাস
          </button>
          <button
            type="button"
            onClick={() => setPeriod('year')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              period === 'year'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            সারা বছর ({year})
          </button>
        </div>
      </div>

      {/* Category Comparison Charts */}
      {(expenseChartData.length > 0 || incomeChartData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">ব্যয়ের ক্যাটাগরি গ্রাফ</h3>
            {expenseChartData.length === 0 ? (
              <p className="text-sm text-[#64748B] py-12 text-center">কোনো ব্যয়ের তথ্য নেই</p>
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={expenseChartData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E4E7EC" />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactTaka(Number(v))}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      width={96}
                      tick={{ fill: '#0F172A', fontSize: 12 }}
                    />
                    <Tooltip
                      formatter={(value) => [formatTaka(Number(value)), 'মোট ব্যয়']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E4E7EC',
                        fontSize: '13px',
                      }}
                    />
                    <Bar dataKey="total" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {expenseChartData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">আয়ের ক্যাটাগরি গ্রাফ</h3>
            {incomeChartData.length === 0 ? (
              <p className="text-sm text-[#64748B] py-12 text-center">কোনো আয়ের তথ্য নেই</p>
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={incomeChartData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E4E7EC" />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactTaka(Number(v))}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      width={96}
                      tick={{ fill: '#0F172A', fontSize: 12 }}
                    />
                    <Tooltip
                      formatter={(value) => [formatTaka(Number(value)), 'মোট আয়']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E4E7EC',
                        fontSize: '13px',
                      }}
                    />
                    <Bar dataKey="total" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {incomeChartData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Two-Column Editable Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderCategoryList('ব্যয়ের ক্যাটাগরি', 'expense', expenseCategories)}
        {renderCategoryList('আয়ের ক্যাটাগরি', 'income', incomeCategories)}
      </div>
    </div>
  );
}
