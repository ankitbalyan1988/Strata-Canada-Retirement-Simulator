import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { YearSimulationResult, RetirementInputs } from '../types/retirement';
import { 
  Table, 
  Search, 
  FileSpreadsheet, 
  Loader2, 
  Maximize2, 
  Minimize2, 
  Check, 
  Filter, 
  ArrowRightLeft, 
  Calendar, 
  TrendingUp, 
  DollarSign, 
  Receipt, 
  PiggyBank, 
  Wallet,
  ShieldAlert,
  HelpCircle,
  Clock,
  Sparkles,
  AlertTriangle,
  SlidersHorizontal
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { runWithExcelExportOverlay } from '../utils/excelExportRunner';
import { SectionCollapseButton } from './SectionCollapseButton';
import { getBufferAccountLabel, resolveCashflowBufferOrder } from '../utils/engine/calculateLifeEvents';
import { formatLedgerGeneratedDate, getCalendarYearForSimYear } from '../utils/dateOfBirth';

export interface CashFlowLedgerTableProps {
  yearlyResults?: YearSimulationResult[];
  inputs?: RetirementInputs;
}

type FilterMode = 'all' | 'working' | 'retirement' | 'milestones' | 'deficits';

const SEARCH_DEBOUNCE_MS = 140;

const formatCur = (val: number | undefined, allowZeroDash = true) => {
  if (val === undefined || isNaN(val)) return '-';
  const rounded = Math.round(val);
  if (rounded === 0 && allowZeroDash) return '-';
  return `$${rounded.toLocaleString()}`;
};

interface CashFlowLedgerRowProps {
  yr: YearSimulationResult;
  idx: number;
  isRetirementRow: boolean;
  isHighlighted: boolean;
  onMouseEnterAge: (age: number) => void;
  onMouseLeave: () => void;
  onInspectYear: (age: number) => void;
}

const CashFlowLedgerRow: React.FC<CashFlowLedgerRowProps> = React.memo(({
  yr,
  idx,
  isRetirementRow,
  isHighlighted,
  onMouseEnterAge,
  onMouseLeave,
  onInspectYear
}) => {
  const earnedIncome = yr.employmentIncome || 0;
  const pensions = (yr.cppIncome || 0) + (yr.oasNetIncome || 0);
  const withdrawals = yr.totalWithdrawals || 0;
  const eventInflow = yr.lifeEventInflow || 0;
  const totalInflow = earnedIncome + pensions + withdrawals + eventInflow;
  const rentMortgage = yr.rentOrMortgagePayment ?? 0;
  const livingExpenses = yr.livingExpensesNominal ?? Math.max(0, (yr.targetSpendingNominal || 0) - rentMortgage);
  const debt = yr.debtPayment || 0;
  const eventOutflow = yr.lifeEventOutflow || 0;
  const totalContributions = (yr.rrspContribution || 0) + (yr.tfsaContribution || 0) + (yr.fhsaContribution || 0) + (yr.nonRegContribution || 0);
  const employerMatch = yr.employerMatchContribution || 0;
  const savingsOutflow = yr.outOfPocketContributions !== undefined
    ? yr.outOfPocketContributions
    : Math.max(0, totalContributions - employerMatch);
  const totalOutflow = livingExpenses + rentMortgage + debt + eventOutflow + savingsOutflow;
  const taxes = yr.totalTaxPaid || 0;
  const bufferDrawTotal = yr.deficitBufferDrawTotal || 0;
  const hasBufferDraw = bufferDrawTotal > 1;
  const hasUnfundedShortfall = (yr.cashflowGap || 0) > 100;
  const rawNetCashFlow = totalInflow - totalOutflow - taxes;
  const netCashFlow = hasUnfundedShortfall
    ? -(yr.cashflowGap || 0)
    : Math.abs(rawNetCashFlow) <= 5
    ? 0
    : rawNetCashFlow;
  const isSavingsPaused = !yr.isRetired && savingsOutflow <= 0 && (hasBufferDraw || hasUnfundedShortfall || earnedIncome > 0);
  const discrScaled = !yr.isRetired && yr.discretionaryScaleFactor !== undefined && yr.discretionaryScaleFactor < 0.99;
  const discrCutPct = discrScaled ? Math.round((1 - yr.discretionaryScaleFactor!) * 100) : 0;
  const bufferBreakdownTooltip = hasBufferDraw
    ? [
        yr.deficitBufferNonReg ? `Non-Reg: ${formatCur(yr.deficitBufferNonReg, false)}` : null,
        yr.deficitBufferTfsa ? `TFSA: ${formatCur(yr.deficitBufferTfsa, false)}` : null,
        yr.deficitBufferRrsp
          ? `${yr.age >= 72 ? 'RRIF' : 'RRSP'}: ${formatCur(yr.deficitBufferRrsp, false)}${
              yr.deficitBufferRrspTax ? ` (+${formatCur(yr.deficitBufferRrspTax, false)} tax)` : ''
            }`
          : null
      ]
        .filter(Boolean)
        .join(' → ')
    : undefined;

  return (
    <tr
      onMouseEnter={() => onMouseEnterAge(yr.age)}
      onMouseLeave={onMouseLeave}
      onClick={() => onInspectYear(yr.age)}
      title={`Click to inspect Age ${yr.age} tax brackets & cash-flow waterfall`}
      className={`transition-colors cursor-pointer ${
        isRetirementRow
          ? 'bg-amber-50/70 dark:bg-amber-950/35 border-y-2 border-amber-300/80 dark:border-amber-600/60 font-medium'
          : hasUnfundedShortfall
          ? 'bg-rose-50/55 dark:bg-rose-950/25'
          : yr.isEarlyDepletionYear
          ? 'bg-amber-50/40 dark:bg-amber-950/20'
          : isHighlighted
          ? 'bg-slate-50/90 dark:bg-slate-800/80'
          : idx % 2 === 0
          ? 'bg-white dark:bg-slate-900'
          : 'bg-slate-50/40 dark:bg-slate-900/60'
      }`}
    >
      {/* Age */}
      <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white">
        <div className="flex items-center justify-center gap-1">
          <span>{yr.age}</span>
          {isRetirementRow && (
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-500 text-white shadow-2xs">
              RETIRE
            </span>
          )}
        </div>
      </td>

      {/* Year (Actual Calendar Year) */}
      <td
        className="py-2 px-3 text-center text-slate-700 dark:text-slate-300 font-mono text-[11px] font-semibold whitespace-nowrap"
        title={
          yr.isPartialYear
            ? `Simulation Year ${yr.year} • Prorated for remaining ${yr.daysRemainingInYear ?? 0} days of ${yr.calendarYear ?? getCalendarYearForSimYear(yr.year)} (${((yr.yearFraction ?? 0) * 100).toFixed(1)}% of year)`
            : `Simulation Year ${yr.year}`
        }
      >
        <div>{yr.calendarYear ?? getCalendarYearForSimYear(yr.year)}</div>
        {yr.isPartialYear && (
          <div className="text-[9px] font-sans font-semibold text-amber-600 dark:text-amber-400 leading-tight mt-0.5">
            {(yr.daysRemainingInYear ?? 0) === 0 ? 'Year-end' : `${yr.daysRemainingInYear}d left`}
          </div>
        )}
      </td>

      {/* Phase */}
      <td className="py-2 px-3 text-center border-r border-slate-100 dark:border-slate-800">
        <span
          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${
            yr.isRetired
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60'
              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60'
          }`}
        >
          {yr.isRetired ? 'Retirement' : 'Working'}
        </span>
      </td>

      {/* Salary */}
      <td className="py-2 px-3 text-right font-medium text-slate-800 dark:text-slate-200">
        {formatCur(earnedIncome)}
      </td>

      {/* CPP & OAS */}
      <td className="py-2 px-3 text-right font-medium text-indigo-700 dark:text-indigo-400">
        {formatCur(pensions)}
      </td>

      {/* Withdrawals */}
      <td
        className={`py-2 px-3 text-right font-medium ${
          yr.isEarlyDepletionYear
            ? 'text-amber-700 dark:text-amber-300 font-semibold'
            : 'text-slate-800 dark:text-slate-200'
        }`}
        title={
          bufferBreakdownTooltip
            ? `Deficit Buffer Draw: ${bufferBreakdownTooltip}`
            : undefined
        }
      >
        <div className="inline-flex flex-col items-end">
          <span>{formatCur(withdrawals)}</span>
          {hasBufferDraw && (
            <span className="text-[9px] font-bold uppercase tracking-tight px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-700/60 mt-0.5 whitespace-nowrap">
              {yr.isEarlyDepletionYear ? 'Early Buffer' : 'Buffer Draw'}
            </span>
          )}
        </div>
      </td>

      {/* Total Inflow */}
      <td
        className="py-2 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/25 border-r border-slate-100 dark:border-slate-800"
        title={
          eventInflow > 0
            ? `Includes +${formatCur(eventInflow, false)} discrete life event windfall / offset`
            : undefined
        }
      >
        {formatCur(totalInflow, false)}
      </td>

      {/* Living Expenses */}
      <td
        className="py-2 px-3 text-right font-medium text-slate-800 dark:text-slate-200"
        title={
          discrScaled
            ? `Discretionary living costs scaled down ${discrCutPct}% with lower income (utilities & ownership fees fixed at 100%)`
            : 'Utilities, discretionary spending, property tax & condo fees'
        }
      >
        <span>{formatCur(livingExpenses)}</span>
        {discrScaled && discrCutPct > 0 && (
          <span className="ml-1 text-[9px] font-bold px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
            -{discrCutPct}%
          </span>
        )}
      </td>

      {/* Rent / Mortgage */}
      <td
        className="py-2 px-3 text-right font-medium text-blue-700 dark:text-blue-400"
        title={
          yr.housingCostType === 'mortgage'
            ? 'Annual fixed mortgage principal & interest payments'
            : yr.housingCostType === 'rent'
            ? 'Annual residential rent (inflation-adjusted)'
            : 'Mortgage-free / $0 housing payment'
        }
      >
        <div className="inline-flex items-center justify-end gap-1">
          {rentMortgage > 0 && yr.housingCostType && yr.housingCostType !== 'none' && (
            <span
              className={`text-[9px] font-bold uppercase px-1 py-0.2 rounded ${
                yr.housingCostType === 'mortgage'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/70 dark:border-slate-700'
              }`}
            >
              {yr.housingCostType === 'mortgage' ? 'Mort' : 'Rent'}
            </span>
          )}
          <span>{formatCur(rentMortgage)}</span>
        </div>
      </td>

      {/* Debts */}
      <td className="py-2 px-3 text-right font-medium text-orange-700 dark:text-orange-400">
        {formatCur(debt)}
      </td>

      {/* Annual Savings / Contributions (Cash Outflow Deployed to Accounts) */}
      <td
        className={`py-2 px-3 text-right font-medium ${
          isSavingsPaused
            ? 'text-amber-700 dark:text-amber-300 bg-amber-50/40 dark:bg-amber-950/25'
            : savingsOutflow > 0
            ? 'text-teal-700 dark:text-teal-400'
            : 'text-slate-400 dark:text-slate-500'
        }`}
        title={
          isSavingsPaused
            ? `No out-of-pocket investments deployed ($0) — cash flow constraints required 100% of available funds for living expenses, housing, debts & CRA taxes.${employerMatch > 0 ? ` (Employer match credited separately: ${formatCur(employerMatch, false)})` : ''}`
            : savingsOutflow > 0
            ? `Out-of-pocket deployed: ${formatCur(savingsOutflow, false)} | RRSP: ${formatCur(yr.rrspContribution, false)} | TFSA: ${formatCur(yr.tfsaContribution, false)} | FHSA: ${formatCur(yr.fhsaContribution, false)} | Non-Reg: ${formatCur(yr.nonRegContribution, false)}${employerMatch > 0 ? ` (includes ${formatCur(employerMatch, false)} employer match)` : ''}${yr.surplusSaved && yr.surplusSaved > 0 ? ` • ${formatCur(yr.surplusSaved, false)} surplus swept` : ''}`
            : 'No contributions scheduled during retirement'
        }
      >
        <div className="inline-flex flex-col items-end">
          {isSavingsPaused ? (
            <>
              <span className="font-semibold">$0</span>
              <span className="text-[9px] font-bold uppercase tracking-tight px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-700/60 mt-0.5 whitespace-nowrap">
                Paused
              </span>
            </>
          ) : (
            <>
              <span>{formatCur(savingsOutflow)}</span>
              {savingsOutflow > 0 && employerMatch > 0 && (
                <span className="text-[9px] font-semibold px-1 py-0.2 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60 mt-0.5 whitespace-nowrap">
                  +{formatCur(employerMatch, false)} match
                </span>
              )}
            </>
          )}
        </div>
      </td>

      {/* Total Outflow (Living + Rent/Mortgage + Debts + Life Events + Savings Deployed) */}
      <td
        className="py-2 px-3 text-right font-bold text-rose-700 dark:text-rose-400 bg-rose-50/30 dark:bg-rose-950/25 border-r border-slate-100 dark:border-slate-800"
        title={
          eventOutflow > 0
            ? `Living + Housing + Debts + Savings Deployed (${formatCur(savingsOutflow, false)}) + Life Event Expense (${formatCur(eventOutflow, false)})`
            : `Living + Housing + Debts + Savings Deployed (${formatCur(savingsOutflow, false)})`
        }
      >
        {formatCur(totalOutflow, false)}
      </td>

      {/* CRA Tax Paid */}
      <td className="py-2 px-3 text-right font-bold text-purple-700 dark:text-purple-400">
        {formatCur(taxes)}
      </td>

      {/* Effective Tax % */}
      <td className="py-2 px-2.5 text-center text-slate-600 dark:text-slate-400 font-mono text-[11px]">
        {yr.effectiveTaxRate ? `${(yr.effectiveTaxRate * 100).toFixed(1)}%` : '0.0%'}
      </td>

      {/* Marginal Tax % */}
      <td className="py-2 px-2.5 text-center text-slate-500 dark:text-slate-400 font-mono text-[11px] border-r border-slate-100 dark:border-slate-800">
        {yr.marginalTaxRate ? `${(yr.marginalTaxRate * 100).toFixed(1)}%` : '0.0%'}
      </td>

      {/* Net Cash Flow (Inflow - All Outflows incl. Deployed Savings - CRA Tax) */}
      <td
        className={`py-2 px-3 text-right font-bold border-r border-slate-100 dark:border-slate-800 ${
          hasUnfundedShortfall || netCashFlow < -1
            ? 'text-rose-700 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/35'
            : netCashFlow === 0
            ? 'text-slate-500 dark:text-slate-400 bg-slate-50/40 dark:bg-slate-800/25'
            : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30'
        }`}
        title={
          hasUnfundedShortfall
            ? `Unfunded cash flow shortfall of ${formatCur(yr.cashflowGap, false)} after exhausting selected buffer accounts`
            : hasBufferDraw
            ? `Cash flow deficit fully funded via buffer accounts (${bufferBreakdownTooltip})`
            : netCashFlow === 0
            ? 'Balanced ($0 unallocated cash — all post-tax inflows accounted for across expenses, debts, taxes & deployed savings)'
            : `Unallocated net cash surplus remaining after all outflows, deployed savings & CRA taxes`
        }
      >
        <div className="inline-flex flex-col items-end">
          <span>{hasUnfundedShortfall ? `-${formatCur(yr.cashflowGap, false)}` : formatCur(netCashFlow, false)}</span>
          {hasUnfundedShortfall && (
            <span className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-rose-600 text-white mt-0.5">
              Shortfall
            </span>
          )}
        </div>
      </td>

      {/* Strategic Notes & Badges */}
      <td className="py-2 px-4 text-left">
        <div className="flex flex-wrap items-center gap-1.5">
          {yr.milestoneBadges?.map((b, bIdx) => {
            const badgeStyle =
              b.color === 'emerald'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-700/60'
                : b.color === 'rose'
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200/80 dark:border-rose-700/60'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-700/60';
            return (
              <span
                key={bIdx}
                title={b.metricsSummary ? `${b.description} (${b.metricsSummary})` : b.description}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border shadow-2xs ${badgeStyle}`}
              >
                {b.shortLabel || b.label}
              </span>
            );
          })}
          {yr.notes && yr.notes.length > 0 && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 italic truncate max-w-[280px]" title={yr.notes.join(' • ')}>
              {yr.notes[0]}
            </span>
          )}
          {(!yr.milestoneBadges || yr.milestoneBadges.length === 0) && (!yr.notes || yr.notes.length === 0) && (
            <span className="text-slate-300 dark:text-slate-600">-</span>
          )}
        </div>
      </td>
    </tr>
  );
});

CashFlowLedgerRow.displayName = 'CashFlowLedgerRow';

export const CashFlowLedgerTable: React.FC<CashFlowLedgerTableProps> = React.memo(({
  yearlyResults: propYearlyResults,
  inputs: propInputs
}) => {
  const storeYearlyResults = useSimulationStore((state) => state.yearlyResults);
  const storeRetirementAge = useSimulationStore((state) => state.inputs.retirementAge);
  const storeProvince = useSimulationStore((state) => state.inputs.province);
  const storeBufferOrder = useSimulationStore((state) => state.inputs.cashflowDeficitBufferOrder);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const setActiveInputTab = useSimulationStore((state) => state.setActiveInputTab);
  const isCollapsed = useSimulationStore((state) => Boolean(state.collapsedSections.cashFlowLedger));
  const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);
  const openYearInspector = useSimulationStore((state) => state.openYearInspector);

  const yearlyResults = propYearlyResults ?? storeYearlyResults;
  const retirementAge = propInputs?.retirementAge ?? storeRetirementAge;
  const province = propInputs?.province ?? storeProvince;
  const activeBufferOrder = useMemo(
    () => resolveCashflowBufferOrder(propInputs?.cashflowDeficitBufferOrder ?? storeBufferOrder),
    [propInputs?.cashflowDeficitBufferOrder, storeBufferOrder]
  );

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [hasSearchText, setHasSearchText] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [highlightedAge, setHighlightedAge] = useState<number | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setHasSearchText((prev) => (prev === Boolean(val) ? prev : Boolean(val)));
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    if (!val) {
      setDebouncedSearchTerm('');
      return;
    }
    searchDebounceRef.current = setTimeout(() => {
      setDebouncedSearchTerm(val);
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const clearSearch = useCallback(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    if (searchInputRef.current) {
      searchInputRef.current.value = '';
    }
    setHasSearchText(false);
    setDebouncedSearchTerm('');
  }, []);

  const handleRowMouseEnter = useCallback((age: number) => {
    setHighlightedAge(age);
  }, []);

  const handleRowMouseLeave = useCallback(() => {
    setHighlightedAge(null);
  }, []);

  // Handle escape key to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Prevent background page scrolling while ledger is expanded to fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  // Memoized phase & cashflow stress counts for filter tabs and summary banner
  const phaseCounts = useMemo(() => {
    let working = 0;
    let retirement = 0;
    let deficitOrBufferYears = 0;
    let pausedSavingsWorkingYears = 0;
    let earlyDepletionStartAge: number | null = null;
    let totalEarlyBufferDraw = 0;
    let unfundedYears = 0;
    let totalUnfundedGap = 0;
    for (const y of yearlyResults) {
      if (y.isRetired) {
        retirement++;
      } else {
        working++;
      }
      const hasBuf = (y.deficitBufferDrawTotal || 0) > 1;
      const hasGap = (y.cashflowGap || 0) > 100;
      const totContrib = (y.rrspContribution || 0) + (y.tfsaContribution || 0) + (y.fhsaContribution || 0) + (y.nonRegContribution || 0);
      const outOfPocketSav = y.outOfPocketContributions !== undefined
        ? y.outOfPocketContributions
        : Math.max(0, totContrib - (y.employerMatchContribution || 0));
      const isPausedWorkingYear = !y.isRetired && outOfPocketSav <= 0 && (hasBuf || hasGap || (y.employmentIncome || 0) > 0);
      if (isPausedWorkingYear) {
        pausedSavingsWorkingYears++;
      }
      if (hasBuf || hasGap || isPausedWorkingYear) {
        deficitOrBufferYears++;
      }
      if (y.isEarlyDepletionYear) {
        if (earlyDepletionStartAge === null) earlyDepletionStartAge = y.age;
        totalEarlyBufferDraw += y.deficitBufferDrawTotal || 0;
      }
      if (hasGap) {
        unfundedYears++;
        totalUnfundedGap += y.cashflowGap || 0;
      }
    }
    return {
      working,
      retirement,
      deficitOrBufferYears,
      pausedSavingsWorkingYears,
      earlyDepletionStartAge,
      totalEarlyBufferDraw,
      unfundedYears,
      totalUnfundedGap
    };
  }, [yearlyResults]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    const query = debouncedSearchTerm.trim().toLowerCase();
    const firstAge = yearlyResults[0]?.age;
    const lastAge = yearlyResults[yearlyResults.length - 1]?.age;

    return yearlyResults.filter((yr) => {
      // Search query filter
      if (query) {
        const calendarYear = yr.calendarYear ?? getCalendarYearForSimYear(yr.year);
        const matchAge = String(yr.age).includes(query);
        const matchYear = String(calendarYear).includes(query) || String(yr.year).includes(query);
        const matchNotes = yr.notes?.some((n) => n.toLowerCase().includes(query));
        const matchBadges = yr.milestoneBadges?.some(
          (b) => b.label.toLowerCase().includes(query) || b.shortLabel.toLowerCase().includes(query)
        );
        if (!matchAge && !matchYear && !matchNotes && !matchBadges) {
          return false;
        }
      }

      if (filterMode === 'working') {
        return !yr.isRetired;
      }
      if (filterMode === 'retirement') {
        return yr.isRetired;
      }
      if (filterMode === 'deficits') {
        const totContrib = (yr.rrspContribution || 0) + (yr.tfsaContribution || 0) + (yr.fhsaContribution || 0) + (yr.nonRegContribution || 0);
        const outOfPocketSav = yr.outOfPocketContributions !== undefined
          ? yr.outOfPocketContributions
          : Math.max(0, totContrib - (yr.employerMatchContribution || 0));
        const isPaused = !yr.isRetired && outOfPocketSav <= 0 && ((yr.employmentIncome || 0) > 0 || (yr.deficitBufferDrawTotal || 0) > 1 || (yr.cashflowGap || 0) > 100);
        return (yr.deficitBufferDrawTotal || 0) > 1 || (yr.cashflowGap || 0) > 100 || isPaused;
      }
      if (filterMode === 'milestones') {
        const isStart = yr.age === firstAge;
        const isRetire = yr.age === retirementAge;
        const isEnd = yr.age === lastAge;
        const hasBadges = Boolean(yr.milestoneBadges && yr.milestoneBadges.length > 0);
        const hasSignificantNotes = Boolean(yr.notes && yr.notes.length > 0);
        const isCrossover = Boolean(yr.isCrossoverMilestone);
        const isDebtFree = Boolean(yr.isDebtFreeMilestone || yr.isMortgageFreeMilestone);
        const isGovPensionAge = yr.age === 65 || yr.age === 71;

        return isStart || isRetire || isEnd || hasBadges || hasSignificantNotes || isCrossover || isDebtFree || isGovPensionAge;
      }

      return true;
    });
  }, [yearlyResults, filterMode, debouncedSearchTerm, retirementAge]);

  // Totals calculations for filtered view
  const summaryTotals = useMemo(() => {
    let totalSalary = 0;
    let totalPensions = 0;
    let totalWithdrawals = 0;
    let totalInflows = 0;
    let totalLivingExpenses = 0;
    let totalRentMortgage = 0;
    let totalDebt = 0;
    let totalOutflows = 0;
    let totalTax = 0;
    let totalSavings = 0;
    let totalNetSurplus = 0;
    let totalTaxableIncome = 0;

    filteredData.forEach((yr) => {
      const sal = yr.employmentIncome || 0;
      const pen = (yr.cppIncome || 0) + (yr.oasNetIncome || 0);
      const wth = yr.totalWithdrawals || 0;
      const evIn = yr.lifeEventInflow || 0;
      const inflow = sal + pen + wth + evIn;
      const rentMort = yr.rentOrMortgagePayment ?? 0;
      const living = yr.livingExpensesNominal ?? Math.max(0, (yr.targetSpendingNominal || 0) - rentMort);
      const dbt = yr.debtPayment || 0;
      const evOut = yr.lifeEventOutflow || 0;
      const totContrib = (yr.rrspContribution || 0) + (yr.tfsaContribution || 0) + (yr.fhsaContribution || 0) + (yr.nonRegContribution || 0);
      const sav = yr.outOfPocketContributions !== undefined
        ? yr.outOfPocketContributions
        : Math.max(0, totContrib - (yr.employerMatchContribution || 0));
      const outflow = living + rentMort + dbt + evOut + sav;
      const tax = yr.totalTaxPaid || 0;
      const hasGap = (yr.cashflowGap || 0) > 100;
      const rawNet = inflow - outflow - tax;
      const netFlow = hasGap ? -(yr.cashflowGap || 0) : Math.abs(rawNet) <= 5 ? 0 : rawNet;

      totalSalary += sal;
      totalPensions += pen;
      totalWithdrawals += wth;
      totalInflows += inflow;
      totalLivingExpenses += living;
      totalRentMortgage += rentMort;
      totalDebt += dbt;
      totalOutflows += outflow;
      totalTax += tax;
      totalSavings += sav;
      totalNetSurplus += netFlow;
      totalTaxableIncome += (yr.taxableIncome || 0);
    });

    const avgEffTax = totalTaxableIncome > 0 ? (totalTax / totalTaxableIncome) * 100 : 0;

    return {
      totalSalary,
      totalPensions,
      totalWithdrawals,
      totalInflows,
      totalLivingExpenses,
      totalRentMortgage,
      totalDebt,
      totalOutflows,
      totalTax,
      totalSavings,
      totalNetSurplus,
      avgEffTax
    };
  }, [filteredData]);

  // Handle Export to Excel
  const handleExportExcel = useCallback(async () => {
    if (isExporting) return;
    try {
      setIsExporting(true);
      const resolvedInputs = propInputs ?? useSimulationStore.getState().inputs;
      await runWithExcelExportOverlay(
        {
          title: 'Exporting Cash Flow & Tax Ledger',
          processingSubtitle:
            'Formatting annual inflows, living outflows, CRA tax schedules, and net surplus formulas...',
          successMessage: 'Your Annual Cash Flow & Tax Ledger (.xlsx) has started downloading.'
        },
        async ({ exportCashFlowLedgerToExcel }) => {
          await exportCashFlowLedgerToExcel({
            data: yearlyResults,
            filterMode,
            retirementAge,
            province,
            inputs: resolvedInputs
          });
        }
      );
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to export cash flow ledger to Excel:', err);
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, propInputs, yearlyResults, filterMode, retirementAge, province]);

  return (
    <div
      ref={tableContainerRef}
      className={`bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-sm transition-all duration-200 ${
        isFullscreen
          ? 'fixed inset-0 z-50 h-dvh w-screen rounded-none border-0 flex flex-col overflow-hidden p-4 sm:p-6 bg-slate-50 dark:bg-[#0B0F17]'
          : 'rounded-2xl border p-5 sm:p-6'
      }`}
    >
      {/* Table Top Controls & Metadata Header */}
      <div
        className={`shrink-0 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 ${
          isCollapsed ? '' : 'pb-4 sm:pb-5 border-b border-slate-100 dark:border-slate-800'
        }`}
      >
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 rounded-xl border border-indigo-100/60 dark:border-indigo-800/60 shadow-xs">
              <Table className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
                Annual Cash Flow & Tax Liability Ledger
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {filteredData.length} {filteredData.length === 1 ? 'Year' : 'Years'}
                </span>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                  title="Date this ledger was generated"
                >
                  <Calendar className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                  <span>Generated {formatLedgerGeneratedDate()}</span>
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comprehensive accounting schedule of employment income, government pensions, living outflows, CRA tax liabilities, and net spendable cash surplus.
              </p>
            </div>
          </div>
        </div>

        {/* Right side controls: Fullscreen, Excel Export & Collapse Toggle */}
        <div className="flex items-center gap-2.5 w-full lg:w-auto justify-end flex-wrap">
          {!isCollapsed && (
            <>
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/80 rounded-xl transition-colors cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span className="hidden sm:inline">Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl text-white shadow-sm transition-all cursor-pointer ${
                  exportSuccess
                    ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300 dark:ring-emerald-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98]'
                } disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Excel...</span>
                  </>
                ) : exportSuccess ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Downloaded!</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Export Cash Flow (Excel)</span>
                  </>
                )}
              </button>
            </>
          )}

          <SectionCollapseButton
            isCollapsed={isCollapsed}
            onToggle={() => {
              if (!isCollapsed && isFullscreen) {
                setIsFullscreen(false);
              }
              toggleSectionCollapse('cashFlowLedger');
            }}
            sectionLabel="Annual Cash Flow & Tax Liability Ledger"
          />
        </div>
      </div>

      {!isCollapsed && (
        <>

      {/* Cash Flow Deficit & Buffer Depletion Alert Strip */}
      {phaseCounts.deficitOrBufferYears > 0 && (
        <div
          className={`shrink-0 mt-3 sm:mt-4 rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
            phaseCounts.unfundedYears > 0
              ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200'
              : 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <div className="leading-snug">
              {phaseCounts.earlyDepletionStartAge !== null && (
                <span>
                  <strong>Early Account Depletion at Age {phaseCounts.earlyDepletionStartAge}:</strong>{' '}
                  {formatCur(phaseCounts.totalEarlyBufferDraw, false)} drawn pre-retirement via{' '}
                  <span className="font-mono font-semibold">
                    {activeBufferOrder.length > 0 ? activeBufferOrder.map(getBufferAccountLabel).join(' → ') : 'No buffers'}
                  </span>
                  .{' '}
                </span>
              )}
              {phaseCounts.pausedSavingsWorkingYears > 0 && (
                <span>
                  <strong className="text-amber-800 dark:text-amber-300">
                    Contributions paused ($0 invested) in {phaseCounts.pausedSavingsWorkingYears} working {phaseCounts.pausedSavingsWorkingYears === 1 ? 'year' : 'years'}
                  </strong>{' '}
                  due to cash flow constraints.{' '}
                </span>
              )}
              {phaseCounts.unfundedYears > 0 && (
                <span>
                  <strong className="text-rose-700 dark:text-rose-300">
                    {phaseCounts.unfundedYears} unfunded shortfall {phaseCounts.unfundedYears === 1 ? 'year' : 'years'} (-{formatCur(phaseCounts.totalUnfundedGap, false)})
                  </strong>{' '}
                  after exhausting selected buffer accounts.
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveInputTab('strategy');
              setActiveView('inputs');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 transition cursor-pointer shrink-0 self-start sm:self-center"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Edit Buffer Order</span>
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 sm:pt-4 pb-3 sm:pb-4">
        {/* Filter Tabs */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/80 text-xs overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            All Years ({yearlyResults.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('working')}
            className={`px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
              filterMode === 'working'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Working Phase ({phaseCounts.working})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('retirement')}
            className={`px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
              filterMode === 'retirement'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Retirement ({phaseCounts.retirement})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('milestones')}
            className={`px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
              filterMode === 'milestones'
                ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Key Milestones
          </button>
          {phaseCounts.deficitOrBufferYears > 0 && (
            <button
              type="button"
              onClick={() => setFilterMode('deficits')}
              className={`px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                filterMode === 'deficits'
                  ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs font-semibold'
                  : 'text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300'
              }`}
            >
              Buffer / Shortfall ({phaseCounts.deficitOrBufferYears})
            </button>
          )}
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            defaultValue=""
            onChange={handleSearchChange}
            placeholder="Search age, year, note..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:focus:border-indigo-400 transition-all"
          />
          {hasSearchText && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div
        className={`relative overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs ${
          isFullscreen ? 'flex-1 min-h-0' : 'max-h-[640px]'
        }`}
      >
        <table className="w-full text-xs text-left border-collapse">
          {/* Header Row */}
          <thead className="bg-slate-900 dark:bg-slate-950 text-white sticky top-0 z-20 shadow-xs text-[11px] font-semibold tracking-wider uppercase select-none">
            {/* Top Grouping Header */}
            <tr className="border-b border-slate-800 text-[10px]">
              <th colSpan={3} className="py-2 px-3 text-center bg-slate-950/80 border-r border-slate-800 text-slate-300 font-bold">
                Timeline
              </th>
              <th colSpan={4} className="py-2 px-3 text-center bg-indigo-950/70 border-r border-slate-800 text-indigo-200 font-bold">
                Cash Inflows (Income & Withdrawals)
              </th>
              <th colSpan={5} className="py-2 px-3 text-center bg-rose-950/70 border-r border-slate-800 text-rose-200 font-bold">
                Cash Outflows (Living, Housing, Debt &amp; Savings)
              </th>
              <th colSpan={3} className="py-2 px-3 text-center bg-purple-950/70 border-r border-slate-800 text-purple-200 font-bold">
                CRA Taxes &amp; Rates
              </th>
              <th colSpan={1} className="py-2 px-3 text-center bg-emerald-950/80 border-r border-slate-800 text-emerald-200 font-bold">
                Net Position
              </th>
              <th colSpan={1} className="py-2 px-3 text-center bg-slate-950/80 text-slate-300 font-bold">
                Milestones &amp; Events
              </th>
            </tr>
            {/* Column specific header */}
            <tr>
              <th className="py-2.5 px-3 text-center font-bold">Age</th>
              <th className="py-2.5 px-3 text-center font-bold">Year</th>
              <th className="py-2.5 px-3 text-center font-bold border-r border-slate-800">Phase</th>

              {/* Inflow breakdown */}
              <th className="py-2.5 px-3 text-right font-medium text-indigo-100">Salary / Earned</th>
              <th className="py-2.5 px-3 text-right font-medium text-indigo-100">CPP &amp; OAS</th>
              <th className="py-2.5 px-3 text-right font-medium text-indigo-100">Portfolio Draw</th>
              <th className="py-2.5 px-3 text-right font-bold text-emerald-300 bg-slate-800/60 border-r border-slate-800">
                Total Inflow
              </th>

              {/* Outflow breakdown */}
              <th className="py-2.5 px-3 text-right font-medium text-rose-100">Living Exp.</th>
              <th className="py-2.5 px-3 text-right font-medium text-blue-200">Rent / Mort.</th>
              <th className="py-2.5 px-3 text-right font-medium text-orange-200">Debts</th>
              <th
                className="py-2.5 px-3 text-right font-medium text-teal-200"
                title="Annual out-of-pocket contributions & surplus deployed into RRSP, FHSA, TFSA & Non-Registered accounts (shows Paused when $0 is invested in a working year due to cash flow pressure)"
              >
                Savings / Contribs
              </th>
              <th
                className="py-2.5 px-3 text-right font-bold text-rose-300 bg-slate-800/60 border-r border-slate-800"
                title="Total Cash Outflow = Living Exp. + Rent/Mort. + Debts + Life Events + Savings Deployed"
              >
                Total Outflow
              </th>

              {/* Taxes */}
              <th className="py-2.5 px-3 text-right font-bold text-purple-200">CRA Tax Paid</th>
              <th className="py-2.5 px-2.5 text-center font-medium text-purple-300">Effective %</th>
              <th className="py-2.5 px-2.5 text-center font-medium text-purple-300 border-r border-slate-800">Marginal %</th>

              {/* Net Cash Flow */}
              <th
                className="py-2.5 px-3 text-right font-bold text-emerald-300 bg-emerald-950/40 border-r border-slate-800"
                title="Total Inflow - Total Outflow (incl. Deployed Savings) - CRA Tax Paid"
              >
                Net Cash Flow
              </th>

              {/* Notes */}
              <th className="py-2.5 px-4 text-left font-medium min-w-[200px]">Strategic Notes</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
            {filteredData.length === 0 ? (
              <tr>
                <td colSpan={17} className="py-12 text-center text-slate-400 dark:text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No cash flow records match your filter.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterMode('all');
                        clearSearch();
                      }}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold cursor-pointer underline"
                    >
                      Reset filters
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredData.map((yr, idx) => (
                <CashFlowLedgerRow
                  key={yr.age}
                  yr={yr}
                  idx={idx}
                  isRetirementRow={yr.age === retirementAge}
                  isHighlighted={highlightedAge === yr.age}
                  onMouseEnterAge={handleRowMouseEnter}
                  onMouseLeave={handleRowMouseLeave}
                  onInspectYear={openYearInspector}
                />
              ))
            )}
          </tbody>

          {/* Table Footer Totals */}
          {filteredData.length > 0 && (
            <tfoot className="bg-slate-100 dark:bg-slate-800 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white sticky bottom-0 z-10 shadow-md">
              <tr className="border-b-2 border-slate-900 dark:border-slate-600">
                <td colSpan={3} className="py-3 px-3 text-left font-black tracking-wider text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-700 uppercase text-[10px]">
                  CUMULATIVE TOTALS
                </td>

                {/* Salary */}
                <td className="py-3 px-3 text-right text-slate-900 dark:text-slate-100">
                  {formatCur(summaryTotals.totalSalary, false)}
                </td>

                {/* Pensions */}
                <td className="py-3 px-3 text-right text-indigo-800 dark:text-indigo-300">
                  {formatCur(summaryTotals.totalPensions, false)}
                </td>

                {/* Withdrawals */}
                <td className="py-3 px-3 text-right text-slate-900 dark:text-slate-100">
                  {formatCur(summaryTotals.totalWithdrawals, false)}
                </td>

                {/* Total Inflow */}
                <td className="py-3 px-3 text-right text-emerald-800 dark:text-emerald-300 bg-emerald-100/60 dark:bg-emerald-950/50 border-r border-slate-300 dark:border-slate-700">
                  {formatCur(summaryTotals.totalInflows, false)}
                </td>

                {/* Living */}
                <td className="py-3 px-3 text-right text-slate-900 dark:text-slate-100">
                  {formatCur(summaryTotals.totalLivingExpenses, false)}
                </td>

                {/* Rent / Mortgage */}
                <td className="py-3 px-3 text-right text-blue-800 dark:text-blue-300">
                  {formatCur(summaryTotals.totalRentMortgage, false)}
                </td>

                {/* Debts */}
                <td className="py-3 px-3 text-right text-orange-800 dark:text-orange-300">
                  {formatCur(summaryTotals.totalDebt, false)}
                </td>

                {/* Savings / Contributions Deployed */}
                <td className="py-3 px-3 text-right text-teal-800 dark:text-teal-300">
                  {formatCur(summaryTotals.totalSavings, false)}
                </td>

                {/* Total Outflow (incl. Deployed Savings) */}
                <td className="py-3 px-3 text-right text-rose-800 dark:text-rose-300 bg-rose-100/60 dark:bg-rose-950/50 border-r border-slate-300 dark:border-slate-700">
                  {formatCur(summaryTotals.totalOutflows, false)}
                </td>

                {/* CRA Taxes */}
                <td className="py-3 px-3 text-right text-purple-800 dark:text-purple-300">
                  {formatCur(summaryTotals.totalTax, false)}
                </td>

                {/* Avg Effective Tax */}
                <td className="py-3 px-2.5 text-center text-purple-900 dark:text-purple-300 font-mono text-[11px]">
                  {summaryTotals.avgEffTax.toFixed(1)}%
                </td>

                {/* Marginal - blank in totals */}
                <td className="py-3 px-2.5 text-center text-slate-400 dark:text-slate-500 border-r border-slate-300 dark:border-slate-700 font-normal">
                  -
                </td>

                {/* Net Cash Flow */}
                <td className={`py-3 px-3 text-right font-black border-r border-slate-300 dark:border-slate-700 ${
                  summaryTotals.totalNetSurplus >= 0
                    ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/60'
                    : 'text-rose-800 dark:text-rose-300 bg-rose-100/70 dark:bg-rose-950/60'
                }`}>
                  {formatCur(summaryTotals.totalNetSurplus, false)}
                </td>

                {/* Notes footer */}
                <td className="py-3 px-4 text-left text-xs font-normal text-slate-500 dark:text-slate-400 italic">
                  Lifetime model across {filteredData.length} simulation {filteredData.length === 1 ? 'year' : 'years'}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Audit & Compliance Footer Notice */}
      <div className="shrink-0 mt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 px-1">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>Excel export preserves native SUM, difference, and IF logic formulas with audit-grade double borders.</span>
        </div>
        <div className="text-slate-400 dark:text-slate-500">
          Province: <span className="font-semibold text-slate-600 dark:text-slate-300">{province}</span> • Target Retirement: <span className="font-semibold text-slate-600 dark:text-slate-300">Age {retirementAge}</span>
        </div>
      </div>
        </>
      )}
    </div>
  );
});

CashFlowLedgerTable.displayName = 'CashFlowLedgerTable';
