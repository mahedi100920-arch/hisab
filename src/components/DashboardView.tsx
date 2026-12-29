import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BN_MONTHS_SHORT,
  formatCompactTaka,
  formatDateBn,
  formatMonthLabel,
  formatTaka,
} from '../lib/format';
import type { AppView, Category, Transaction, TransactionType } from '../types';

interface DashboardViewProps {
  year: number;
  monthIndex: number;
  monthTransactions: Transaction[];
  yearTransactions: Transaction[];
  categories: Category[];
  defaultCategoriesSeeded: boolean;
  seeding: boolean;
  onSeedDefaults: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  year,
  monthIndex,
  monthTransactions,
  yearTransactions,
  categories,
  defaultCategoriesSeeded,
  seeding,
  onSeedDefaults,
  onOpenNewTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onNavigate,
}: DashboardViewProps) {
  const [breakdownType, setBreakdownType] = useState<TransactionType>('expense');

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    return { income, expense, net, savingsRate };
  }, [monthTransactions]);

  const monthlyChartData = useMemo(() => {
    const buckets = Array.from({ length: 12 }, (_, idx) => ({
      monthIndex: idx,
      label: BN_MONTHS_SHORT[idx],
      income: 0,
      expense: 0,
    }));
    for (const tx of yearTransactions) {
      const mIdx = parseInt(tx.monthKey.slice(5, 7), 10) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        if (tx.type === 'income') buckets[mIdx].income += tx.amount;
        else buckets[mIdx].expense += tx.amount;
      }
    }
    return buckets;
  }, [yearTransactions]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, { id: string; name: string; color: string; total: number }>();
    let grandTotal = 0;
    for (const tx of monthTransactions) {
      if (tx.type !== breakdownType) continue;
      grandTotal += tx.amount;
      const cat = categoryById.get(tx.categoryId);
      const existing = totals.get(tx.categoryId);
      if (existing) {
        existing.total += tx.amount;
      } else {
        totals.set(tx.categoryId, {
          id: tx.categoryId,
          name: cat?.name || tx.categoryName,
          color: cat?.color || (breakdownType === 'income' ? '#0D6E5E' : '#B91C1C'),
          total: tx.amount,
        });
      }
    }
    const list = Array.from(totals.values()).sort((a, b) => b.total - a.total);
    return { list, grandTotal };
  }, [monthTransactions, breakdownType, categoryById]);

  const recentEntries = useMemo(() => monthTransactions.slice(0, 8), [monthTransactions]);

  return (
    <div className="space-y-6">
      {/* Starter categories banner for brand-new accounts */}
      {!defaultCategoriesSeeded && categories.length === 0 && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] mb-1">
              হিসাব শুরু করার আগে ক্যাটাগরি যোগ করুন
            </h2>
            <p className="text-sm text-[#475569]">
              বেতন, ব্যবসা, বাজার, বাসা ভাড়া, যাতায়াতসহ ১০টি প্রয়োজনীয় ক্যাটাগরি এক ক্লিকেই যুক্ত করতে পারেন অথবা নিজে তৈরি করতে পারেন।
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSeedDefaults}
              disabled={seeding}
              className="px-4 py-2 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {seeding ? 'যোগ হচ্ছে...' : 'ডিফল্ট ক্যাটাগরি যোগ করুন'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="px-4 py-2 rounded-lg border border-[#E4E7EC] text-[#0F172A] text-sm font-medium hover:bg-[#F7F8FA] transition-colors whitespace-nowrap"
            >
              নিজে তৈরি করুন
            </button>
          </div>
        </div>
      )}

      {/* Monthly KPI Summary Strip */}
      <section
        aria-label="মাসিক সারসংক্ষেপ"
        className="bg-white border border-[#E4E7EC] rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E4E7EC]"
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#475569]">মোট আয় ({formatMonthLabel(year, monthIndex)})</span>
            <ArrowUpRight className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#15803D] tracking-tight">
            {formatTaka(summary.income)}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {monthTransactions.filter((t) => t.type === 'income').length} টি আয়ের এন্ট্রি
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#475569]">মোট ব্যয় ({formatMonthLabel(year, monthIndex)})</span>
            <ArrowDownRight className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#B91C1C] tracking-tight">
            {formatTaka(summary.expense)}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {monthTransactions.filter((t) => t.type === 'expense').length} টি খরচের এন্ট্রি
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#475569]">মাস শেষে {summary.net >= 0 ? 'উদ্বৃত্ত' : 'ঘাটতি'}</span>
            <span className="text-xs font-medium text-[#64748B]">
              {summary.income > 0 ? `সঞ্চয় হার ${summary.savingsRate}%` : '—'}
            </span>
          </div>
          <p
            className={`font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight ${
              summary.net >= 0 ? 'text-[#0F172A]' : 'text-[#B91C1C]'
            }`}
          >
            {summary.net < 0 ? '− ' : ''}
            {formatTaka(Math.abs(summary.net))}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            মোট {monthTransactions.length} টি লেনদেন এই মাসে
          </p>
        </div>
      </section>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 12-Month Comparative Graph */}
        <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                ১২ মাসের আয়-ব্যয় তুলনা ({year})
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">আয় (সবুজ) বনাম ব্যয় (লাল)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('annual')}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#0D6E5E] hover:underline whitespace-nowrap shrink-0"
            >
              বিস্তারিত রিপোর্ট
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="h-[270px] w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyChartData}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                barGap={3}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EC" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactTaka(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  formatter={(value, name) => [
                    formatTaka(Number(value)),
                    name === 'income' ? 'আয়' : 'ব্যয়',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E4E7EC',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="income" name="income" fill="#0D6E5E" radius={[3, 3, 0, 0]} maxBarSize={18} />
                <Bar dataKey="expense" name="expense" fill="#DC2626" radius={[3, 3, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category Breakdown for Active Month */}
        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="text-base font-semibold text-[#0F172A]">ক্যাটাগরিভিত্তিক হিসাব</h2>
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setBreakdownType('expense')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  breakdownType === 'expense'
                    ? 'bg-white text-[#B91C1C] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                ব্যয়
              </button>
              <button
                type="button"
                onClick={() => setBreakdownType('income')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  breakdownType === 'income'
                    ? 'bg-white text-[#15803D] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                আয়
              </button>
            </div>
          </div>

          {categoryBreakdown.list.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-sm text-[#64748B] mb-4">
                এই মাসে এখনো কোনো {breakdownType === 'income' ? 'আয়ের' : 'ব্যয়ের'} হিসাব নেই।
              </p>
              <button
                type="button"
                onClick={() => onOpenNewTransaction(breakdownType)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0D6E5E] hover:underline"
              >
                <Plus className="w-4 h-4" />
                {breakdownType === 'income' ? 'আয় যোগ করুন' : 'খরচ যোগ করুন'}
              </button>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categoryBreakdown.list.slice(0, 6).map((item) => {
                const pct =
                  categoryBreakdown.grandTotal > 0
                    ? Math.round((item.total / categoryBreakdown.grandTotal) * 100)
                    : 0;
                return (
                  <div key={item.id}>
                    <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                      <span className="font-medium text-[#0F172A] truncate">{item.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-sm font-medium text-[#0F172A]">
                          {formatTaka(item.total)}
                        </span>
                        <span className="text-xs text-[#64748B] font-mono tabular-nums w-9 text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-4 mt-4 border-t border-[#E4E7EC] flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#0D6E5E] hover:underline"
            >
              সব ক্যাটাগরি দেখুন
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Recent Monthly Entries */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            সাম্প্রতিক দৈনিক হিসাব ({formatMonthLabel(year, monthIndex)})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#0D6E5E] hover:underline whitespace-nowrap shrink-0"
          >
            সব দেখুন
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-[#475569] mb-4">
              {formatMonthLabel(year, monthIndex)} মাসে এখনো কোনো আয় বা ব্যয়ের হিসাব লেখা হয়নি।
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenNewTransaction('expense')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] transition-colors"
              >
                <Plus className="w-4 h-4" />
                প্রথম হিসাব লিখুন
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[#E4E7EC]">
            {recentEntries.map((tx) => {
              const catName = categoryById.get(tx.categoryId)?.name || tx.categoryName;
              const isIncome = tx.type === 'income';
              return (
                <li
                  key={tx.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{tx.title}</p>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">
                      {formatDateBn(tx.date)}
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      {catName}
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      {isIncome ? 'আয়' : 'ব্যয়'}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        isIncome ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {isIncome ? '+ ' : '− '}
                      {formatTaka(tx.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md hover:bg-[#E2E8F0]/60 transition-colors"
                        aria-label={`${tx.title} সম্পাদনা করুন`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded-md hover:bg-red-50 transition-colors"
                        aria-label={`${tx.title} মুছে ফেলুন`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
