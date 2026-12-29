import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { BN_MONTHS, BN_MONTHS_SHORT, formatCompactTaka, formatTaka } from '../lib/format';
import type { Transaction } from '../types';

interface AnnualReportViewProps {
  year: number;
  yearTransactions: Transaction[];
  onSelectMonth: (monthIndex: number) => void;
}

export function AnnualReportView({
  year,
  yearTransactions,
  onSelectMonth,
}: AnnualReportViewProps) {
  const [chartMode, setChartMode] = useState<'compare' | 'net'>('compare');

  const monthlyData = useMemo(() => {
    const rows = Array.from({ length: 12 }, (_, idx) => ({
      monthIndex: idx,
      shortName: BN_MONTHS_SHORT[idx],
      fullName: BN_MONTHS[idx],
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    }));

    for (const tx of yearTransactions) {
      const idx = parseInt(tx.monthKey.slice(5, 7), 10) - 1;
      if (idx >= 0 && idx < 12) {
        if (tx.type === 'income') rows[idx].income += tx.amount;
        else rows[idx].expense += tx.amount;
        rows[idx].count += 1;
      }
    }

    rows.forEach((r) => {
      r.net = r.income - r.expense;
    });
    return rows;
  }, [yearTransactions]);

  const annualTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let highestExpenseMonth = monthlyData[0];
    let highestIncomeMonth = monthlyData[0];

    for (const m of monthlyData) {
      income += m.income;
      expense += m.expense;
      if (m.expense > highestExpenseMonth.expense) highestExpenseMonth = m;
      if (m.income > highestIncomeMonth.income) highestIncomeMonth = m;
    }

    const net = income - expense;
    const avgMonthlyExpense = expense / 12;
    return {
      income,
      expense,
      net,
      avgMonthlyExpense,
      highestExpenseMonth,
      highestIncomeMonth,
    };
  }, [monthlyData]);

  return (
    <div className="space-y-6">
      {/* Yearly Summary Strip */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
        <div className="p-5 sm:p-6">
          <p className="text-xs sm:text-sm text-[#64748B] mb-1.5">বার্ষিক মোট আয় ({year})</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#15803D]">
            {formatTaka(annualTotals.income)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {annualTotals.highestIncomeMonth.income > 0
              ? `সর্বোচ্চ: ${annualTotals.highestIncomeMonth.fullName}`
              : 'কোনো তথ্য নেই'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs sm:text-sm text-[#64748B] mb-1.5">বার্ষিক মোট ব্যয় ({year})</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#B91C1C]">
            {formatTaka(annualTotals.expense)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {annualTotals.highestExpenseMonth.expense > 0
              ? `সর্বোচ্চ: ${annualTotals.highestExpenseMonth.fullName}`
              : 'কোনো তথ্য নেই'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs sm:text-sm text-[#64748B] mb-1.5">
            বার্ষিক নিট {annualTotals.net >= 0 ? 'সঞ্চয়' : 'ঘাটতি'}
          </p>
          <p
            className={`font-mono tabular-nums text-xl sm:text-2xl font-semibold ${
              annualTotals.net >= 0 ? 'text-[#0F172A]' : 'text-[#B91C1C]'
            }`}
          >
            {annualTotals.net < 0 ? '− ' : ''}
            {formatTaka(Math.abs(annualTotals.net))}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {annualTotals.income > 0
              ? `সঞ্চয় হার ${Math.round((annualTotals.net / annualTotals.income) * 100)}%`
              : '—'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs sm:text-sm text-[#64748B] mb-1.5">গড় মাসিক ব্যয়</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#0F172A]">
            {formatTaka(Math.round(annualTotals.avgMonthlyExpense))}
          </p>
          <p className="text-xs text-[#64748B] mt-1">মোট {yearTransactions.length} টি লেনদেন</p>
        </div>
      </section>

      {/* Main 12-Month Comparative Graph */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              ১২ মাসের তুলনামূলক গ্রাফ — {year}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {chartMode === 'compare'
                ? 'প্রতিটি মাসের মোট আয় (সবুজ) এবং মোট ব্যয় (লাল) পাশাপাশি তুলনা'
                : 'মাস শেষে আপনার নিট উদ্বৃত্ত বা ঘাটতির প্রবণতা'}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setChartMode('compare')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                chartMode === 'compare'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              আয় ও ব্যয় তুলনা
            </button>
            <button
              type="button"
              onClick={() => setChartMode('net')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                chartMode === 'net'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              নিট সঞ্চয়ের ধারা
            </button>
          </div>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'compare' ? (
              <BarChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EC" />
                <XAxis
                  dataKey="shortName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactTaka(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  width={60}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                  formatter={(value, name) => [
                    formatTaka(Number(value)),
                    name === 'income' ? 'মোট আয়' : 'মোট ব্যয়',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E4E7EC',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="income" name="income" fill="#0D6E5E" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="expense" name="expense" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            ) : (
              <AreaChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D6E5E" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0D6E5E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EC" />
                <XAxis
                  dataKey="shortName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactTaka(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  width={60}
                />
                <Tooltip
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                  formatter={(value) => [formatTaka(Number(value)), 'নিট সঞ্চয় / ঘাটতি']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E4E7EC',
                    fontSize: '13px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="net"
                  stroke="#0D6E5E"
                  strokeWidth={2.5}
                  fill="url(#netFill)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* 12-Month Breakdown Table */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#0F172A]">মাসভিত্তিক আয়-ব্যয়ের বিবরণী</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E4E7EC]">
              <tr>
                <th className="py-3 px-6 font-medium">মাস</th>
                <th className="py-3 px-4 font-medium text-right">মোট আয়</th>
                <th className="py-3 px-4 font-medium text-right">মোট ব্যয়</th>
                <th className="py-3 px-4 font-medium text-right">উদ্বৃত্ত / ঘাটতি</th>
                <th className="py-3 px-4 font-medium text-right">সঞ্চয় হার</th>
                <th className="py-3 px-6 font-medium text-right">বিস্তারিত</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {monthlyData.map((row) => {
                const rate = row.income > 0 ? Math.round((row.net / row.income) * 100) : null;
                return (
                  <tr key={row.monthIndex} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-6 font-medium text-[#0F172A] whitespace-nowrap">
                      {row.fullName}
                      <span className="text-xs font-normal text-[#94A3B8] ml-2">
                        ({row.count})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#15803D] whitespace-nowrap">
                      {formatTaka(row.income)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#B91C1C] whitespace-nowrap">
                      {formatTaka(row.expense)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        row.net >= 0 ? 'text-[#0F172A]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {row.net < 0 ? '− ' : ''}
                      {formatTaka(Math.abs(row.net))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                      {rate === null ? '—' : `${rate}%`}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectMonth(row.monthIndex)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E5E] hover:underline"
                      >
                        হিসাব দেখুন
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
