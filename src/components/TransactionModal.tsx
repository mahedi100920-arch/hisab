import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORY_COLORS, getTodayISO } from '../lib/format';
import {
  SCHEMA_LIMITS,
  type Category,
  type CategoryDraft,
  type Transaction,
  type TransactionDraft,
  type TransactionType,
} from '../types';

interface TransactionModalProps {
  open: boolean;
  initialType?: TransactionType;
  editingTransaction?: Transaction | null;
  defaultDate?: string;
  categories: Category[];
  onClose: () => void;
  onSave: (draft: TransactionDraft, editingId?: string) => Promise<void>;
  onQuickCreateCategory: (draft: CategoryDraft) => Promise<string>;
}

export function TransactionModal({
  open,
  initialType = 'expense',
  editingTransaction,
  defaultDate,
  categories,
  onClose,
  onSave,
  onQuickCreateCategory,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(defaultDate || getTodayISO());
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Quick inline new category state
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowNewCat(false);
    setNewCatName('');

    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setCategoryId(editingTransaction.categoryId);
      setNote(editingTransaction.note || '');
    } else {
      setType(initialType);
      setTitle('');
      setAmount('');
      setDate(defaultDate || getTodayISO());
      setNote('');
      const firstOfType = categories.find((c) => c.type === initialType);
      setCategoryId(firstOfType?.id || '');
    }
  }, [open, editingTransaction, initialType, defaultDate, categories]);

  // Keep categoryId aligned when switching income/expense tab
  useEffect(() => {
    if (!open) return;
    if (!filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0]?.id || '');
    }
  }, [filteredCategories, categoryId, open]);

  if (!open) return null;

  async function handleQuickCategory() {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setError('নতুন ক্যাটাগরির নাম লিখুন।');
      return;
    }
    setCreatingCat(true);
    setError('');
    try {
      const palette = CATEGORY_COLORS[type];
      const nextColor = palette[filteredCategories.length % palette.length];
      const newId = await onQuickCreateCategory({
        name: trimmed,
        type,
        color: nextColor,
      });
      setCategoryId(newId);
      setNewCatName('');
      setShowNewCat(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ক্যাটাগরি তৈরি করা যায়নি।');
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('হিসাবের নাম লিখুন।');
      return;
    }
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('শূন্যের চেয়ে বড় সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    if (parsedAmount > SCHEMA_LIMITS.TX_AMOUNT_MAX) {
      setError('টাকার পরিমাণ সীমার বাইরে।');
      return;
    }
    const selectedCat = filteredCategories.find((c) => c.id === categoryId);
    if (!selectedCat) {
      setError('একটি ক্যাটাগরি নির্বাচন করুন বা নতুন ক্যাটাগরি তৈরি করুন।');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setError('সঠিক তারিখ নির্বাচন করুন।');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          title: trimmedTitle,
          amount: parsedAmount,
          type,
          categoryId: selectedCat.id,
          categoryName: selectedCat.name,
          date,
          note: note.trim(),
        },
        editingTransaction?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'হিসাব সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white border border-[#E4E7EC] rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-[#0F172A]">
            {editingTransaction ? 'হিসাব সম্পাদনা করুন' : 'নতুন হিসাব যোগ করুন'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-lg hover:bg-[#F7F8FA]"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pt-5 space-y-5">
          {/* Type segmented control */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-white text-[#B91C1C] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              ব্যয় (খরচ)
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                type === 'income'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              আয় (ইনকাম)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                টাকার পরিমাণ (৳)
              </label>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] font-mono tabular-nums text-base text-[#0F172A] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                তারিখ
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] font-mono tabular-nums text-sm text-[#0F172A] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-title" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              হিসাবের নাম
            </label>
            <input
              id="tx-title"
              type="text"
              maxLength={SCHEMA_LIMITS.TX_TITLE_MAX}
              placeholder={
                type === 'income' ? 'যেমন: মাসিক বেতন, দোকানের বিক্রি' : 'যেমন: কাঁচাবাজার, বিদ্যুৎ বিল'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="tx-category" className="text-sm font-medium text-[#0F172A]">
                ক্যাটাগরি
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E5E] hover:underline whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {showNewCat ? 'বাতিল' : 'নতুন ক্যাটাগরি'}
              </button>
            </div>

            {showNewCat && (
              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
                  placeholder="নতুন ক্যাটাগরির নাম লিখুন"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0D6E5E]"
                />
                <button
                  type="button"
                  onClick={handleQuickCategory}
                  disabled={creatingCat}
                  className="px-3.5 py-2 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {creatingCat ? 'যোগ হচ্ছে...' : 'যোগ করুন'}
                </button>
              </div>
            )}

            <select
              id="tx-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15"
            >
              {filteredCategories.length === 0 ? (
                <option value="">কোনো ক্যাটাগরি নেই — উপরে নতুন ক্যাটাগরি যোগ করুন</option>
              ) : (
                filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              অতিরিক্ত নোট <span className="text-xs font-normal text-[#64748B]">(ঐচ্ছিক)</span>
            </label>
            <textarea
              id="tx-note"
              rows={2}
              maxLength={SCHEMA_LIMITS.TX_NOTE_MAX}
              placeholder="প্রয়োজনে সংক্ষিপ্ত বিবরণ লিখুন..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D6E5E] focus:ring-2 focus:ring-[#0D6E5E]/15 resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E7EC]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#475569] border border-[#E4E7EC] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg text-sm font-medium bg-[#0D6E5E] text-white hover:bg-[#095447] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {saving
                ? 'সংরক্ষণ হচ্ছে...'
                : editingTransaction
                  ? 'পরিবর্তন সংরক্ষণ করুন'
                  : 'হিসাব সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
