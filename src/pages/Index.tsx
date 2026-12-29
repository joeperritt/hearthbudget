import { useState, useMemo, useCallback, useEffect, lazy, Suspense } from 'react';
import { format, parse } from 'date-fns';
import { Transaction, BudgetCategory, FixedExpense, BudgetTransfer, TabId, GIVING_VARIABLE_CATEGORY, INCOME_CATEGORY, DEPOSIT_CATEGORY, TRANSFER_CATEGORY, CC_PAYMENT_CATEGORY, USER_IGNORE_CATEGORY, PRIOR_MONTH_CATEGORY } from '@/types/budget';
import { useAccounts } from '@/hooks/useAccounts';
import { filterForMonth, useBudgetData, applyOverridesToCategories, applyOverridesToFixed } from '@/hooks/useBudgetData';
import { useBudgetInsights } from '@/hooks/useBudgetInsights';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { onReminderLink } from '@/lib/reminderLink';
import { onBriefLink, takeBriefLink } from '@/lib/briefLink';
import { showsToday } from '@/lib/todayCheck';
import { bucketPerson, buildBucketGroups } from '@/lib/myBuckets';
import type { HomeCardId } from '@/components/home/HomePage';
import { readSnapshot, writeSnapshot } from '@/lib/snapshot';
import { isPreviewing } from '@/lib/preview';
import { creditCardIds, needsAssignment } from '@/lib/needsAssignment';
import { BottomNav } from '@/components/keeper/BottomNav';
import { SideNav, ProfileSidebarItem } from '@/components/keeper/SideNav';

import { HomePage } from '@/components/home/HomePage';
import { KeeperAssistant } from '@/components/assistant/KeeperAssistant';
import { showsAssistant } from '@/lib/floatingButtons';
import { BudgetSubNav } from '@/components/keeper/BudgetSubNav';


const Dashboard = lazy(() => import('@/components/keeper/Dashboard').then(m => ({ default: m.Dashboard })));
const SpendingView = lazy(() => import('@/components/keeper/SpendingView').then(m => ({ default: m.SpendingView })));
const TransactionsView = lazy(() => import('@/components/keeper/TransactionsView').then(m => ({ default: m.TransactionsView })));
const AddTransactionSheet = lazy(() => import('@/components/keeper/AddTransactionSheet').then(m => ({ default: m.AddTransactionSheet })));
const EditTransactionSheet = lazy(() => import('@/components/keeper/EditTransactionSheet').then(m => ({ default: m.EditTransactionSheet })));
const CategoryDetail = lazy(() => import('@/components/keeper/CategoryDetail').then(m => ({ default: m.CategoryDetail })));
const MoveFundsSheet = lazy(() => import('@/components/keeper/MoveFundsSheet').then(m => ({ default: m.MoveFundsSheet })));
const ProfileTab = lazy(() => import('@/components/keeper/ProfileTab').then(m => ({ default: m.ProfileTab })));
const SettingsView = lazy(() => import('@/components/keeper/SettingsView').then(m => ({ default: m.SettingsView })));
const InsightsSection = lazy(() => import('@/components/keeper/InsightsSection').then(m => ({ default: m.InsightsSection })));
const AskAIChatSheet = lazy(() => import('@/components/keeper/AskAIChatSheet').then(m => ({ default: m.AskAIChatSheet })));
const BankConnectionView = lazy(() => import('@/components/keeper/BankConnectionView').then(m => ({ default: m.BankConnectionView })));
const SecurityView = lazy(() => import('@/components/keeper/SecurityView').then(m => ({ default: m.SecurityView })));
const TodayPage = lazy(() => import('@/components/today/TodayPage').then(m => ({ default: m.TodayPage })));
const ClaudeConnectionView = lazy(() => import('@/components/keeper/ClaudeConnectionView').then(m => ({ default: m.ClaudeConnectionView })));
const NotificationsView = lazy(() => import('@/components/keeper/NotificationsView').then(m => ({ default: m.NotificationsView })));
const SpendingTrendsView = lazy(() => import('@/components/keeper/SpendingTrendsView').then(m => ({ default: m.SpendingTrendsView })));
const BudgetTabView = lazy(() => import('@/components/keeper/BudgetTabView').then(m => ({ default: m.BudgetTabView })));
const RetreatHub = lazy(() => import('@/components/retreat/RetreatHub').then(m => ({ default: m.RetreatHub })));
const CalendarSettingsView = lazy(() => import('@/components/home/CalendarSettingsView').then(m => ({ default: m.CalendarSettingsView })));

const ScreenLoader = () => (
  <div className="p-6 space-y-3 animate-pulse" aria-label="Loading">
    <div className="h-6 w-40 rounded bg-muted" />
    <div className="h-24 rounded-xl bg-muted" />
    <div className="h-24 rounded-xl bg-muted" />
  </div>
);

type ProfileSubView = 'menu' | 'settings' | 'bank-connections' | 'trends' | 'security' | 'calendars' | 'notifications' | '2717' | 'claude';

const Index = () => {
  const {
    categories, fixedExpenses, transactions, transfers, ensureMonths,
    activeMonth, loading, householdId,
    addTransactions, deleteTransaction, addTransfer, deleteTransfer,
    updateCategories, updateFixedExpenses, startNewMonth,
    addCategoryForMonth, addFixedExpenseForMonth,
    removeCategoryFromMonth, removeFixedExpenseFromMonth,
    planningData, updatePlanningData,
    monthAmountOverrides, setMonthAmountOverride,
    moveCategoryToFixed, moveFixedToCategory,
    setCategoryNotesRequired, setFixedNotesRequired,
  } = useBudgetData();

  const { accounts } = useAccounts();
  const cardIds = useMemo(() => creditCardIds(accounts), [accounts]);

  // Lightweight unassigned count so Home's Budget pill shows before all transactions load.
  const { user, profile, isAdmin, preview } = useAuth();
  // The Today tab is Joe's only, and never part of a "View as" preview.
  const showToday = showsToday({ isAdmin, preview });
  const [quickUnassigned, setQuickUnassigned] = useState(() => {
    const n = readSnapshot<number>(user?.id, 'budget-unassigned');
    return typeof n === 'number' && n >= 0 ? n : 0;
  });
  useEffect(() => {
    if (!householdId || !loading) return;
    let cancelled = false;
    (async () => {
      const { data: hh } = await supabase.from('households').select('active_month').eq('id', householdId).maybeSingle();
      const month = (hh?.active_month as string | undefined) || format(new Date(), 'yyyy-MM');
      const { count } = await supabase.from('transactions').select('id', { count: 'exact', head: true })
        .eq('household_id', householdId).eq('budget_month', month).eq('category_slug', 'unassigned')
        .eq('transaction_type', 'expense').eq('is_transfer_to_savings', false);
      // Unassigned card refunds also need assigning (card payments stay excluded).
      const { data: credits } = await supabase.from('transactions').select('account, description, category_slug, transaction_type, is_transfer_to_savings')
        .eq('household_id', householdId).eq('budget_month', month).eq('category_slug', 'unassigned').eq('transaction_type', 'deposit');
      const refunds = (credits ?? []).filter(r => needsAssignment({ categoryId: r.category_slug, transactionType: r.transaction_type as never, account: r.account, description: r.description, isTransferToSavings: r.is_transfer_to_savings }, cardIds)).length;
      if (!cancelled && count !== null) { const n = count + refunds; setQuickUnassigned(n); writeSnapshot(user?.id, 'budget-unassigned', n); }
    })();
    return () => { cancelled = true; };
  }, [householdId, loading, user?.id, cardIds]);

  const [householdMembers, setHouseholdMembers] = useState<{ primaryName: string; partnerName: string | null }>({ primaryName: '', partnerName: null });
  useEffect(() => {
    if (!householdId || !user) return;
    supabase
      .from('profiles')
      .select('user_id, display_name')
      .eq('household_id', householdId)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const me = data.find(p => p.user_id === user.id);
        const other = data.find(p => p.user_id !== user.id);
        setHouseholdMembers({
          primaryName: me?.display_name || '',
          partnerName: other?.display_name || null,
        });
      });
  }, [householdId, user]);

  // On-open fallback sync: if the most recent successful sync for this household
  // is more than 4 hours old (or never), kick off a background sync. We don't
  // block the UI — realtime subscriptions reflect new transactions automatically.
  const [resumeTick, setResumeTick] = useState(0);
  useEffect(() => {
    // Quiet refresh every time the app comes back to the foreground (at most every 10 seconds).
    let last = Date.now();
    const fire = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 10_000) return;
      last = Date.now();
      setResumeTick(t => t + 1);
      window.dispatchEvent(new Event('perritt-resume'));
      window.dispatchEvent(new Event('keeper-calendar-refresh'));
    };
    document.addEventListener('visibilitychange', fire);
    window.addEventListener('focus', fire);
    window.addEventListener('pageshow', fire);
    return () => { document.removeEventListener('visibilitychange', fire); window.removeEventListener('focus', fire); window.removeEventListener('pageshow', fire); };
  }, []);

  useEffect(() => {
    if (!householdId || isPreviewing()) return; // a preview never starts a bank sync
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('plaid_items')
        .select('last_successful_sync_at')
        .eq('household_id', householdId)
        .order('last_successful_sync_at', { ascending: false, nullsFirst: false })
        .limit(1);
      if (cancelled) return;
      const last = data?.[0]?.last_successful_sync_at as string | null | undefined;
      const fourHoursMs = 4 * 60 * 60 * 1000;
      const stale = !last || (Date.now() - new Date(last).getTime()) > fourHoursMs;
      if (!stale) return;
      try {
        await supabase.functions.invoke('auto-sync-all-households', {
          body: { household_id: householdId },
        });
      } catch (e) {
        console.warn('On-open background sync failed:', e);
      }
    })();
    return () => { cancelled = true; };
  }, [householdId, resumeTick]);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  // Increments whenever Home is tapped so HomePage remounts and mobile starts on Calendar.
  const [homeResetKey, setHomeResetKey] = useState(0);
  // A reminder tapped while the app was open on another screen: go to Home (To Do opens the sheet).
  useEffect(() => onReminderLink(() => { setSelectedCategoryId(null); setSelectedFixedExpenseId(null); setActiveTab('home'); }), []);
  // A tapped morning-brief push opens the Today tab (captured at startup, or sent by the service worker while open).
  const [briefLinkTick, setBriefLinkTick] = useState(0);
  useEffect(() => onBriefLink(() => setBriefLinkTick(t => t + 1)), []);
  useEffect(() => {
    if (!showToday || !takeBriefLink()) return;
    setSelectedCategoryId(null); setSelectedFixedExpenseId(null); setActiveTab('today');
  }, [showToday, briefLinkTick]);
  // Which Home widget to open on when a Today chip sends Joe there.
  const [homeStartTab, setHomeStartTab] = useState<HomeCardId | null>(null);
  const [activityInitialFilter, setActivityInitialFilter] = useState<string | undefined>(undefined);

  // Allow other components (e.g. Dashboard reconnect banner) to navigate to
  // the Bank Connections screen via a global event.
  useEffect(() => {
    const handler = () => {
      setActiveTab('profile');
      setProfileSubView('bank-connections');
    };
    window.addEventListener('open-bank-connections', handler);
    return () => window.removeEventListener('open-bank-connections', handler);
  }, []);
  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editingSplitSiblings, setEditingSplitSiblings] = useState<Transaction[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedFixedExpenseId, setSelectedFixedExpenseId] = useState<string | null>(null);
  const [moveFundsCategoryId, setMoveFundsCategoryId] = useState<string | null>(null);
  const [moveFundsFixedId, setMoveFundsFixedId] = useState<string | null>(null);
  const [moveFundsGlobalOpen, setMoveFundsGlobalOpen] = useState(false);
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('menu');
  const [budgetSubView, setBudgetSubView] = useState<'main' | 'settings'>('main');
  const [budgetTargetMonth, setBudgetTargetMonth] = useState<string | undefined>(undefined);
  const [askAIOpen, setAskAIOpen] = useState(false);
  const [askAIContext, setAskAIContext] = useState<{ label: string; preface: string }>({ label: '', preface: '' });
  const [budgetEntryFromMore, setBudgetEntryFromMore] = useState(false);
  const [budgetEntryFromSpending, setBudgetEntryFromSpending] = useState(false);

  const budgetReady = !loading && !!activeMonth;
  const monthKey = activeMonth;
  const monthLabel = useMemo(() => {
    if (!activeMonth) return '';
    try {
      const d = new Date(activeMonth + '-01T00:00:00');
      return format(d, 'MMMM yyyy');
    } catch {
      return activeMonth;
    }
  }, [activeMonth]);

  const currentMonthDate = useMemo(() => {
    if (!activeMonth) return new Date();
    try {
      return new Date(activeMonth + '-01T00:00:00');
    } catch {
      return new Date();
    }
  }, [activeMonth]);

  const monthTransactions = useMemo(
    () => transactions.filter(t => t.budgetMonth === monthKey),
    [transactions, monthKey]
  );

  const activeMonthCategories = useMemo(
    () => applyOverridesToCategories(filterForMonth(categories, monthKey), monthKey, monthAmountOverrides),
    [categories, monthKey, monthAmountOverrides]
  );

  const activeMonthFixedExpenses = useMemo(
    () => applyOverridesToFixed(filterForMonth(fixedExpenses, monthKey), monthKey, monthAmountOverrides),
    [fixedExpenses, monthKey, monthAmountOverrides]
  );

  const monthTransfers = useMemo(
    () => transfers.filter(t => t.date.startsWith(monthKey)),
    [transfers, monthKey]
  );

  const isExcluded = (t: Transaction) => t.isTransferToSavings || t.transactionType === 'income' || t.transactionType === 'deposit' || t.transactionType === 'cc-payment' || t.transactionType === 'transfer' || t.categoryId === INCOME_CATEGORY || t.categoryId === DEPOSIT_CATEGORY || t.categoryId === TRANSFER_CATEGORY || t.categoryId === CC_PAYMENT_CATEGORY || t.categoryId === USER_IGNORE_CATEGORY || t.categoryId === PRIOR_MONTH_CATEGORY;

  const budgetTransactions = useMemo(
    () => monthTransactions.filter(t => !isExcluded(t) && t.transactionType === 'expense'),
    [monthTransactions]
  );

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    budgetTransactions.forEach(t => {
      map[t.categoryId] = (map[t.categoryId] || 0) + t.amount;
    });
    monthTransactions.filter(t => t.transactionType === 'budget-adjustment').forEach(t => {
      map[t.categoryId] = (map[t.categoryId] || 0) - t.amount;
    });
    monthTransactions.filter(t => t.transactionType === 'deposit' && t.categoryId !== DEPOSIT_CATEGORY && t.categoryId !== INCOME_CATEGORY && t.categoryId !== TRANSFER_CATEGORY && t.categoryId !== CC_PAYMENT_CATEGORY).forEach(t => {
      map[t.categoryId] = (map[t.categoryId] || 0) - Math.abs(t.amount);
    });
    return map;
  }, [budgetTransactions, monthTransactions]);

  const transferAdjustments = useMemo(() => {
    const map: Record<string, number> = {};
    monthTransfers.forEach(t => {
      map[t.fromCategoryId] = (map[t.fromCategoryId] || 0) - t.amount;
      map[t.toCategoryId] = (map[t.toCategoryId] || 0) + t.amount;
    });
    return map;
  }, [monthTransfers]);

  const variableCategoryIds = useMemo(() => new Set(activeMonthCategories.map(c => c.id)), [activeMonthCategories]);
  const totalVariableBudget = activeMonthCategories.reduce((s, c) => s + c.budgeted, 0);
  const totalVariableSpent = useMemo(() => {
    const rawSpent = Object.entries(spentByCategory)
      .filter(([id]) => variableCategoryIds.has(id))
      .reduce((s, [, v]) => s + v, 0);
    const varTransferAdj = activeMonthCategories.reduce((s, c) => s + (transferAdjustments[c.id] || 0), 0);
    return rawSpent - varTransferAdj;
  }, [spentByCategory, variableCategoryIds, activeMonthCategories, transferAdjustments]);
  const totalFixedAll = activeMonthFixedExpenses.reduce((s, e) => s + e.amount, 0);

  const allFixedSpent = useMemo(() => {
    const ids = new Set(activeMonthFixedExpenses.map(e => e.id));
    const rawSpent = Object.entries(spentByCategory)
      .filter(([id]) => ids.has(id))
      .reduce((s, [, v]) => s + v, 0);
    const fixedTransferAdj = activeMonthFixedExpenses.reduce((s, e) => s + (transferAdjustments[e.id] || 0), 0);
    return rawSpent - fixedTransferAdj;
  }, [spentByCategory, activeMonthFixedExpenses, transferAdjustments]);

  const totalBudget = totalVariableBudget + totalFixedAll;

  const assignedCategoryIds = useMemo(() => {
    const ids = new Set(activeMonthCategories.map(c => c.id));
    activeMonthFixedExpenses.forEach(e => ids.add(e.id));
    return ids;
  }, [activeMonthCategories, activeMonthFixedExpenses]);

  const accountSpending = useMemo(() => {
    return accounts.map(acct => ({
      label: acct.label,
      type: acct.type,
      amount: monthTransactions
        .filter(t => t.account === acct.id && t.transactionType === 'expense' && assignedCategoryIds.has(t.categoryId))
        .reduce((s, t) => s + t.amount, 0),
    }));
  }, [accounts, monthTransactions, assignedCategoryIds]);

  const totalPayoffs = useMemo(
    () => monthTransactions.filter(t => accounts.some(a => a.type === 'credit_card' && a.id === t.account) && t.transactionType === 'cc-payment' && t.categoryId !== USER_IGNORE_CATEGORY).reduce((s, t) => s + Math.abs(t.amount), 0),
    [monthTransactions, accounts]
  );

  const unassignedTransactions = useMemo(
    () => monthTransactions.filter(t => needsAssignment(t, cardIds)),
    [monthTransactions, cardIds]
  );

  useEffect(() => {
    if (budgetReady) writeSnapshot(user?.id, 'budget-unassigned', unassignedTransactions.length);
  }, [budgetReady, unassignedTransactions.length, user?.id]);

  const {
    insights, loading: insightsLoading, error: insightsError, lastUpdated: insightsLastUpdated,
    hasCached: insightsHasCached, generateInsights,
    bigPictureInsights, bigPictureLoading, bigPictureError, bigPictureLastUpdated,
    bigPictureHasCached, generateBigPicture,
    chatMessages, chatLoading, sendChatMessage, clearChat,
  } = useBudgetInsights(
    activeMonth, activeMonthCategories, activeMonthFixedExpenses, monthTransactions,
    spentByCategory, transferAdjustments, accountSpending, unassignedTransactions.length, totalBudget,
    householdId, planningData,
  );

  // Buckets on this person's Budget home that are over, for the Today tab's check.
  const overBuckets = useMemo(() => {
    if (!budgetReady || !showToday) return null;
    const cats = activeMonthCategories.map(c => ({ id: c.id, name: c.name, budgeted: c.budgeted }));
    const fixed = activeMonthFixedExpenses.map(e => ({ id: e.id, name: e.name, budgeted: e.amount }));
    return buildBucketGroups({ person: bucketPerson(profile?.display_name), showOther: false, categories: cats, fixed, spent: spentByCategory, adjustments: transferAdjustments })
      .flatMap(g => g.rows).filter(r => r.remaining < 0).map(r => ({ name: r.name, remaining: r.remaining }));
  }, [budgetReady, showToday, activeMonthCategories, activeMonthFixedExpenses, profile?.display_name, spentByCategory, transferAdjustments]);

  const handleAddTransactions = async (txns: Omit<Transaction, 'id'>[]) => {
    try {
      await addTransactions(txns);
      const { toast } = await import('sonner');
      toast.success(txns.length > 1 ? `${txns.length} transactions added` : 'Transaction added');
      setShowAddTransaction(false);
    } catch (err: any) {
      const { toast } = await import('sonner');
      toast.error(err?.message || 'Failed to save transaction. Please try again.');
    }
  };

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    // Re-tapping Home always opens it back on the Calendar view on mobile.
    if (tab === 'home') { setHomeStartTab(null); setHomeResetKey(k => k + 1); }
    if (tab === 'profile') setProfileSubView('menu');
    if (tab === 'budget') setBudgetSubView('main');
  };

  const handleGoToTransaction = useCallback((transactionId: string) => {
    setSelectedCategoryId(null);
    setSelectedFixedExpenseId(null);
    setActiveTab('transactions');
    setTimeout(() => {
      const tx = transactions.find(t => t.id === transactionId);
      if (tx) {
        const siblings = transactions.filter(
          t => t.id !== tx.id && t.description === tx.description && t.date === tx.date && t.account === tx.account && t.transactionType === 'expense'
        );
        if (siblings.length > 0 && tx.transactionType === 'expense') {
          setEditingTransaction(tx);
          setEditingSplitSiblings([tx, ...siblings]);
        } else {
          setEditingTransaction(tx);
          setEditingSplitSiblings([]);
        }
      }
      const el = document.getElementById(`tx-${transactionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-accent', 'ring-offset-2', 'ring-offset-background');
        setTimeout(() => el.classList.remove('ring-2', 'ring-accent', 'ring-offset-2', 'ring-offset-background'), 2000);
      }
    }, 200);
  }, [transactions]);

  // Navigate to Budget tab with a specific month preselected
  const navigateToBudget = useCallback((monthKey: string) => {
    setBudgetTargetMonth(monthKey);
    setBudgetSubView('main');
    setActiveTab('budget');
  }, []);

  const needsBudget = activeTab === 'dashboard' || activeTab === 'variable' || activeTab === 'transactions' || activeTab === 'budget' || (activeTab === 'profile' && profileSubView === 'trends');

  if (budgetReady && selectedCategoryId) {
    const cat = activeMonthCategories.find(c => c.id === selectedCategoryId);
    if (cat) {
      return (
        <Suspense fallback={<ScreenLoader />}><CategoryDetail
          category={{ id: cat.id, name: cat.name, budgeted: cat.budgeted }}
          categories={activeMonthCategories}
          fixedExpenses={activeMonthFixedExpenses}
          transactions={budgetTransactions.filter(t => t.categoryId === cat.id)}
          deposits={monthTransactions.filter(t => t.transactionType === 'deposit' && t.categoryId === cat.id)}
          transfers={monthTransfers}
          spent={spentByCategory[cat.id] || 0}
          transferAdjustment={transferAdjustments[cat.id] || 0}
          onBack={() => setSelectedCategoryId(null)}
          onDeleteTransaction={deleteTransaction}
          onDeleteTransfer={deleteTransfer}
          onGoToTransaction={handleGoToTransaction}
          accounts={accounts}
        /></Suspense>
      );
    }
  }

  if (budgetReady && selectedFixedExpenseId) {
    const exp = activeMonthFixedExpenses.find(e => e.id === selectedFixedExpenseId);
    if (exp) {
      const fixedTransactions = monthTransactions.filter(t => t.categoryId === exp.id && t.transactionType === 'expense');
      const fixedDeposits = monthTransactions.filter(t => t.transactionType === 'deposit' && t.categoryId === exp.id);
      const expFixedSpent = fixedTransactions.reduce((s, t) => s + t.amount, 0) - fixedDeposits.reduce((s, d) => s + Math.abs(d.amount), 0);
      return (
        <Suspense fallback={<ScreenLoader />}><CategoryDetail
          category={{ id: exp.id, name: exp.name, budgeted: exp.amount }}
          categories={activeMonthCategories}
          fixedExpenses={activeMonthFixedExpenses}
          transactions={fixedTransactions}
          deposits={fixedDeposits}
          transfers={monthTransfers}
          spent={expFixedSpent}
          transferAdjustment={transferAdjustments[exp.id] || 0}
          onBack={() => setSelectedFixedExpenseId(null)}
          onDeleteTransaction={deleteTransaction}
          onDeleteTransfer={deleteTransfer}
          onGoToTransaction={handleGoToTransaction}
          accounts={accounts}
        /></Suspense>
      );
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SideNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        activeProfileItem={activeTab === 'profile' && profileSubView !== 'menu' ? (profileSubView as ProfileSidebarItem) : null}
        onSelectProfileItem={(item) => { setActiveTab('profile'); setProfileSubView(item as ProfileSubView); }}
        showToday={showToday}
      />
      <div className="flex-1 overflow-y-auto pb-24 lg:pb-10 lg:pt-10 lg:pl-[220px]">
        <div className="lg:px-12 xl:px-16 lg:[&>*]:max-w-none lg:[&>*]:mx-0 lg:[&>*]:w-full">
        <Suspense fallback={<ScreenLoader />}>
        {!budgetReady && needsBudget && <ScreenLoader />}
        {activeTab === 'home' && (
          <HomePage
            key={homeResetKey}
            restoreLastTab={homeResetKey === 0}
            startTab={homeStartTab}
            onOpenToday={() => setActiveTab('today')}
            onOpenCalendarSettings={() => { setActiveTab('profile'); setProfileSubView('calendars'); }}
            unassignedCount={budgetReady ? unassignedTransactions.length : quickUnassigned}
            onOpenUnassigned={() => {
              setActivityInitialFilter('unassigned');
              setActiveTab('transactions');
            }}
          />
        )}
        {activeTab === 'today' && showToday && (
          <TodayPage
            unassignedCount={budgetReady ? unassignedTransactions.length : quickUnassigned}
            overBuckets={overBuckets}
            onOpen={(target) => {
              if (target === 'unassigned') { setActivityInitialFilter('unassigned'); setActiveTab('transactions'); }
              else if (target === 'budget') setActiveTab('dashboard');
              else { setHomeStartTab(target === 'goals' ? 'goals' : 'todo'); setHomeResetKey(k => k + 1); setActiveTab('home'); }
            }}
          />
        )}
        {budgetReady && (activeTab === 'dashboard' || activeTab === 'variable' || activeTab === 'transactions') && (
          <BudgetSubNav activeTab={activeTab} onTabChange={handleTabChange} />
        )}
        {budgetReady && activeTab === 'dashboard' && (
          <Dashboard
            monthLabel={monthLabel}
            onAddTransaction={() => setShowAddTransaction(true)}
            accountSpending={accountSpending}
            totalPayoffs={totalPayoffs}
            unassignedTransactions={unassignedTransactions}
            onEditTransaction={setEditingTransaction}
            categories={activeMonthCategories}
            fixedExpenses={activeMonthFixedExpenses}
            spentByCategory={spentByCategory}
            transferAdjustments={transferAdjustments}
            onSelectCategory={setSelectedCategoryId}
            onSelectFixedExpense={setSelectedFixedExpenseId}
            accounts={accounts}
            monthTransactions={monthTransactions}
            totalBudget={totalBudget}
            totalVariableSpent={totalVariableSpent}
            totalFixedSpent={allFixedSpent}
            onSyncComplete={() => {}}
            onViewAllUnassigned={() => {
              setActivityInitialFilter('unassigned');
              setActiveTab('transactions');
            }}
            onViewAllActivity={() => {
              setActivityInitialFilter(undefined);
              setActiveTab('transactions');
            }}
            insightsSection={
              <InsightsSection
                insights={insights}
                loading={insightsLoading}
                error={insightsError}
                lastUpdated={insightsLastUpdated}
                hasCached={insightsHasCached}
                onGenerate={generateInsights}
                onAskAI={() => {
                  clearChat();
                  setAskAIContext({
                    label: `${monthLabel} budget — Home insights`,
                    preface: `The user is on the Home tab looking at insights for ${monthLabel}. Total budget ${totalBudget.toFixed(2)}, variable spent ${totalVariableSpent.toFixed(2)} of ${totalVariableBudget.toFixed(2)}, fixed spent ${allFixedSpent.toFixed(2)} of ${totalFixedAll.toFixed(2)}.`,
                  });
                  setAskAIOpen(true);
                }}
              />
            }
          />
        )}
        {budgetReady && activeTab === 'variable' && (
          <SpendingView
            categories={activeMonthCategories}
            fixedExpenses={activeMonthFixedExpenses}
            transactions={monthTransactions}
            spentByCategory={spentByCategory}
            transferAdjustments={transferAdjustments}
            onSelectCategory={(id) => setSelectedCategoryId(id)}
            onSelectFixedExpense={(id) => setSelectedFixedExpenseId(id)}
            onMoveFunds={id => setMoveFundsCategoryId(id)}
            onMoveFundsFixed={id => setMoveFundsFixedId(id)}
            onOpenTransfer={() => setMoveFundsGlobalOpen(true)}
            monthLabel={monthLabel}
            totalBudget={totalBudget}
            variableBudget={totalVariableBudget}
            variableSpent={totalVariableSpent}
            fixedTotal={totalFixedAll}
            fixedSpent={allFixedSpent}
            onEditBudget={() => { setBudgetEntryFromSpending(true); setBudgetSubView('main'); setActiveTab('budget'); }}
            householdMembers={householdMembers}
          />
        )}
        {budgetReady && activeTab === 'transactions' && (
          <TransactionsView
            allTransactions={transactions}
            onViewMonth={(m: string) => ensureMonths([m])}
            allTransfers={transfers}
            categories={categories}
            fixedExpenses={fixedExpenses}
            initialMonth={activeMonth}
            onAddTransaction={() => setShowAddTransaction(true)}
            onDeleteTransaction={deleteTransaction}
            onEditTransaction={(tx, splitSiblings) => {
              setEditingTransaction(tx);
              setEditingSplitSiblings(splitSiblings || []);
            }}
            accounts={accounts}
            initialFilter={activityInitialFilter}
          />
        )}

        {/* Budget Tab (now lives inside More) */}
        {budgetReady && activeTab === 'budget' && budgetSubView === 'main' && (
          <BudgetTabView
            categories={categories}
            fixedExpenses={fixedExpenses}
            currentMonth={currentMonthDate}
            onUpdateCategories={updateCategories}
            onUpdateFixedExpenses={updateFixedExpenses}
            onAddCategoryForMonth={addCategoryForMonth}
            onAddFixedExpenseForMonth={addFixedExpenseForMonth}
            onRemoveCategoryFromMonth={removeCategoryFromMonth}
            onRemoveFixedExpenseFromMonth={removeFixedExpenseFromMonth}
            unassignedCount={unassignedTransactions.length}
            spentByCategory={spentByCategory}
            transferAdjustments={transferAdjustments}
            monthTransactions={monthTransactions}
            planningData={planningData}
            onUpdatePlanningData={updatePlanningData}
            initialViewMonth={budgetTargetMonth}
            activeMonth={activeMonth}
            monthAmountOverrides={monthAmountOverrides}
            onSetMonthAmountOverride={setMonthAmountOverride}
            onMoveCategoryToFixed={moveCategoryToFixed}
            onMoveFixedToCategory={moveFixedToCategory}
            onSetCategoryNotesRequired={setCategoryNotesRequired}
            onSetFixedNotesRequired={setFixedNotesRequired}
            onBack={() => {
              if (budgetEntryFromSpending) {
                setBudgetEntryFromSpending(false);
                setActiveTab('variable');
              } else if (budgetEntryFromMore) {
                setBudgetEntryFromMore(false);
                setActiveTab('profile');
                setProfileSubView('menu');
              } else {
                setActiveTab('dashboard');
              }
            }}
            onOpenProfile={() => {
              if (budgetEntryFromMore) setBudgetEntryFromMore(false);
              setProfileSubView('menu');
              setActiveTab('profile');
            }}
          />
        )}

        {/* More Tab */}
        {activeTab === 'profile' && profileSubView === 'menu' && (
          <ProfileTab onSelect={(tab) => {
            if (tab === 'budget-setup') {
              setBudgetEntryFromMore(true);
              setBudgetSubView('main');
              setActiveTab('budget');
              return;
            }
            // Everything else is a sub-view inside the More tab.
            setProfileSubView(tab as ProfileSubView);
          }} householdId={householdId} />
        )}
        {activeTab === 'profile' && profileSubView === 'bank-connections' && (
          <BankConnectionView onBack={() => setProfileSubView('menu')} />
        )}
        {/* AI Advisor removed — use contextual Ask AI buttons instead */}
        {budgetReady && activeTab === 'profile' && profileSubView === 'trends' && (
          <SpendingTrendsView
            activeMonth={activeMonth}
            categories={activeMonthCategories}
            fixedExpenses={activeMonthFixedExpenses}
            spentByCategory={spentByCategory}
            onBack={() => setProfileSubView('menu')}
          />
        )}
        {activeTab === 'profile' && profileSubView === 'calendars' && (
          <CalendarSettingsView onBack={() => setProfileSubView('menu')} />
        )}
        {activeTab === 'profile' && profileSubView === 'notifications' && (
          <NotificationsView onBack={() => setProfileSubView('menu')} />
        )}
        {activeTab === 'profile' && profileSubView === 'claude' && (
          <ClaudeConnectionView onBack={() => setProfileSubView('menu')} />
        )}
        {activeTab === 'profile' && profileSubView === '2717' && (
          <RetreatHub onBack={() => setProfileSubView('menu')} />
        )}
        {activeTab === 'profile' && profileSubView === 'security' && (
          <SecurityView onBack={() => setProfileSubView('menu')} />
        )}
        </Suspense>
        </div>
      </div>

      <BottomNav activeTab={activeTab} onTabChange={handleTabChange} showToday={showToday} />
      {showsAssistant(activeTab) && <KeeperAssistant />}

      {budgetReady && (
      <Suspense fallback={null}>
      <AddTransactionSheet
        open={showAddTransaction}
        onOpenChange={setShowAddTransaction}
        categories={activeMonthCategories}
        fixedExpenses={activeMonthFixedExpenses}
        onAdd={handleAddTransactions}
        monthTransactions={monthTransactions}
        accounts={accounts}
        transferAdjustments={transferAdjustments}
      />

      <EditTransactionSheet
        transaction={editingTransaction}
        open={!!editingTransaction}
        onOpenChange={open => { if (!open) { setEditingTransaction(null); setEditingSplitSiblings([]); } }}
        categories={categories}
        fixedExpenses={fixedExpenses}
        activeMonth={activeMonth}
        monthTransactions={monthTransactions}
        splitSiblings={editingSplitSiblings}
        accounts={accounts}
        allTransactions={transactions}
        transferAdjustments={transferAdjustments}
        monthAmountOverrides={monthAmountOverrides}
      />

      {moveFundsCategoryId && (
        <MoveFundsSheet
          open={!!moveFundsCategoryId}
          onOpenChange={open => { if (!open) setMoveFundsCategoryId(null); }}
          categories={activeMonthCategories}
          fixedExpenses={activeMonthFixedExpenses}
          fromCategoryId={moveFundsCategoryId}
          onMove={addTransfer}
          monthTransactions={monthTransactions}
          transferAdjustments={transferAdjustments}
        />
      )}

      {moveFundsFixedId && (
        <MoveFundsSheet
          open={!!moveFundsFixedId}
          onOpenChange={open => { if (!open) setMoveFundsFixedId(null); }}
          categories={activeMonthCategories}
          fixedExpenses={activeMonthFixedExpenses}
          fromCategoryId={moveFundsFixedId}
          onMove={addTransfer}
          monthTransactions={monthTransactions}
          transferAdjustments={transferAdjustments}
        />
      )}

      {/* Global Transfer Between Buckets — no preset From, user picks both. */}
      <MoveFundsSheet
        open={moveFundsGlobalOpen}
        onOpenChange={setMoveFundsGlobalOpen}
        categories={activeMonthCategories}
        fixedExpenses={activeMonthFixedExpenses}
        onMove={addTransfer}
        monthTransactions={monthTransactions}
        transferAdjustments={transferAdjustments}
      />

      <AskAIChatSheet
        open={askAIOpen}
        onOpenChange={(o) => { setAskAIOpen(o); if (!o) clearChat(); }}
        contextLabel={askAIContext.label}
        contextPreface={askAIContext.preface}
        chatMessages={chatMessages}
        chatLoading={chatLoading}
        onSendMessage={sendChatMessage}
      />
      </Suspense>
      )}
    </div>
  );
};

export default Index;
