import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import { RetirementMilestoneTimeline } from '../RetirementMilestoneTimeline';
import { RetirementScorecard } from '../RetirementScorecard';
import { SavingsRateIndicator } from '../SavingsRateIndicator';
import { ModuleLoadingFallback } from '../ModuleLoadingFallback';
import { HeroRetirementSlider } from '../HeroRetirementSlider';
import { SavingsPulse } from '../SavingsPulse';
import { NetWorthChart } from '../Charts/NetWorthChart';
import { IncomeStreamChart } from '../Charts/IncomeStreamChart';
import { MarginalTaxBracketChart } from '../Charts/MarginalTaxBracketChart';
import { YearTaxCashflowInspector } from '../YearTaxCashflowInspector';
import { calculateEmployerRrspMatch } from '../../utils/employerMatch';
import { PROVINCIAL_BRACKETS } from '../../utils/canadianTax';
import {
  ChevronDown,
  ChevronUp,
  SearchCheck
} from 'lucide-react';

const NetWorthOverTimeVisualizer = React.lazy(() =>
  import('../Charts/NetWorthOverTimeVisualizer').then((m) => ({ default: m.NetWorthOverTimeVisualizer }))
);

const formatCompactCurrency = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${sign}$${Math.round(abs / 1000)}k`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};

export const MainDashboardTabContent: React.FC = () => {
  const inputs = useSimulationStore(useShallow((state) => state.inputs));
  const summary = useSimulationStore(useShallow((state) => state.optimisticSummary));
  const yearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));

  const activeChartTab = useSimulationStore((state) => state.activeChartTab);
  const setActiveChartTab = useSimulationStore((state) => state.setActiveChartTab);
  const dashboardViewMode = useSimulationStore((state) => state.dashboardViewMode);
  const setDashboardViewMode = useSimulationStore((state) => state.setDashboardViewMode);
  const openYearInspector = useSimulationStore((state) => state.openYearInspector);

  const [netWorthView, setNetWorthView] = useState<'accounts' | 'balanceSheet'>('accounts');
  const [isRoadmapExpanded, setIsRoadmapExpanded] = useState<boolean>(dashboardViewMode === 'detailed');
  const [isSavingsExpanded, setIsSavingsExpanded] = useState<boolean>(dashboardViewMode === 'detailed');

  // Sync expandable drawers when user switches between Executive and Full Detail mode
  useEffect(() => {
    const expandAll = dashboardViewMode === 'detailed';
    setIsRoadmapExpanded(expandAll);
    setIsSavingsExpanded(expandAll);
  }, [dashboardViewMode]);

  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const provinceName = PROVINCIAL_BRACKETS[inputs.province]?.name || inputs.province;

  // Compact live summary metrics for expandable section headers
  const headerMetrics = useMemo(() => {
    const sp = isCouple ? inputs.spouse : undefined;
    const householdIncome = (inputs.currentAnnualIncome || 0) + (sp?.annualIncome || 0);
    const pMatch = calculateEmployerRrspMatch(
      inputs.currentAnnualIncome,
      inputs.rrspAnnualContribution || 0,
      inputs.employerMatch
    );
    const sMatch =
      sp?.employerMatch?.enabled
        ? calculateEmployerRrspMatch(sp.annualIncome, sp.rrspAnnualContribution || 0, sp.employerMatch)
        : 0;

    const firstRow = yearlyResults[0];
    const year1Contributions = firstRow
      ? (firstRow.rrspContribution || 0) +
        (firstRow.tfsaContribution || 0) +
        (firstRow.fhsaContribution || 0) +
        (firstRow.nonRegContribution || 0)
      : (inputs.rrspAnnualContribution || 0) +
        pMatch +
        (inputs.tfsaAnnualContribution || 0) +
        (inputs.fhsaAnnualContribution || 0) +
        (inputs.nonRegAnnualContribution || 0) +
        (sp
          ? (sp.rrspAnnualContribution || 0) +
            sMatch +
            (sp.tfsaAnnualContribution || 0) +
            (sp.fhsaAnnualContribution || 0) +
            (sp.nonRegAnnualContribution || 0)
          : 0);

    // Annualize if Year 1 is partial so the headline savings rate is clean
    const annualContributions =
      firstRow && firstRow.isPartialYear && (firstRow.yearFraction || 0) > 0.01
        ? year1Contributions / firstRow.yearFraction!
        : year1Contributions;

    const savingsRatePct = householdIncome > 0 ? (annualContributions / householdIncome) * 100 : 0;

    return {
      savingsRatePct,
      monthlyContributions: Math.round(annualContributions / 12)
    };
  }, [inputs, isCouple, yearlyResults]);

  const ANALYTICS_TABS: Array<{
    id: 'networth' | 'cashflow' | 'taxbracket' | 'inspector';
    label: string;
  }> = [
    { id: 'networth', label: 'Net Worth' },
    { id: 'cashflow', label: 'Retirement Income' },
    { id: 'taxbracket', label: 'Tax & Brackets' },
    { id: 'inspector', label: 'Year Inspector' }
  ];

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      {/* Compact Executive Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
            Age {inputs.currentAge} → {inputs.retirementAge}
          </span>
          <span aria-hidden="true">·</span>
          <span>{provinceName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Plan to age {inputs.lifeExpectancy}</span>
          {isCouple && (
            <>
              <span aria-hidden="true">·</span>
              <span>Couple household</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Executive vs Full Detail View Switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-xs"
            role="group"
            aria-label="Dashboard detail level"
          >
            <button
              type="button"
              onClick={() => setDashboardViewMode('executive')}
              className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                dashboardViewMode === 'executive'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Executive
            </button>
            <button
              type="button"
              onClick={() => setDashboardViewMode('detailed')}
              className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                dashboardViewMode === 'detailed'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Full Detail
            </button>
          </div>

          {/* Direct Year Inspector Drawer Action */}
          <button
            type="button"
            onClick={() => openYearInspector(inputs.retirementAge)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <SearchCheck className="w-3.5 h-3.5" />
            <span>Inspect Any Year</span>
          </button>
        </div>
      </div>

      {/* 1. Primary Executive Anchor: Financial KPI Scorecard */}
      <RetirementScorecard />

      {/* 2. Unified Interactive Analytics Stage (Single focused viewport instead of 4 stacked charts) */}
      <section
        aria-label="Interactive Plan Analytics"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
      >
        {/* Analytics Workspace Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Analytics views"
          >
            {ANALYTICS_TABS.map((tab) => {
              const isActive = activeChartTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveChartTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {activeChartTab === 'networth' && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setNetWorthView('accounts')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    netWorthView === 'accounts'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  By Account
                </button>
                <button
                  type="button"
                  onClick={() => setNetWorthView('balanceSheet')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    netWorthView === 'balanceSheet'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Assets vs Liabilities
                </button>
              </div>
            )}

            {activeChartTab !== 'inspector' && (
              <button
                type="button"
                onClick={() => setActiveChartTab('inspector')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Drill into any year →
              </button>
            )}
          </div>
        </div>

        {/* Active Analytics Stage Body */}
        <div className="p-3 sm:p-5">
          {activeChartTab === 'networth' && (
            netWorthView === 'accounts' ? (
              <NetWorthChart
                sectionId="netWorthChart"
                yearlyResults={yearlyResults}
                retirementAge={inputs.retirementAge}
                showStressTestToggle={false}
                showWhatIfToggle={false}
                showWhatIfOverlayLine={false}
              />
            ) : (
              <Suspense
                fallback={
                  <ModuleLoadingFallback
                    moduleName="Balance Sheet Visualizer"
                    subtitle="Loading assets versus liabilities projection..."
                    themeColor="emerald"
                  />
                }
              >
                <NetWorthOverTimeVisualizer />
              </Suspense>
            )
          )}

          {activeChartTab === 'cashflow' && (
            <IncomeStreamChart
              yearlyResults={yearlyResults}
              retirementAge={inputs.retirementAge}
            />
          )}

          {activeChartTab === 'taxbracket' && (
            <MarginalTaxBracketChart
              yearlyResults={yearlyResults}
              retirementAge={inputs.retirementAge}
              province={inputs.province}
              isCouple={isCouple}
            />
          )}

          {activeChartTab === 'inspector' && (
            <YearTaxCashflowInspector
              variant="inline"
              onPopOutDrawer={(age) => openYearInspector(age)}
            />
          )}
        </div>
      </section>

      {/* 3. Expandable Executive Detail Sections (Clean summary rows, zero visual clutter by default) */}
      <div className="flex flex-col gap-3">
        {/* Expandable Section A: Retirement Roadmap & Timing Simulator */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setIsRoadmapExpanded((v) => !v)}
            aria-expanded={isRoadmapExpanded}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Retirement Roadmap &amp; Age Simulator
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center gap-2 flex-wrap">
                <span>Retire {inputs.retirementAge}</span>
                <span aria-hidden="true">·</span>
                <span>CPP {inputs.cppStartAge}</span>
                <span aria-hidden="true">·</span>
                <span>OAS {inputs.oasStartAge}</span>
                {summary.coastFireAge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Coast FIRE {summary.coastFireAge}</span>
                  </>
                )}
                {summary.mortgagePayoffAge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Mortgage-Free {summary.mortgagePayoffAge}</span>
                  </>
                )}
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <span>{isRoadmapExpanded ? 'Hide' : 'Expand'}</span>
              {isRoadmapExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {isRoadmapExpanded && (
            <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-6">
              <RetirementMilestoneTimeline />
              <HeroRetirementSlider />
            </div>
          )}
        </section>

        {/* Expandable Section B: Savings Rate & Monthly Goal Pacing */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setIsSavingsExpanded((v) => !v)}
            aria-expanded={isSavingsExpanded}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Savings Rate &amp; Monthly Goal Pacing
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center gap-2 flex-wrap">
                <span>Savings rate {headerMetrics.savingsRatePct.toFixed(1)}%</span>
                <span aria-hidden="true">·</span>
                <span>Contributions ${headerMetrics.monthlyContributions.toLocaleString()}/mo</span>
                <span aria-hidden="true">·</span>
                <span>Est. Nest Egg {formatCompactCurrency(summary.netWorthAtRetirement)}</span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <span>{isSavingsExpanded ? 'Hide' : 'Expand'}</span>
              {isSavingsExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {isSavingsExpanded && (
            <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-6">
              <SavingsRateIndicator />
              <SavingsPulse />
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
