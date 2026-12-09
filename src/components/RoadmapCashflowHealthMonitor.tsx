import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  ShieldAlert,
  SlidersHorizontal,
  Table,
  TrendingDown
} from 'lucide-react';
import { RetirementInputs, SimulationSummary, YearSimulationResult } from '../types/retirement';
import { useSimulationStore } from '../store/useSimulationStore';
import {
  getBufferAccountLabel,
  resolveCashflowBufferOrder
} from '../utils/engine/calculateLifeEvents';

interface RoadmapCashflowHealthMonitorProps {
  inputs: RetirementInputs;
  summary: SimulationSummary;
  yearlyResults: YearSimulationResult[];
  onInspectAge?: (age: number) => void;
}

const formatCur = (val: number) => {
  if (Math.abs(val) >= 1_000_000) {
    return `$${(val / 1_000_000).toFixed(2)}M`;
  }
  return `$${Math.round(val).toLocaleString()}`;
};

export const RoadmapCashflowHealthMonitor: React.FC<RoadmapCashflowHealthMonitorProps> = React.memo(
  ({ inputs, summary, yearlyResults, onInspectAge }) => {
    const setActiveView = useSimulationStore((state) => state.setActiveView);
    const setActiveInputTab = useSimulationStore((state) => state.setActiveInputTab);
    const setActiveDashboardTab = useSimulationStore((state) => state.setActiveDashboardTab);

    const activeBufferOrder = useMemo(
      () => resolveCashflowBufferOrder(inputs.cashflowDeficitBufferOrder),
      [inputs.cashflowDeficitBufferOrder]
    );

    const earlyDepletionStartAge = summary.earlyDepletionStartAge ?? null;
    const earlyDepletionYearsCount = summary.earlyDepletionYearsCount ?? 0;
    const totalEarlyDepletionDrawn = summary.totalEarlyDepletionDrawn ?? 0;
    const earlyByAccount = summary.earlyDepletionByAccount ?? { nonReg: 0, tfsa: 0, rrsp: 0 };

    const firstUnfundedAge = summary.firstUnfundedCashflowAge ?? null;
    const unfundedYearsCount = summary.unfundedCashflowYearsCount ?? 0;
    const totalUnfundedGap = summary.totalUnfundedCashflowGap ?? 0;
    const portfolioDepletionAge = summary.portfolioDepletionAge ?? null;

    const hasEarlyDepletion = earlyDepletionStartAge !== null && earlyDepletionYearsCount > 0;
    const hasUnfundedShortfall = unfundedYearsCount > 0 || portfolioDepletionAge !== null;

    const yearsEarlierThanPlanned = hasEarlyDepletion
      ? Math.max(0, inputs.retirementAge - earlyDepletionStartAge!)
      : 0;

    // Identify total retirement buffer draws across all accounts as well
    const retirementBufferTotals = useMemo(() => {
      let nonReg = 0;
      let tfsa = 0;
      let rrsp = 0;
      for (const yr of yearlyResults) {
        if (yr.isRetired && (yr.deficitBufferDrawTotal || 0) > 0) {
          nonReg += yr.deficitBufferNonReg || 0;
          tfsa += yr.deficitBufferTfsa || 0;
          rrsp += yr.deficitBufferRrsp || 0;
        }
      }
      return { nonReg, tfsa, rrsp, total: nonReg + tfsa + rrsp };
    }, [yearlyResults]);

    // First calendar year for key trigger ages
    const getCalendarYear = (age: number) => {
      const match = yearlyResults.find((y) => y.age === age);
      return match ? 2026 + Math.max(0, match.year - 1) : 2026 + Math.max(0, age - inputs.currentAge);
    };

    // Determine which accounts actually absorbed early depletion
    const depletedAccountChips = useMemo(() => {
      const chips: Array<{ label: string; amount: number; colorClass: string }> = [];
      if (earlyByAccount.nonReg > 0) {
        chips.push({
          label: 'Non-Reg',
          amount: earlyByAccount.nonReg,
          colorClass: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60'
        });
      }
      if (earlyByAccount.tfsa > 0) {
        chips.push({
          label: 'TFSA',
          amount: earlyByAccount.tfsa,
          colorClass: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
        });
      }
      if (earlyByAccount.rrsp > 0) {
        chips.push({
          label: 'RRSP',
          amount: earlyByAccount.rrsp,
          colorClass: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60'
        });
      }
      return chips;
    }, [earlyByAccount.nonReg, earlyByAccount.tfsa, earlyByAccount.rrsp]);

    const handleConfigureBuffer = () => {
      setActiveInputTab('strategy');
      setActiveView('inputs');
    };

    const handleInspectCashflows = () => {
      setActiveView('dashboard');
      setActiveDashboardTab('cashflows');
    };

    // State C: Healthy Cash Flow Runway
    if (!hasEarlyDepletion && !hasUnfundedShortfall) {
      return (
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/45 dark:bg-emerald-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <span className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5 sm:mt-0">
              <CheckCircle2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Cash Flow Health & Early Depletion Monitor: On Track
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-700/60">
                  Zero Early Account Depletion
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-snug">
                No negative cash flow detected prior to planned Age {inputs.retirementAge} retirement, and liquid accounts fund all retirement spending through Age {inputs.lifeExpectancy}. Active fallback waterfall:{' '}
                <strong className="font-semibold">
                  {activeBufferOrder.length > 0
                    ? activeBufferOrder.map(getBufferAccountLabel).join(' → ')
                    : 'None enabled'}
                </strong>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfigureBuffer}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition cursor-pointer shrink-0 self-start sm:self-center"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Buffer Order</span>
          </button>
        </div>
      );
    }

    // State A (Critical Unfunded Shortfall) vs State B (Early Depletion Covered by Buffers)
    const isCritical = hasUnfundedShortfall;
    const containerTheme = isCritical
      ? 'border-rose-200/90 dark:border-rose-800/70 bg-rose-50/45 dark:bg-rose-950/20'
      : 'border-amber-200/90 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20';
    const iconBoxTheme = isCritical
      ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
      : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
    const titleTheme = isCritical
      ? 'text-rose-950 dark:text-rose-100'
      : 'text-amber-950 dark:text-amber-100';
    const badgeTheme = isCritical
      ? 'bg-rose-600 text-white'
      : 'bg-amber-500 text-white';

    const headline =
      hasEarlyDepletion && hasUnfundedShortfall
        ? `Early Account Depletion Starts at Age ${earlyDepletionStartAge} (${yearsEarlierThanPlanned} yrs before retirement) & Liquid Exhaustion at Age ${firstUnfundedAge ?? portfolioDepletionAge}`
        : hasEarlyDepletion
        ? `Early Account Depletion Starts at Age ${earlyDepletionStartAge} — ${yearsEarlierThanPlanned} ${yearsEarlierThanPlanned === 1 ? 'year' : 'years'} earlier than planned Age ${inputs.retirementAge} retirement`
        : `Retirement Cash Flow Shortfall Begins at Age ${firstUnfundedAge ?? portfolioDepletionAge} — ${Math.max(0, inputs.lifeExpectancy - (firstUnfundedAge ?? portfolioDepletionAge ?? inputs.lifeExpectancy))} yrs before life expectancy`;

    const triggerAgeToInspect = earlyDepletionStartAge ?? firstUnfundedAge ?? portfolioDepletionAge;

    return (
      <div className={`rounded-2xl border p-4 sm:p-4.5 flex flex-col gap-3.5 ${containerTheme}`}>
        {/* Top Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className={`p-2 rounded-xl border shrink-0 mt-0.5 ${iconBoxTheme}`}>
              {isCritical ? <ShieldAlert className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${badgeTheme}`}>
                  {isCritical ? 'Cash Flow Shortfall Alert' : 'Early Depletion Alert'}
                </span>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Cash Flow Health & Early Depletion Monitor
                </span>
              </div>
              <h4 className={`text-xs sm:text-sm font-extrabold mt-1 leading-snug ${titleTheme}`}>
                {headline}
              </h4>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {hasEarlyDepletion
                  ? `Negative annual cash flow forces withdrawals from your selected buffer accounts starting at Age ${earlyDepletionStartAge} (${getCalendarYear(earlyDepletionStartAge!)}), instead of waiting until planned decumulation at Age ${inputs.retirementAge}.`
                  : `Liquid portfolio accounts are exhausted before Age ${inputs.lifeExpectancy}, leaving annual retirement outflows unfunded despite any remaining illiquid home equity.`}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {triggerAgeToInspect !== null && onInspectAge && (
              <button
                type="button"
                onClick={() => onInspectAge(triggerAgeToInspect)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition cursor-pointer shadow-2xs"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Pin Age {triggerAgeToInspect}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleConfigureBuffer}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition cursor-pointer shadow-2xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Buffer Accounts</span>
            </button>
            <button
              type="button"
              onClick={handleInspectCashflows}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-white transition cursor-pointer shadow-xs ${
                isCritical
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Inspect Cash Flows</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* 3-Column Diagnostic Breakdown Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {/* Tile 1: Early Depletion Timing */}
          <div className="rounded-xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col justify-between gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Early Depletion Start vs. Plan
            </span>
            {hasEarlyDepletion ? (
              <>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-400">
                    Age {earlyDepletionStartAge}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    ({getCalendarYear(earlyDepletionStartAge!)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <strong className="font-bold text-amber-700 dark:text-amber-400">
                    {yearsEarlierThanPlanned} yrs early
                  </strong>{' '}
                  (planned Age {inputs.retirementAge}) • {earlyDepletionYearsCount}{' '}
                  {earlyDepletionYearsCount === 1 ? 'working yr' : 'working yrs'} affected
                </div>
              </>
            ) : (
              <>
                <div className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  None Pre-Retirement
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Working years cash flow positive; shortfall begins in retirement at Age {firstUnfundedAge ?? portfolioDepletionAge}.
                </div>
              </>
            )}
          </div>

          {/* Tile 2: Buffer Waterfall & Accounts Depleted */}
          <div className="rounded-xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Buffer Accounts Depleted
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                <Layers className="w-3 h-3" />
                {activeBufferOrder.length > 0
                  ? activeBufferOrder.map((a) => (a === 'nonReg' ? 'Non-Reg' : a.toUpperCase())).join(' → ')
                  : 'None'}
              </span>
            </div>

            {hasEarlyDepletion ? (
              <>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                  {formatCur(totalEarlyDepletionDrawn)}
                  <span className="text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 ml-1.5">
                    drawn pre-retirement
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {depletedAccountChips.map((chip) => (
                    <span
                      key={chip.label}
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${chip.colorClass}`}
                    >
                      {chip.label}: {formatCur(chip.amount)}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                  {retirementBufferTotals.total > 0 ? formatCur(retirementBufferTotals.total) : '$0'}
                  <span className="text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 ml-1.5">
                    fallback buffer drawn
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Selected buffers exhausted before covering all retirement spending.
                </div>
              </>
            )}
          </div>

          {/* Tile 3: Unfunded Shortfall & Liquid Solvency */}
          <div className="rounded-xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col justify-between gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Unfunded Cash Flow Shortfall
            </span>
            {hasUnfundedShortfall ? (
              <>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-extrabold font-mono text-rose-600 dark:text-rose-400">
                    -{formatCur(totalUnfundedGap)}
                  </span>
                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    ({unfundedYearsCount} {unfundedYearsCount === 1 ? 'yr' : 'yrs'})
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  First unfunded gap at <strong className="font-bold text-rose-600 dark:text-rose-400">Age {firstUnfundedAge ?? portfolioDepletionAge}</strong> ({getCalendarYear(firstUnfundedAge ?? portfolioDepletionAge ?? inputs.retirementAge)}) • {summary.yearsFunded}/{summary.totalYearsInRetirement} ret. yrs funded
                </div>
              </>
            ) : (
              <>
                <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  $0 Unfunded
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Buffers absorb 100% of pre-retirement deficits, keeping retirement funded through Age {inputs.lifeExpectancy}.
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
);

RoadmapCashflowHealthMonitor.displayName = 'RoadmapCashflowHealthMonitor';
