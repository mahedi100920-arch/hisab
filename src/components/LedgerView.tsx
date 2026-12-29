import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  exportTransactionsToCsv,
  formatDayHeader,
  formatMonthLabel,
  formatTaka,
} from '../lib/format';
import type { Category, Transaction, TransactionType } from '../types';

interface LedgerViewProps {
  year: number;
  monthIndex: number;
  monthTransactions: Transaction[];
  categories: Category[];
  onOpenNewTransaction: (type?: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
}

export function LedgerView({
  year,
  monthIndex,
  monthTransactions,
  categories,
  onOpenNewTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: LedgerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (q) {
        const catName = (categoryNameById.get(tx.categoryId) || tx.categoryName).toLowerCase();
        const match =
          tx.title.toLowerCase().includes(q) ||
          catName.includes(q) ||
          (tx.note || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [monthTransactions, searchQuery, typeFilter, categoryFilter, categoryNameById]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, { date: string; income: number; expense: number; items: Transaction[] }>();
    for (const tx of filtered) {
      let group = map.get(tx.date);
      if (!group) {
        group = { date: tx.date, income: 0, expense: 0, items: [] };
        map.set(tx.date, group);
      }
      if (tx.type === 'income') group.income += tx.amount;
      else group.expense += tx.amount;
      group.items.push(tx);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filtered]);

  function handleExportCsv() {
    const filename = `hisabkhata-${year}-${String(monthIndex + 1).padStart(2, '0')}.csv`;
    exportTransactionsToCsv(filtered, categoryNameById, filename);
  }

  return (
    <div className="space-y-6">
      {/* Filters & Search Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="হিসাবের নাম বা ক্যাটাগরি খুঁজুন..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              {(
                [
                  { id: 'all', label: 'সব' },
                  { id: 'income', label: 'আয়' },
                  { id: 'expense', label: 'ব্যয়' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTypeFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === opt.id
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="ক্যাটাগরি অনুযায়ী ফিল্টার"
              className="px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0D6E5E]"
            >
              <option value="all">সব ক্যাটাগরি</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.type === 'income' ? 'আয়' : 'ব্যয়'})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4E7EC] text-sm font-medium text-[#0F172A] hover:bg-[#F7F8FA] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
          </div>
        </div>

        {/* Inline filtered summary */}
        <div className="pt-3 border-t border-[#E4E7EC] flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="text-[#64748B]">মোট {filtered.length} টি হিসাব</span>
          <span>
            <span className="text-[#64748B] mr-1.5">আয়:</span>
            <span className="font-mono tabular-nums font-semibold text-[#15803D]">
              {formatTaka(totals.income)}
            </span>
          </span>
          <span>
            <span className="text-[#64748B] mr-1.5">ব্যয়:</span>
            <span className="font-mono tabular-nums font-semibold text-[#B91C1C]">
              {formatTaka(totals.expense)}
            </span>
          </span>
          <span>
            <span className="text-[#64748B] mr-1.5">নিট:</span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                totals.net >= 0 ? 'text-[#0F172A]' : 'text-[#B91C1C]'
              }`}
            >
              {totals.net < 0 ? '− ' : ''}
              {formatTaka(Math.abs(totals.net))}
            </span>
          </span>
        </div>
      </div>

      {/* Day-Grouped Ledger */}
      {groupedByDay.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl px-6 py-16 text-center">
          <p className="text-base font-medium text-[#0F172A] mb-1">
            কোনো হিসাব পাওয়া যায়নি
          </p>
          <p className="text-sm text-[#64748B] mb-5">
            {monthTransactions.length === 0
              ? `${formatMonthLabel(year, monthIndex)} মাসে এখনো কোনো দৈনিক আয়-ব্যয় লেখা হয়নি।`
              : 'অন্য ফিল্টার বা সার্চ শব্দ দিয়ে চেষ্টা করুন।'}
          </p>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] transition-colors"
          >
            <Plus className="w-4 h-4" />
            নতুন হিসাব যোগ করুন
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => {
            const dayHeader = formatDayHeader(group.date);
            return (
              <section
                key={group.date}
                className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A]">{dayHeader.title}</h3>
                    <span className="text-xs text-[#64748B]">{dayHeader.subtitle}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                    {group.income > 0 && (
                      <span className="text-[#15803D] font-medium">
                        আয়: + {formatTaka(group.income)}
                      </span>
                    )}
                    {group.expense > 0 && (
                      <span className="text-[#B91C1C] font-medium">
                        ব্যয়: − {formatTaka(group.expense)}
                      </span>
                    )}
                  </div>
                </div>

                <ul className="divide-y divide-[#E4E7EC]">
                  {group.items.map((tx) => {
                    const catName = categoryNameById.get(tx.categoryId) || tx.categoryName;
                    const isIncome = tx.type === 'income';
                    return (
                      <li
                        key={tx.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0F172A] truncate">{tx.title}</p>
                          <p className="text-xs text-[#64748B] mt-0.5 truncate">
                            {catName}
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            {isIncome ? 'আয়' : 'ব্যয়'}
                            {tx.note && (
                              <>
                                <span aria-hidden="true" className="mx-1.5">
                                  ·
                                </span>
                                {tx.note}
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
