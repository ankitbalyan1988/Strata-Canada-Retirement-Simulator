import React, { Suspense, useState, useCallback } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import { lazyWithRetry } from '../utils/dynamicImportWithRetry';

const ProfileNarrativeInsightsDrawer = lazyWithRetry(() =>
  import('./ProfileNarrativeInsightsDrawer').then((m) => ({
    default: m.ProfileNarrativeInsightsDrawer
  }))
);

const DrawerLoadingFallback: React.FC = () => (
  <div
    role="dialog"
    aria-label="Loading AI Narrative Insights & Plan Q&A"
    className="fixed bottom-20 right-4 sm:right-5 z-50 flex flex-col items-center justify-center gap-2.5 w-[calc(100vw-2rem)] sm:w-[460px] md:w-[520px] h-[220px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-2xl shadow-slate-950/25 dark:shadow-black/60"
  >
    <Sparkles className="w-5 h-5 text-emerald-500 animate-spin" />
    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
      Opening AI Plan Insights &amp; Q&amp;A…
    </span>
  </div>
);

export const ProfileNarrativeInsights: React.FC = React.memo(() => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [reportHealthStatus, setReportHealthStatus] = useState<
    'strong' | 'caution' | 'at_risk' | null
  >(null);

  const { isBlankProfile, summaryStatus } = useSimulationStore(
    useShallow((state) => {
      const { inputs, summary } = state;
      const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
      const spouse = inputs.spouse;

      const householdAnnualIncome =
        (inputs.currentAnnualIncome || 0) + (isCouple && spouse ? spouse.annualIncome || 0 : 0);

      const currentLiquidPortfolio =
        (inputs.rrspBalance || 0) +
        (inputs.tfsaBalance || 0) +
        (inputs.fhsaBalance || 0) +
        (inputs.nonRegBalance || 0) +
        (inputs.nonRegCustomAccounts || []).reduce((acc, item) => acc + (item.balance || 0), 0) +
        (isCouple && spouse
          ? (spouse.rrspBalance || 0) +
            (spouse.tfsaBalance || 0) +
            (spouse.fhsaBalance || 0) +
            (spouse.nonRegBalance || 0)
          : 0);

      const blank =
        householdAnnualIncome === 0 &&
        currentLiquidPortfolio === 0 &&
        (inputs.targetRetirementSpendingToday || 0) === 0;

      const status: 'strong' | 'caution' | 'at_risk' =
        !summary.isFullyFunded || (summary.unfundedCashflowYearsCount || 0) > 0
          ? 'at_risk'
          : (summary.earlyDepletionYearsCount || 0) > 0
            ? 'caution'
            : 'strong';

      return { isBlankProfile: blank, summaryStatus: status };
    })
  );

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const activeStatus = reportHealthStatus ?? summaryStatus;
  const dotClass =
    activeStatus === 'strong'
      ? 'bg-emerald-400'
      : activeStatus === 'caution'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  return (
    <>
      {/* Support-Chat Style Floating Popup Screen (Lazy-loaded & mounted only when opened) */}
      {isOpen && (
        <Suspense fallback={<DrawerLoadingFallback />}>
          <ProfileNarrativeInsightsDrawer
            onClose={handleClose}
            onReportHealthStatus={setReportHealthStatus}
          />
        </Suspense>
      )}

      {/* Floating Launcher Button (designed to sit inside the bottom-right dock) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close AI Narrative Insights & Q&A' : 'Open AI Narrative Insights & Q&A'}
        title={isOpen ? 'Close AI Plan Insights' : 'AI Narrative Insights & Plan Q&A'}
        className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer text-xs font-semibold border ${
          isOpen
            ? 'bg-slate-800 dark:bg-slate-800 text-white border-slate-700'
            : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white border-slate-800 dark:border-emerald-500/60'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {isOpen ? (
            <X className="w-4 h-4 transition-transform duration-150" />
          ) : (
            <Sparkles className="w-4 h-4 text-emerald-400 dark:text-white group-hover:scale-110 transition-transform" />
          )}
          {!isOpen && !isBlankProfile && (
            <span
              className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-slate-900 dark:ring-emerald-600 ${dotClass}`}
            />
          )}
        </div>
        <span className="whitespace-nowrap">
          {isOpen ? 'Close Insights' : 'Plan Insights & Q&A'}
        </span>
      </button>
    </>
  );
});

ProfileNarrativeInsights.displayName = 'ProfileNarrativeInsights';
