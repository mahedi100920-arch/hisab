import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Layers,
  LogOut,
  Plus,
} from 'lucide-react';
import { AnnualReportView } from './components/AnnualReportView';
import { AuthGate } from './components/AuthGate';
import { CategoriesView } from './components/CategoriesView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LedgerView } from './components/LedgerView';
import { TransactionModal } from './components/TransactionModal';
import {
  addCategory,
  addTransaction,
  deleteCategory,
  deleteTransaction,
  ensureUserProfile,
  seedDefaultCategories,
  updateCategory,
  updateTransaction,
} from './lib/data';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { formatMonthLabel, getMonthKey, getTodayISO } from './lib/format';
import type {
  AppView,
  Category,
  CategoryDraft,
  Transaction,
  TransactionDraft,
  TransactionType,
} from './types';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'একনজরে', icon: LayoutDashboard },
  { id: 'ledger', label: 'দৈনিক হিসাব', icon: BookOpen },
  { id: 'annual', label: '১২ মাসের রিপোর্ট', icon: BarChart3 },
  { id: 'categories', label: 'ক্যাটাগরি', icon: Layers },
];

function HisabKhataApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [defaultCategoriesSeeded, setDefaultCategoriesSeeded] = useState(true);

  const now = useMemo(() => new Date(), []);
  const [view, setView] = useState<AppView>('dashboard');
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth()); // 0..11

  const [categories, setCategories] = useState<Category[]>([]);
  const [yearTransactions, setYearTransactions] = useState<Transaction[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string>('');

  // Fatal async error surfaced through ErrorBoundary
  const [fatalError, setFatalError] = useState<Error | null>(null);
  if (fatalError) throw fatalError;

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Confirm delete dialog state
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'transaction'; item: Transaction }
    | { kind: 'category'; item: Category; txCount: number }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  function showToast(message: string) {
    setToast(message);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setCategories([]);
        setYearTransactions([]);
        setLoadingData(false);
      }
    });
    return unsub;
  }, []);

  // Ensure user profile exists on sign-in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    ensureUserProfile(user)
      .then((profile) => {
        if (active) {
          setDefaultCategoriesSeeded(Boolean(profile.defaultCategoriesSeeded));
        }
      })
      .catch((err) => {
        if (active) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Subscribe to user categories
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `users/${uid}/categories`;
    const q = query(collection(db, 'users', uid, 'categories'), where('ownerId', '==', uid), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Category[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'bn'));
        setCategories(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );
    return unsub;
  }, [authReady, uid]);

  // Subscribe to active year's transactions (single listener powers month view + 12-month graph)
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingData(true);
    const path = `users/${uid}/transactions`;
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      where('year', '==', selectedYear),
      limit(500),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Transaction[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
          .sort((a, b) => {
            if (b.date !== a.date) return b.date.localeCompare(a.date);
            const at = a.createdAt?.toMillis?.() ?? 0;
            const bt = b.createdAt?.toMillis?.() ?? 0;
            return bt - at;
          });
        setYearTransactions(list);
        setLoadingData(false);
      },
      (err) => {
        setLoadingData(false);
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );
    return unsub;
  }, [authReady, uid, selectedYear]);

  const activeMonthKey = getMonthKey(selectedYear, selectedMonth);

  const monthTransactions = useMemo(
    () => yearTransactions.filter((t) => t.monthKey === activeMonthKey),
    [yearTransactions, activeMonthKey],
  );

  const defaultModalDate = useMemo(() => {
    const today = getTodayISO();
    if (today.startsWith(activeMonthKey)) return today;
    return `${activeMonthKey}-01`;
  }, [activeMonthKey]);

  function shiftMonth(delta: number) {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    if (nextYear < 2000 || nextYear > 2100) return;
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);
  }

  function shiftYear(delta: number) {
    const next = selectedYear + delta;
    if (next < 2000 || next > 2100) return;
    setSelectedYear(next);
  }

  function openNewTransaction(type: TransactionType = 'expense') {
    setEditingTx(null);
    setTxModalType(type);
    setTxModalOpen(true);
  }

  function openEditTransaction(tx: Transaction) {
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxModalOpen(true);
  }

  async function handleSeedDefaults() {
    if (!uid) return;
    setSeeding(true);
    try {
      await seedDefaultCategories(uid);
      setDefaultCategoriesSeeded(true);
      showToast('১০টি ডিফল্ট ক্যাটাগরি যোগ করা হয়েছে');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveTransaction(draft: TransactionDraft, editingId?: string) {
    if (!uid) return;
    if (editingId) {
      await updateTransaction(uid, editingId, draft);
      showToast('হিসাব সফলভাবে হালনাগাদ হয়েছে');
    } else {
      await addTransaction(uid, draft);
      const entryYear = parseInt(draft.date.slice(0, 4), 10);
      const entryMonth = parseInt(draft.date.slice(5, 7), 10) - 1;
      if (entryYear !== selectedYear || entryMonth !== selectedMonth) {
        setSelectedYear(entryYear);
        setSelectedMonth(entryMonth);
      }
      showToast(draft.type === 'income' ? 'নতুন আয় যোগ করা হয়েছে' : 'নতুন ব্যয় যোগ করা হয়েছে');
    }
  }

  async function handleCreateCategory(draft: CategoryDraft): Promise<string> {
    if (!uid) throw new Error('লগইন করা প্রয়োজন।');
    const newId = await addCategory(uid, draft);
    showToast(`"${draft.name.trim()}" ক্যাটাগরি যোগ হয়েছে`);
    return newId;
  }

  async function handleUpdateCategory(id: string, patch: { name: string; color: string }) {
    if (!uid) return;
    await updateCategory(uid, id, patch);
    showToast('ক্যাটাগরি হালনাগাদ হয়েছে');
  }

  async function handleConfirmDelete() {
    if (!uid || !deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'transaction') {
        await deleteTransaction(uid, deleteTarget.item.id);
        showToast('হিসাব মুছে ফেলা হয়েছে');
      } else {
        await deleteCategory(uid, deleteTarget.item.id);
        showToast('ক্যাটাগরি মুছে ফেলা হয়েছে');
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteTarget(null);
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setDeleting(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA]">
        <div className="text-sm text-[#64748B]">লোড হচ্ছে...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === view)?.label || 'হিসাব খাতা';

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-[#E4E7EC] no-print">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC]">
          <span className="text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            হিসাব খাতা
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="প্রধান মেনু">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0D6E5E]/10 text-[#0D6E5E]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F7F8FA]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC]">
          <div className="flex items-center gap-3 mb-3 px-2">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'ব্যবহারকারী'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E4E7EC] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#0D6E5E]/10 text-[#0D6E5E] flex items-center justify-center text-sm font-semibold shrink-0">
                {(user.displayName || user.email || 'হ').slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#0F172A] truncate">
                {user.displayName || 'ব্যবহারকারী'}
              </p>
              <p className="text-xs text-[#64748B] truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#475569] hover:text-[#B91C1C] hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            সাইন আউট
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0 pb-20 lg:pb-10">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-[#0F172A] whitespace-nowrap truncate">
              {activeNavLabel}
            </h1>

            {/* Month or Year Stepper */}
            {view === 'annual' ? (
              <div className="flex items-center border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] shrink-0">
                <button
                  type="button"
                  onClick={() => shiftYear(-1)}
                  className="p-1.5 text-[#475569] hover:text-[#0F172A]"
                  aria-label="আগের বছর"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs sm:text-sm font-mono tabular-nums font-medium text-[#0F172A] whitespace-nowrap">
                  {selectedYear}
                </span>
                <button
                  type="button"
                  onClick={() => shiftYear(1)}
                  className="p-1.5 text-[#475569] hover:text-[#0F172A]"
                  aria-label="পরের বছর"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] shrink-0">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 text-[#475569] hover:text-[#0F172A]"
                  aria-label="আগের মাস"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 sm:px-3 text-xs sm:text-sm font-medium text-[#0F172A] whitespace-nowrap">
                  {formatMonthLabel(selectedYear, selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 text-[#475569] hover:text-[#0F172A]"
                  aria-label="পরের মাস"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewTransaction('expense')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">নতুন হিসাব</span>
              <span className="sm:hidden">যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="lg:hidden p-2 rounded-lg text-[#475569] hover:text-[#B91C1C] hover:bg-red-50 transition-colors"
              aria-label="সাইন আউট"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex-1">
          {loadingData ? (
            <div className="space-y-6">
              <div className="h-28 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-80 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
                <div className="lg:col-span-5 h-80 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
              </div>
            </div>
          ) : view === 'dashboard' ? (
            <DashboardView
              year={selectedYear}
              monthIndex={selectedMonth}
              monthTransactions={monthTransactions}
              yearTransactions={yearTransactions}
              categories={categories}
              defaultCategoriesSeeded={defaultCategoriesSeeded}
              seeding={seeding}
              onSeedDefaults={handleSeedDefaults}
              onOpenNewTransaction={openNewTransaction}
              onEditTransaction={openEditTransaction}
              onDeleteTransaction={(item) => setDeleteTarget({ kind: 'transaction', item })}
              onNavigate={setView}
            />
          ) : view === 'ledger' ? (
            <LedgerView
              year={selectedYear}
              monthIndex={selectedMonth}
              monthTransactions={monthTransactions}
              categories={categories}
              onOpenNewTransaction={openNewTransaction}
              onEditTransaction={openEditTransaction}
              onDeleteTransaction={(item) => setDeleteTarget({ kind: 'transaction', item })}
            />
          ) : view === 'annual' ? (
            <AnnualReportView
              year={selectedYear}
              yearTransactions={yearTransactions}
              onSelectMonth={(mIdx) => {
                setSelectedMonth(mIdx);
                setView('ledger');
              }}
            />
          ) : (
            <CategoriesView
              year={selectedYear}
              monthIndex={selectedMonth}
              categories={categories}
              monthTransactions={monthTransactions}
              yearTransactions={yearTransactions}
              defaultCategoriesSeeded={defaultCategoriesSeeded}
              seeding={seeding}
              onSeedDefaults={handleSeedDefaults}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={(item, txCount) =>
                setDeleteTarget({ kind: 'category', item, txCount })
              }
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact <= 60px, well under 15% cap) */}
      <nav
        aria-label="মোবাইল মেনু"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#E4E7EC] grid grid-cols-4 no-print"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
                active ? 'text-[#0D6E5E]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.id === 'annual' ? '১২ মাস' : item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        editingTransaction={editingTx}
        defaultDate={defaultModalDate}
        categories={categories}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onQuickCreateCategory={handleCreateCategory}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'category'
            ? `"${deleteTarget.item.name}" ক্যাটাগরি মুছে ফেলবেন?`
            : 'এই হিসাবটি মুছে ফেলবেন?'
        }
        description={
          deleteTarget?.kind === 'category'
            ? deleteTarget.txCount > 0
              ? `এই ক্যাটাগরিতে চলতি বছরে ${deleteTarget.txCount} টি হিসাব রয়েছে। ক্যাটাগরিটি মুছে ফেললেও পুরনো হিসাবগুলো সংরক্ষিত থাকবে।`
              : 'এই ক্যাটাগরিটি স্থায়ীভাবে মুছে ফেলা হবে।'
            : deleteTarget
              ? `"${deleteTarget.item.title}" হিসাবটি তালিকা থেকে স্থায়ীভাবে মুছে ফেলা হবে।`
              : ''
        }
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-medium shadow-md whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HisabKhataApp />
    </ErrorBoundary>
  );
}
