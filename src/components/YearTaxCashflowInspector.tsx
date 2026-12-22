import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  ExternalLink,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import {
  buildYearMilestoneJumps,
  computeYearInspectorBreakdown,
  TaxBracketSlice,
  CashFlowLineItem
} from '../utils/yearInspectorCalculator';

const formatCurrency = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};

const formatCompact = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${sign}$${Math.round(abs / 1000)}k`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};

const formatBracketRange = (slice: TaxBracketSlice) => {
  const low = `$${Math.round(slice.lower).toLocaleString()}`;
  if (slice.upper === null) return `${low}+`;
  return `${low} – $${Math.round(slice.upper).toLocaleString()}`;
};

export interface YearTaxCashflowInspectorProps {
  /** Selected age when controlled externally (e.g., from slide-over drawer). */
  age?: number;
  onChangeAge?: (age: number) => void;
  /** Compact mode adapts layout for the slide-over drawer width. */
  variant?: 'inline' | 'drawer';
  /** Optional pop-out handler when rendered inline inside Main Dashboard. */
  onPopOutDrawer?: (age: number) => void;
}

export const YearTaxCashflowInspector: React.FC<YearTaxCashflowInspectorProps> = ({
  age: controlledAge,
  onChangeAge,
  variant = 'inline',
  onPopOutDrawer
}) => {
  const inputs = useSimulationStore(useShallow((state) => state.inputs));
  const yearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));

  const minAge = yearlyResults[0]?.age ?? inputs.currentAge;
  const maxAge = yearlyResults[yearlyResults.length - 1]?.age ?? inputs.lifeExpectancy;
  const defaultAge = useMemo(() => {
    const retireRow = yearlyResults.find((r) => r.age === inputs.retirementAge);
    return retireRow ? retireRow.age : minAge;
  }, [yearlyResults, inputs.retirementAge, minAge]);

  const [internalAge, setInternalAge] = useState<number>(defaultAge);
  const activeAge = controlledAge ?? internalAge;

  // Keep internal age clamped when inputs change
  useEffect(() => {
    if (controlledAge !== undefined) return;
    if (internalAge < minAge || internalAge > maxAge) {
      setInternalAge(defaultAge);
    }
  }, [controlledAge, internalAge, minAge, maxAge, defaultAge]);

  const setAge = (nextAge: number) => {
    const clamped = Math.min(maxAge, Math.max(minAge, nextAge));
    if (onChangeAge) {
      onChangeAge(clamped);
    } else {
      setInternalAge(clamped);
    }
  };

  const [bracketTab, setBracketTab] = useState<'federal' | 'provincial'>('federal');
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [showCreditsAndRrif, setShowCreditsAndRrif] = useState<boolean>(false);
  const [showBalanceSheet, setShowBalanceSheet] = useState<boolean>(false);
  const [showNotes, setShowNotes] = useState<boolean>(false);

  const toggleItem = (id: string) => {
    setExpandedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const selectedRow = useMemo(() => {
    if (!yearlyResults || yearlyResults.length === 0) return null;
    return (
      yearlyResults.find((r) => r.age === activeAge) ||
      yearlyResults[0]
    );
  }, [yearlyResults, activeAge]);

  const milestoneJumps = useMemo(
    () => buildYearMilestoneJumps(yearlyResults, inputs),
    [yearlyResults, inputs]
  );

  const breakdown = useMemo(() => {
    if (!selectedRow) return null;
    return computeYearInspectorBreakdown(selectedRow, inputs);
  }, [selectedRow, inputs]);

  if (!breakdown) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Enter household income or savings balances to inspect year-by-year Canadian tax and cash flows.
      </div>
    );
  }

  // Allocation bar shares (out of total outflow + tax)
  const totalUses = Math.max(1, breakdown.totalOutflowExTax + breakdown.totalTaxPaid);
  const livingAndHousingAmt = breakdown.outflowItems
    .filter((i) => i.category === 'living' || i.category === 'housing')
    .reduce((s, i) => s + i.amount, 0);
  const savingsAmt = breakdown.outOfPocketContributions;
  const debtAndEventsAmt = breakdown.outflowItems
    .filter((i) => i.category === 'debt' || i.category === 'event')
    .reduce((s, i) => s + i.amount, 0);
  const taxAmt = breakdown.totalTaxPaid;

  const allocationSegments = [
    { id: 'living', label: 'Living & Housing', amount: livingAndHousingAmt, colorClass: 'bg-slate-700 dark:bg-slate-300' },
    { id: 'tax', label: 'CRA Taxes', amount: taxAmt, colorClass: 'bg-amber-500 dark:bg-amber-400' },
    { id: 'savings', label: 'Invested', amount: savingsAmt, colorClass: 'bg-emerald-600 dark:bg-emerald-500' },
    { id: 'debt', label: 'Debt & Events', amount: debtAndEventsAmt, colorClass: 'bg-rose-500 dark:bg-rose-400' }
  ].filter((seg) => seg.amount > 1);

  const activeBrackets =
    bracketTab === 'federal' ? breakdown.federalBrackets : breakdown.provincialBrackets;
  const activeNextThreshold =
    bracketTab === 'federal' ? breakdown.nextFederalBracketAt : breakdown.nextProvincialBracketAt;
  const activeHeadroom =
    bracketTab === 'federal'
      ? breakdown.headroomToNextFederalBracket
      : breakdown.headroomToNextProvincialBracket;
  const activeNextRate =
    bracketTab === 'federal' ? breakdown.nextFederalBracketRate : breakdown.nextProvincialBracketRate;

  const isDrawer = variant === 'drawer';

  const renderLineItem = (item: CashFlowLineItem, tone: 'inflow' | 'outflow') => {
    const hasSub = Boolean(item.subItems && item.subItems.length > 0);
    const isExpanded = Boolean(expandedItems[item.id]);

    return (
      <div key={item.id} className="py-2.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {hasSub ? (
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                className="flex items-center gap-1.5 text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
              >
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            ) : (
              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                {item.label}
              </div>
            )}
            {item.note && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                {item.note}
              </div>
            )}
          </div>
          <div
            className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
              tone === 'inflow'
                ? 'text-slate-900 dark:text-slate-100'
                : item.category === 'tax'
                ? 'text-amber-700 dark:text-amber-400'
                : item.category === 'savings'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {formatCurrency(item.amount)}
          </div>
        </div>

        {hasSub && isExpanded && (
          <div className="mt-2 pl-5 space-y-1.5">
            {item.subItems!.map((sub, idx) => (
              <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
                <div className="text-slate-500 dark:text-slate-400 min-w-0">
                  <span>{sub.label}</span>
                  {sub.note && (
                    <span className="text-slate-400 dark:text-slate-500"> · {sub.note}</span>
                  )}
                </div>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  {formatCurrency(sub.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Year Selector & Milestone Controls */}
      <div className="flex flex-col gap-3.5 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight font-mono tabular-nums">
                Age {breakdown.age}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {breakdown.calendarYear}
                <span aria-hidden="true"> · </span>
                {breakdown.isRetired ? 'Retirement phase' : 'Working phase'}
                {breakdown.isCouple && breakdown.spouseAge !== undefined && (
                  <>
                    <span aria-hidden="true"> · </span>
                    Spouse age {breakdown.spouseAge}
                  </>
                )}
                <span aria-hidden="true"> · </span>
                {breakdown.provinceName}
              </span>
            </div>
            {breakdown.isPartialYear && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                Partial calendar year ({breakdown.daysRemainingInYear} days remaining · {(breakdown.yearFraction * 100).toFixed(0)}% prorated; CRA brackets applied on annualized income).
              </p>
            )}
          </div>

          {/* Stepper & Pop-Out Controls */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-0.5">
              <button
                type="button"
                onClick={() => setAge(breakdown.age - 1)}
                disabled={breakdown.age <= minAge}
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                aria-label="Previous year"
                title="Previous year"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {breakdown.calendarYear}
              </span>
              <button
                type="button"
                onClick={() => setAge(breakdown.age + 1)}
                disabled={breakdown.age >= maxAge}
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                aria-label="Next year"
                title="Next year"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {onPopOutDrawer && (
              <button
                type="button"
                onClick={() => onPopOutDrawer(breakdown.age)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                title="Open in side drawer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                <span>Side Drawer</span>
              </button>
            )}
          </div>
        </div>

        {/* Age Scrubber Slider */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 w-10">
            {minAge}
          </span>
          <input
            type="range"
            min={minAge}
            max={maxAge}
            step={1}
            value={breakdown.age}
            onChange={(e) => setAge(Number(e.target.value))}
            aria-label="Select simulation age to inspect"
            className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600 dark:accent-emerald-500"
          />
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 w-10 text-right">
            {maxAge}
          </span>
        </div>

        {/* Key Turning-Point Quick Jumps */}
        {milestoneJumps.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-400 dark:text-slate-500 mr-1">
              Jump to:
            </span>
            {milestoneJumps.map((jump) => {
              const isSelected = jump.age === breakdown.age;
              return (
                <button
                  key={`${jump.tag}-${jump.age}`}
                  type="button"
                  onClick={() => setAge(jump.age)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {jump.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4-Metric Executive Year Strip */}
      <div
        className={`grid gap-4 pb-5 border-b border-slate-200 dark:border-slate-800 ${
          isDrawer ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'
        }`}
      >
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Gross Cash Inflow</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(breakdown.grossInflow)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Taxable {formatCompact(breakdown.taxableIncomeHousehold)}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">CRA Income Tax</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {formatCurrency(breakdown.totalTaxPaid)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Eff. {(breakdown.effectiveTaxRate * 100).toFixed(1)}% · Marg. {(breakdown.marginalTaxRate * 100).toFixed(1)}%
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {breakdown.cashflowGap > 100 ? 'Cash-Flow Shortfall' : 'Spendable Cash Flow'}
          </div>
          <div
            className={`mt-1 text-xl font-bold font-mono tabular-nums ${
              breakdown.cashflowGap > 100
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {breakdown.cashflowGap > 100
              ? formatCurrency(-breakdown.cashflowGap)
              : formatCurrency(breakdown.netSpendableCashflow)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {breakdown.cashflowGap > 100
              ? 'Unfunded shortfall this year'
              : breakdown.deficitBufferDrawTotal > 1
              ? `Includes ${formatCompact(breakdown.deficitBufferDrawTotal)} buffer draw`
              : `${formatCompact(breakdown.netSpendableCashflow / 12)}/mo after tax`}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Year-End Net Worth</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatCompact(breakdown.endOfYearNetWorth)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Liquid {formatCompact(breakdown.liquidPortfolioEnd)}
            {breakdown.balances.homeEquity > 0 && ` · Home ${formatCompact(breakdown.balances.homeEquity)}`}
          </div>
        </div>
      </div>

      {/* Main Two-Column Analytical Workspace: Cash Flow Waterfall + Canadian Tax Brackets */}
      <div className={`grid gap-6 ${isDrawer ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {/* Left Pane: Cash-Flow Reconciliation */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cash-Flow Reconciliation
            </h4>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Click rows with arrows for account detail
            </span>
          </div>

          {/* Visual Allocation Bar */}
          {allocationSegments.length > 0 && (
            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
                {allocationSegments.map((seg) => {
                  const pct = (seg.amount / totalUses) * 100;
                  return (
                    <div
                      key={seg.id}
                      style={{ width: `${Math.max(1, pct)}%` }}
                      className={`${seg.colorClass} transition-all duration-200`}
                      title={`${seg.label}: ${formatCurrency(seg.amount)} (${pct.toFixed(1)}%)`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                {allocationSegments.map((seg) => {
                  const pct = (seg.amount / totalUses) * 100;
                  return (
                    <span key={seg.id} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <span className={`w-2 h-2 rounded-xs ${seg.colorClass}`} />
                      <span className="font-sans text-slate-500 dark:text-slate-400">{seg.label}</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {pct.toFixed(0)}%
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inflows */}
          <div>
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Sources of Cash (Inflows)</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrency(breakdown.grossInflow)}
              </span>
            </div>
            <div>
              {breakdown.inflowItems.length === 0 ? (
                <div className="py-3 text-xs text-slate-400 dark:text-slate-500">
                  No recorded cash inflows in this year.
                </div>
              ) : (
                breakdown.inflowItems.map((item) => renderLineItem(item, 'inflow'))
              )}
            </div>
          </div>

          {/* Outflows & Taxes */}
          <div>
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Uses of Cash (Outflows, Savings &amp; Tax)</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(breakdown.totalOutflowExTax + breakdown.totalTaxPaid)}
              </span>
            </div>
            <div>
              {breakdown.outflowItems.length === 0 ? (
                <div className="py-3 text-xs text-slate-400 dark:text-slate-500">
                  No recorded outflows in this year.
                </div>
              ) : (
                breakdown.outflowItems.map((item) => renderLineItem(item, 'outflow'))
              )}
            </div>
          </div>
        </div>

        {/* Right Pane: Canadian Tax Bracket & OAS Clawback Inspector */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Canadian Tax Brackets &amp; OAS Threshold
            </h4>

            {/* Federal / Provincial Segmented Control */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setBracketTab('federal')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  bracketTab === 'federal'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Federal
              </button>
              <button
                type="button"
                onClick={() => setBracketTab('provincial')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  bracketTab === 'provincial'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {breakdown.province} Provincial
              </button>
            </div>
          </div>

          {breakdown.bracketFilingBasisNote && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {breakdown.bracketFilingBasisNote}
              {breakdown.isCouple && (
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {' '}
                  (Primary tax {formatCurrency(breakdown.primaryTaxPaid)} · Spouse tax {formatCurrency(breakdown.spouseTaxPaid)})
                </span>
              )}
            </p>
          )}

          {/* Bracket Headroom Callout */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {activeHeadroom !== null && activeNextThreshold !== null && activeNextRate !== null ? (
                <>
                  Headroom before next {bracketTab === 'federal' ? 'federal' : breakdown.province} bracket ({(activeNextRate * 100).toFixed(2)}% at {formatCurrency(activeNextThreshold)})
                </>
              ) : (
                <>Currently in the highest {bracketTab === 'federal' ? 'federal' : breakdown.province} marginal bracket</>
              )}
            </div>
            {activeHeadroom !== null && (
              <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                {formatCurrency(activeHeadroom)}
              </span>
            )}
          </div>

          {/* Progressive Bracket Slices */}
          <div className="space-y-2.5">
            {activeBrackets.map((slice) => (
              <div key={slice.index} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono tabular-nums font-semibold w-12 shrink-0 ${
                        slice.isCurrentTopBracket
                          ? 'text-amber-700 dark:text-amber-400'
                          : slice.incomeInBracket > 0
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {(slice.rate * 100).toFixed(slice.rate * 100 % 1 === 0 ? 1 : 2)}%
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                      {formatBracketRange(slice)}
                    </span>
                    {slice.isCurrentTopBracket && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                        · Top active
                      </span>
                    )}
                  </div>
                  <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                    {slice.incomeInBracket > 0 ? (
                      <>
                        <span className="text-slate-500 dark:text-slate-400">
                          {formatCompact(slice.incomeInBracket)} taxed
                        </span>
                        <span className="mx-1 text-slate-300 dark:text-slate-600">→</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(slice.taxInBracket)}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">$0</span>
                    )}
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      slice.isCurrentTopBracket
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : slice.incomeInBracket > 0
                        ? 'bg-slate-700 dark:bg-slate-400'
                        : 'bg-transparent'
                    }`}
                    style={{ width: `${slice.fillPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* OAS Recovery Tax (Clawback) Threshold Gauge */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                OAS Recovery Tax Threshold ({breakdown.calendarYear})
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {formatCurrency(breakdown.oasClawbackThresholdNominal)}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  breakdown.oasClawback > 1
                    ? 'bg-rose-500'
                    : breakdown.oasClawbackFillPercent >= 85
                    ? 'bg-amber-500'
                    : 'bg-emerald-600 dark:bg-emerald-500'
                }`}
                style={{ width: `${breakdown.oasClawbackFillPercent}%` }}
              />
            </div>

            <div className="flex items-start justify-between gap-2 text-[11px]">
              {breakdown.oasClawback > 1 ? (
                <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Clawback triggered: {formatCurrency(breakdown.oasClawback)} recovered (15% on {formatCurrency(breakdown.oasExcessAboveThreshold)} above threshold)
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {breakdown.oasGross > 0
                      ? `Full OAS protected · ${formatCurrency(breakdown.oasHeadroomBeforeClawback)} buffer remaining`
                      : `${formatCurrency(breakdown.oasHeadroomBeforeClawback)} below indexed OAS clawback threshold`}
                  </span>
                </div>
              )}
              {breakdown.isOasAge75BoostActive && (
                <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  Age 75+ (+10% OAS)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Detail Accordions (Credits & RRIF, Balance Sheet, Engine Notes) */}
      <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        {/* Accordion 1: CRA Non-Refundable Credits & RRIF Minimums */}
        <div>
          <button
            type="button"
            onClick={() => setShowCreditsAndRrif((v) => !v)}
            className="w-full py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                CRA Credits, Surcharges &amp; RRIF Compliance
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {breakdown.credits.length} credits applied
                {breakdown.isRrifMandatory && ` · RRIF min ${(breakdown.rrifMinimumRate * 100).toFixed(2)}%`}
                {breakdown.ontarioHealthPremium > 0 && ` · OHP ${formatCurrency(breakdown.ontarioHealthPremium)}`}
              </span>
            </div>
            {showCreditsAndRrif ? (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {showCreditsAndRrif && (
            <div className="pb-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div className="font-medium text-slate-700 dark:text-slate-300">
                  Tax Credits &amp; Provincial Adjustments
                </div>
                {breakdown.credits.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-2 text-[11px]">
                    <div className="text-slate-600 dark:text-slate-400">
                      <div>{c.label}</div>
                      <div className="text-slate-400 dark:text-slate-500">{c.detail}</div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      −{formatCurrency(c.creditValue)}
                    </span>
                  </div>
                ))}
                {breakdown.ontarioHealthPremium > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-400">Ontario Health Premium</span>
                    <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                      +{formatCurrency(breakdown.ontarioHealthPremium)}
                    </span>
                  </div>
                )}
                {breakdown.quebecAbatementSavings > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-400">Quebec 16.5% Federal Abatement</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      −{formatCurrency(breakdown.quebecAbatementSavings)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-medium text-slate-700 dark:text-slate-300">
                  RRIF &amp; Meltdown Rules at Age {breakdown.age}
                </div>
                {breakdown.isRrifMandatory ? (
                  <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between">
                      <span>CRA Prescribed Minimum Factor</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {(breakdown.rrifMinimumRate * 100).toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Mandatory RRIF Minimum</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(breakdown.rrifMinimumRequired)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Actual RRIF Withdrawn</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(breakdown.rrifActualWithdrawn)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Mandatory CRA RRIF minimums begin at age 72 (after converting RRSP by Dec 31 of age 71).
                    {breakdown.isRrspMeltdownActive &&
                      ` Strategic RRSP meltdown is active this year (${formatCurrency(breakdown.rrspMeltdownDrawdown)} drawn intentionally in a lower tax bracket).`}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Accordion 2: End-of-Year Balance Sheet Snapshot */}
        <div>
          <button
            type="button"
            onClick={() => setShowBalanceSheet((v) => !v)}
            className="w-full py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                End-of-Year Account Balances
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {breakdown.age >= 72 ? 'RRIF' : 'RRSP'} {formatCompact(breakdown.balances.rrspOrRrif)} · TFSA {formatCompact(breakdown.balances.tfsa)} · Non-Reg {formatCompact(breakdown.balances.nonReg)}
              </span>
            </div>
            {showBalanceSheet ? (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {showBalanceSheet && (
            <div className="pb-4 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  {breakdown.age >= 72 ? 'RRIF' : 'RRSP'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(breakdown.balances.rrspOrRrif)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">TFSA</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(breakdown.balances.tfsa)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">FHSA</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(breakdown.balances.fhsa)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Non-Registered</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(breakdown.balances.nonReg)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Net Home Equity</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(breakdown.balances.homeEquity)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Consumer Debt</span>
                <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                  {breakdown.balances.remainingDebt > 0
                    ? formatCurrency(-breakdown.balances.remainingDebt)
                    : '$0'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Accordion 3: Engine Strategic Notes (only shown if notes exist for this year) */}
        {breakdown.notes.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className="w-full py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Year Events &amp; Engine Notes
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {breakdown.notes.length} {breakdown.notes.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              {showNotes ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {showNotes && (
              <ul className="pb-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {breakdown.notes.map((note, idx) => (
                  <li key={idx} className="leading-relaxed">
                    · {note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Global slide-over Year Tax & Cash-Flow Inspector drawer.
 * Triggered from Main Dashboard, Simulation Ledger rows, or Cash Flow Ledger rows.
 */
export const YearInspectorDrawer: React.FC = () => {
  const inspectorAge = useSimulationStore((state) => state.inspectorAge);
  const openYearInspector = useSimulationStore((state) => state.openYearInspector);
  const closeYearInspector = useSimulationStore((state) => state.closeYearInspector);
  const yearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));

  const minAge = yearlyResults[0]?.age ?? 0;
  const maxAge = yearlyResults[yearlyResults.length - 1]?.age ?? 95;

  useEffect(() => {
    if (inspectorAge === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeYearInspector();
      } else if (e.key === 'ArrowLeft' && inspectorAge > minAge) {
        e.preventDefault();
        openYearInspector(inspectorAge - 1);
      } else if (e.key === 'ArrowRight' && inspectorAge < maxAge) {
        e.preventDefault();
        openYearInspector(inspectorAge + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inspectorAge, minAge, maxAge, openYearInspector, closeYearInspector]);

  if (inspectorAge === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Year-by-Year Tax and Cash-Flow Inspector"
    >
      {/* Backdrop */}
      <div
        onClick={closeYearInspector}
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-200">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Year-by-Year Tax &amp; Cash-Flow Inspector
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use Left / Right arrow keys to step across years · Esc to close
            </p>
          </div>
          <button
            type="button"
            onClick={closeYearInspector}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Year Inspector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <YearTaxCashflowInspector
            age={inspectorAge}
            onChangeAge={(nextAge) => openYearInspector(nextAge)}
            variant="drawer"
          />
        </div>
      </aside>
    </div>
  );
};
