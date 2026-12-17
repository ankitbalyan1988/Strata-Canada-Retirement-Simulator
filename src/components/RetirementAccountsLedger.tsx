import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
  AccountAnnualRollforward,
  RetirementInputs,
  YearSimulationResult
} from '../types/retirement';
import { useSimulationStore } from '../store/useSimulationStore';
import { SectionCollapseButton } from './SectionCollapseButton';
import { runWithExcelExportOverlay } from '../utils/excelExportRunner';
import { dynamicImportWithRetry } from '../utils/dynamicImportWithRetry';
import type { AccountExportDescriptor } from '../utils/accountsExcelExport';
import { formatLedgerGeneratedDate, getCalendarYearForSimYear } from '../utils/dateOfBirth';
import {
  Wallet,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Maximize2,
  Minimize2,
  FileSpreadsheet,
  Loader2,
  Landmark,
  Sparkles,
  Home,
  TrendingUp,
  Layers,
  Users,
  User,
  SlidersHorizontal,
  ArrowUpRight,
  Calendar
} from 'lucide-react';

type OwnerScope = 'combined' | 'primary' | 'spouse';
type RowFilterMode = 'all' | 'working' | 'retirement' | 'activity';

const SEARCH_DEBOUNCE_MS = 140;

interface AccountScheduleEntry {
  age: number;
  ageStr: string;
  year: number;
  yearStr: string;
  calendarYear: number;
  calendarYearStr: string;
  isPartialYear?: boolean;
  daysRemainingInYear?: number;
  yearFraction?: number;
  isRetired: boolean;
  phaseLower: 'retirement' | 'working';
  isRrifActive: boolean;
  isRetirementRow: boolean;
  isEarlyDepletionYear: boolean;
  hasUnfundedShortfall: boolean;
  roll: AccountAnnualRollforward;
  variance: number;
  eventTags: string[];
}

interface AccountLedgerDefinition {
  id: string;
  sectionKey: string;
  name: string;
  shortName: string;
  taxBadge: string;
  subtitle: string;
  returnBadge: string;
  accent: 'indigo' | 'emerald' | 'sky' | 'amber' | 'violet' | 'slate';
  isSubAccount?: boolean;
  parentGroup?: 'nonReg';
  plannedContributionRef: number;
  entries: AccountScheduleEntry[];
  hasAnyTransfers: boolean;
  initialStarting: number;
  totalContributions: number;
  totalEmployerMatch: number;
  totalTransfersIn: number;
  totalWithdrawals: number;
  totalBufferDraws: number;
  totalHousingDraws: number;
  totalFhsaRolloverOut: number;
  totalInterestEarned: number;
  finalClosing: number;
  maxRowVariance: number;
  cumulativeVariance: number;
}

const ACCENT_STYLES: Record<
  AccountLedgerDefinition['accent'],
  {
    iconBg: string;
    iconText: string;
    badge: string;
    headerBar: string;
    activePill: string;
  }
> = {
  indigo: {
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/70 dark:border-indigo-800/60',
    iconText: 'text-indigo-600 dark:text-indigo-400',
    badge: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
    headerBar: 'bg-indigo-950',
    activePill: 'bg-indigo-600 text-white shadow-xs'
  },
  emerald: {
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/70 dark:border-emerald-800/60',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    headerBar: 'bg-emerald-950',
    activePill: 'bg-emerald-600 text-white shadow-xs'
  },
  sky: {
    iconBg: 'bg-sky-50 dark:bg-sky-950/60 border-sky-200/70 dark:border-sky-800/60',
    iconText: 'text-sky-600 dark:text-sky-400',
    badge: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
    headerBar: 'bg-sky-950',
    activePill: 'bg-sky-600 text-white shadow-xs'
  },
  amber: {
    iconBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200/70 dark:border-amber-800/60',
    iconText: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    headerBar: 'bg-amber-950',
    activePill: 'bg-amber-600 text-white shadow-xs'
  },
  violet: {
    iconBg: 'bg-violet-50 dark:bg-violet-950/60 border-violet-200/70 dark:border-violet-800/60',
    iconText: 'text-violet-600 dark:text-violet-400',
    badge: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/60',
    headerBar: 'bg-violet-950',
    activePill: 'bg-violet-600 text-white shadow-xs'
  },
  slate: {
    iconBg: 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
    iconText: 'text-slate-700 dark:text-slate-200',
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    headerBar: 'bg-slate-900',
    activePill: 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
  }
};

const CATEGORY_LABELS: Record<string, string> = {
  savings: 'High-Interest Savings',
  gic: 'Fixed-Term GIC',
  investment: 'Taxable Investments',
  other: 'Other Non-Registered'
};

const ZERO_ROLL: AccountAnnualRollforward = {
  startingBalance: 0,
  contributions: 0,
  transfersIn: 0,
  withdrawals: 0,
  interestEarned: 0,
  closingBalance: 0
};

function formatCurrency(val: number, showCents: boolean, allowZeroDash = true): string {
  if (!Number.isFinite(val)) return '-';
  const threshold = showCents ? 0.005 : 0.5;
  if (Math.abs(val) < threshold) {
    return allowZeroDash ? '-' : showCents ? '$0.00' : '$0';
  }
  const absFormatted = Math.abs(val).toLocaleString('en-CA', {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0
  });
  return val < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

function buildDefinitionFromRows(
  config: {
    id: string;
    sectionKey: string;
    name: string;
    shortName: string;
    taxBadge: string;
    subtitle: string;
    returnBadge: string;
    accent: AccountLedgerDefinition['accent'];
    isSubAccount?: boolean;
    parentGroup?: 'nonReg';
    plannedContributionRef: number;
    isRrsp?: boolean;
  },
  yearlyResults: YearSimulationResult[],
  retirementAge: number,
  extractor: (yr: YearSimulationResult) => AccountAnnualRollforward
): AccountLedgerDefinition {
  let hasAnyTransfers = false;
  let totalContributions = 0;
  let totalEmployerMatch = 0;
  let totalTransfersIn = 0;
  let totalWithdrawals = 0;
  let totalBufferDraws = 0;
  let totalHousingDraws = 0;
  let totalFhsaRolloverOut = 0;
  let totalInterestEarned = 0;
  let maxRowVariance = 0;

  const entries: AccountScheduleEntry[] = yearlyResults.map((yr) => {
    const roll = extractor(yr) || ZERO_ROLL;
    const expectedClose =
      roll.startingBalance +
      roll.contributions +
      roll.transfersIn -
      roll.withdrawals +
      roll.interestEarned;
    const variance = Math.abs(expectedClose - roll.closingBalance);
    if (variance > maxRowVariance) maxRowVariance = variance;

    if (Math.abs(roll.transfersIn) >= 0.005) hasAnyTransfers = true;
    totalContributions += roll.contributions;
    totalEmployerMatch += roll.employerMatch || 0;
    totalTransfersIn += roll.transfersIn;
    totalWithdrawals += roll.withdrawals;
    totalBufferDraws += roll.bufferDraw || 0;
    totalHousingDraws += roll.housingDraw || 0;
    totalFhsaRolloverOut += roll.fhsaRolloverOut || 0;
    totalInterestEarned += roll.interestEarned;

    const tags: string[] = [];
    if ((roll.employerMatch || 0) >= 0.01) tags.push('employer match');
    if ((roll.retirementSurplusIn || 0) >= 0.01) tags.push('surplus reinvested');
    if ((roll.fhsaRolloverIn || 0) >= 0.01) tags.push('fhsa rollover in');
    if ((roll.fhsaRolloverOut || 0) >= 0.01) tags.push('fhsa rollover out');
    if ((roll.homeSaleIn || 0) >= 0.01) tags.push('home sale proceeds');
    if ((roll.meltdownReinvestIn || 0) >= 0.01) tags.push('meltdown reinvest');
    if ((roll.meltdownDraw || 0) >= 0.01) tags.push('rrsp meltdown');
    if ((roll.housingDraw || 0) >= 0.01) tags.push('home purchase');
    if ((roll.bufferDraw || 0) >= 0.01) tags.push(yr.isRetired ? 'retirement buffer' : 'early buffer');
    if (config.isRrsp && yr.age >= 72 && roll.withdrawals >= 0.01) tags.push('rrif');

    const calendarYear = yr.calendarYear ?? getCalendarYearForSimYear(yr.year);

    return {
      age: yr.age,
      ageStr: String(yr.age),
      year: yr.year,
      yearStr: String(yr.year),
      calendarYear,
      calendarYearStr: String(calendarYear),
      isPartialYear: yr.isPartialYear,
      daysRemainingInYear: yr.daysRemainingInYear,
      yearFraction: yr.yearFraction,
      isRetired: yr.isRetired,
      phaseLower: yr.isRetired ? 'retirement' : 'working',
      isRrifActive: Boolean(config.isRrsp && yr.age >= 72),
      isRetirementRow: yr.age === retirementAge,
      isEarlyDepletionYear: Boolean(yr.isEarlyDepletionYear),
      hasUnfundedShortfall: (yr.cashflowGap || 0) > 100,
      roll,
      variance,
      eventTags: tags
    };
  });

  const initialStarting = entries[0]?.roll.startingBalance ?? 0;
  const finalClosing = entries[entries.length - 1]?.roll.closingBalance ?? 0;
  const cumulativeExpected =
    initialStarting + totalContributions + totalTransfersIn - totalWithdrawals + totalInterestEarned;
  const cumulativeVariance = Math.abs(cumulativeExpected - finalClosing);

  return {
    ...config,
    entries,
    hasAnyTransfers,
    initialStarting,
    totalContributions,
    totalEmployerMatch,
    totalTransfersIn,
    totalWithdrawals,
    totalBufferDraws,
    totalHousingDraws,
    totalFhsaRolloverOut,
    totalInterestEarned,
    finalClosing,
    maxRowVariance,
    cumulativeVariance
  };
}

interface RetirementAccountLedgerRowProps {
  entry: AccountScheduleEntry;
  rowIndex: number;
  accountId: string;
  hasAnyTransfers: boolean;
  plannedContributionRef: number;
  showCents: boolean;
  isHovered: boolean;
  onMouseEnterAge: (age: number) => void;
  onMouseLeaveAge: () => void;
}

const RetirementAccountLedgerRow: React.FC<RetirementAccountLedgerRowProps> = React.memo(
  ({
    entry,
    rowIndex,
    accountId,
    hasAnyTransfers,
    plannedContributionRef,
    showCents,
    isHovered,
    onMouseEnterAge,
    onMouseLeaveAge
  }) => {
    const handleMouseEnter = useCallback(() => {
      onMouseEnterAge(entry.age);
    }, [onMouseEnterAge, entry.age]);

    const { roll } = entry;
    const hasBufferDraw = (roll.bufferDraw || 0) >= 0.01;
    const hasHousingDraw = (roll.housingDraw || 0) >= 0.01;
    const hasMeltdownDraw = (roll.meltdownDraw || 0) >= 0.01;
    const hasFhsaOut = (roll.fhsaRolloverOut || 0) >= 0.01;
    const hasMatch = (roll.employerMatch || 0) >= 0.01;
    const hasSurplusIn = (roll.retirementSurplusIn || 0) >= 0.01;
    const hasFhsaIn = (roll.fhsaRolloverIn || 0) >= 0.01;
    const hasHomeSaleIn = (roll.homeSaleIn || 0) >= 0.01;
    const hasMeltdownIn = (roll.meltdownReinvestIn || 0) >= 0.01;
    const isContribPaused =
      !entry.isRetired &&
      plannedContributionRef > 0 &&
      roll.contributions < 0.01 &&
      (entry.isEarlyDepletionYear || entry.hasUnfundedShortfall);
    const rowOk = entry.variance < 0.005;

    return (
      <tr
        onMouseEnter={handleMouseEnter}
        onMouseLeave={onMouseLeaveAge}
        className={`transition-colors ${
          entry.isRetirementRow
            ? 'bg-amber-50/75 dark:bg-amber-950/35 border-y-2 border-amber-300/80 dark:border-amber-600/60'
            : hasBufferDraw && !entry.isRetired
            ? 'bg-amber-50/40 dark:bg-amber-950/20'
            : isHovered
            ? 'bg-slate-100/80 dark:bg-slate-800/70'
            : rowIndex % 2 === 0
            ? 'bg-white dark:bg-slate-900'
            : 'bg-slate-50/45 dark:bg-slate-900/60'
        }`}
      >
        {/* Age */}
        <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white whitespace-nowrap">
          <div className="inline-flex items-center justify-center gap-1">
            <span>{entry.age}</span>
            {entry.isRetirementRow && (
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500 text-white">
                RETIRE
              </span>
            )}
            {accountId === 'rrsp' && entry.age === 72 && (
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-600 text-white">
                RRIF
              </span>
            )}
          </div>
        </td>

        {/* Year (Actual Calendar Year) */}
        <td
          className="py-2 px-2.5 text-center font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
          title={
            entry.isPartialYear
              ? `Simulation Year ${entry.year} • Prorated for remaining ${entry.daysRemainingInYear ?? 0} days of ${entry.calendarYear} (${((entry.yearFraction ?? 0) * 100).toFixed(1)}% of year)`
              : `Simulation Year ${entry.year}`
          }
        >
          <div>{entry.calendarYear}</div>
          {entry.isPartialYear && (
            <div className="text-[9px] font-sans font-semibold text-amber-600 dark:text-amber-400 leading-tight mt-0.5">
              {(entry.daysRemainingInYear ?? 0) === 0 ? 'Year-end' : `${entry.daysRemainingInYear}d left`}
            </div>
          )}
        </td>

        {/* Phase */}
        <td className="py-2 px-3 text-center border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
          <span
            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              entry.isRrifActive
                ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200/60 dark:border-violet-800/60'
                : entry.isRetired
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60'
                : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60'
            }`}
          >
            {entry.isRrifActive
              ? 'RRIF'
              : entry.isRetired
              ? 'Retirement'
              : 'Working'}
          </span>
        </td>

        {/* Starting Balance */}
        <td className="py-2 px-3 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
          {formatCurrency(roll.startingBalance, showCents, false)}
        </td>

        {/* Contributions */}
        <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
          {roll.contributions >= 0.005 ? (
            <div className="flex flex-col items-end">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                +{formatCurrency(roll.contributions, showCents, false)}
              </span>
              {hasMatch && (
                <span
                  title={`Includes ${formatCurrency(roll.employerMatch || 0, true, false)} employer RRSP match`}
                  className="text-[9px] font-semibold text-indigo-600 dark:text-indigo-400"
                >
                  incl. {formatCurrency(roll.employerMatch || 0, showCents, false)} match
                </span>
              )}
              {hasSurplusIn && (
                <span className="text-[9px] font-semibold text-teal-600 dark:text-teal-400">
                  Surplus Reinv.
                </span>
              )}
            </div>
          ) : isContribPaused ? (
            <span
              title="Contributions paused automatically due to household cash flow deficit"
              className="inline-block text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-800/60"
            >
              Paused
            </span>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">-</span>
          )}
        </td>

        {/* Transfers / Events (dynamic) */}
        {hasAnyTransfers && (
          <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
            {roll.transfersIn >= 0.005 ? (
              <div className="flex flex-col items-end">
                <span className="font-semibold text-sky-700 dark:text-sky-400">
                  +{formatCurrency(roll.transfersIn, showCents, false)}
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {hasFhsaIn && (
                    <span className="text-[9px] font-semibold text-sky-600 dark:text-sky-400">
                      FHSA Rollover
                    </span>
                  )}
                  {hasHomeSaleIn && (
                    <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Home Sale
                    </span>
                  )}
                  {hasMeltdownIn && (
                    <span className="text-[9px] font-semibold text-violet-600 dark:text-violet-400">
                      Meltdown Reinv.
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <span className="text-slate-300 dark:text-slate-600">-</span>
            )}
          </td>
        )}

        {/* Withdrawals */}
        <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
          {roll.withdrawals >= 0.005 ? (
            <div className="flex flex-col items-end">
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                -{formatCurrency(roll.withdrawals, showCents, false)}
              </span>
              <div className="flex flex-wrap justify-end gap-1 mt-0.5">
                {hasBufferDraw && (
                  <span
                    title={`Cashflow deficit buffer draw: ${formatCurrency(roll.bufferDraw || 0, true, false)}`}
                    className="text-[9px] font-bold uppercase px-1 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
                  >
                    {entry.isRetired ? 'Ret. Buffer' : 'Early Buffer'}
                  </span>
                )}
                {hasMeltdownDraw && (
                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300">
                    Meltdown
                  </span>
                )}
                {hasHousingDraw && (
                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300">
                    Home Purchase
                  </span>
                )}
                {hasFhsaOut && (
                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                    To RRSP
                  </span>
                )}
              </div>
            </div>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">-</span>
          )}
        </td>

        {/* Interest Earned */}
        <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
          {Math.abs(roll.interestEarned) >= 0.005 ? (
            <span
              className={`font-semibold ${
                roll.interestEarned > 0
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {roll.interestEarned > 0 ? '+' : ''}
              {formatCurrency(roll.interestEarned, showCents, false)}
            </span>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">-</span>
          )}
        </td>

        {/* Closing Balance */}
        <td className="py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap border-l border-slate-100 dark:border-slate-800 text-slate-900 dark:text-white">
          {formatCurrency(roll.closingBalance, showCents, false)}
        </td>

        {/* Tie-Out Check */}
        <td className="py-2 px-2.5 text-center whitespace-nowrap">
          {rowOk ? (
            <span
              title={`Verified: ${formatCurrency(roll.startingBalance, true, false)} + ${formatCurrency(roll.contributions, true, false)}${
                roll.transfersIn >= 0.005
                  ? ` + ${formatCurrency(roll.transfersIn, true, false)}`
                  : ''
              } − ${formatCurrency(roll.withdrawals, true, false)} + ${formatCurrency(roll.interestEarned, true, false)} = ${formatCurrency(roll.closingBalance, true, false)} (Variance: $0.00)`}
              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          ) : (
            <span
              title={`Variance detected: ${formatCurrency(entry.variance, true, false)}`}
              className="inline-flex items-center justify-center text-rose-500"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
          )}
        </td>
      </tr>
    );
  }
);

RetirementAccountLedgerRow.displayName = 'RetirementAccountLedgerRow';

interface SingleAccountLedgerCardProps {
  account: AccountLedgerDefinition;
  showCents: boolean;
  highlightedAge: number | null;
  generatedDateLabel: string;
  onHoverAge: (age: number | null) => void;
}

const SingleAccountLedgerCard: React.FC<SingleAccountLedgerCardProps> = React.memo(
  ({ account, showCents, highlightedAge, generatedDateLabel, onHoverAge }) => {
    const isCollapsed = useSimulationStore(
      (state) => Boolean(state.collapsedSections[account.sectionKey])
    );
    const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);
    const [filterMode, setFilterMode] = useState<RowFilterMode>('all');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [hasSearchText, setHasSearchText] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      return () => {
        if (searchDebounceRef.current) {
          clearTimeout(searchDebounceRef.current);
        }
      };
    }, []);

    useEffect(() => {
      if (!isFullscreen) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsFullscreen(false);
      };
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [isFullscreen]);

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

    const handleRowMouseEnter = useCallback(
      (age: number) => {
        onHoverAge(age);
      },
      [onHoverAge]
    );

    const handleRowMouseLeave = useCallback(() => {
      onHoverAge(null);
    }, [onHoverAge]);

    const handleToggleFullscreen = useCallback(() => {
      setIsFullscreen((prev) => !prev);
    }, []);

    const handleToggleCollapse = useCallback(() => {
      toggleSectionCollapse(account.sectionKey);
    }, [toggleSectionCollapse, account.sectionKey]);

    const styles = ACCENT_STYLES[account.accent];

    // Single-pass filter counts
    const { workingCount, retirementCount, activityCount } = useMemo(() => {
      let working = 0;
      let retirement = 0;
      let activity = 0;
      for (const e of account.entries) {
        if (e.isRetired) {
          retirement += 1;
        } else {
          working += 1;
        }
        if (
          e.roll.withdrawals >= 0.01 ||
          e.roll.transfersIn >= 0.01 ||
          e.eventTags.length > 0 ||
          e.isRetirementRow
        ) {
          activity += 1;
        }
      }
      return { workingCount: working, retirementCount: retirement, activityCount: activity };
    }, [account.entries]);

    const filterTabs = useMemo<Array<{ id: RowFilterMode; label: string }>>(
      () => [
        { id: 'all', label: `All Years (${account.entries.length})` },
        { id: 'working', label: `Working (${workingCount})` },
        { id: 'retirement', label: `Retirement (${retirementCount})` },
        { id: 'activity', label: `Draws & Events (${activityCount})` }
      ],
      [account.entries.length, workingCount, retirementCount, activityCount]
    );

    // Pre-normalized search query computed strictly outside .filter()
    const normalizedSearchQuery = useMemo(
      () => debouncedSearchTerm.trim().toLowerCase(),
      [debouncedSearchTerm]
    );

    const filteredEntries = useMemo(() => {
      if (filterMode === 'all' && !normalizedSearchQuery) {
        return account.entries;
      }
      return account.entries.filter((entry) => {
        if (filterMode === 'working' && entry.isRetired) return false;
        if (filterMode === 'retirement' && !entry.isRetired) return false;
        if (
          filterMode === 'activity' &&
          entry.roll.withdrawals < 0.01 &&
          entry.roll.transfersIn < 0.01 &&
          entry.eventTags.length === 0 &&
          !entry.isRetirementRow
        ) {
          return false;
        }
        if (!normalizedSearchQuery) return true;
        return (
          entry.ageStr.includes(normalizedSearchQuery) ||
          entry.yearStr.includes(normalizedSearchQuery) ||
          entry.calendarYearStr.includes(normalizedSearchQuery) ||
          entry.phaseLower.includes(normalizedSearchQuery) ||
          (entry.isRrifActive && 'rrif'.includes(normalizedSearchQuery)) ||
          entry.eventTags.some((t) => t.includes(normalizedSearchQuery))
        );
      });
    }, [account.entries, filterMode, normalizedSearchQuery]);

    // Live $0.00 variance reconciliation check & cumulative footer totals
    const auditAndTotals = useMemo(() => {
      const isAuditClean = account.maxRowVariance < 0.005 && account.cumulativeVariance < 0.005;
      const maxVariance = Math.max(account.maxRowVariance, account.cumulativeVariance);
      return {
        isAuditClean,
        maxVarianceFormatted: formatCurrency(maxVariance, true, false),
        initialStartingFormatted: formatCurrency(account.initialStarting, showCents, false),
        totalContributionsFormatted: formatCurrency(account.totalContributions, showCents, false),
        totalTransfersInFormatted: formatCurrency(account.totalTransfersIn, showCents, false),
        totalWithdrawalsFormatted: formatCurrency(account.totalWithdrawals, showCents, false),
        totalInterestEarnedFormatted: `${account.totalInterestEarned > 0 ? '+' : ''}${formatCurrency(
          account.totalInterestEarned,
          showCents,
          false
        )}`,
        finalClosingFormatted: formatCurrency(account.finalClosing, showCents, false),
        tieOutFormatted: isAuditClean
          ? '$0.00'
          : formatCurrency(account.cumulativeVariance, true, false)
      };
    }, [
      account.initialStarting,
      account.totalContributions,
      account.totalTransfersIn,
      account.totalWithdrawals,
      account.totalInterestEarned,
      account.finalClosing,
      account.maxRowVariance,
      account.cumulativeVariance,
      showCents
    ]);

    const accountIcon = useMemo(() => {
      if (account.id === 'consolidated') return <Layers className={`w-4 h-4 ${styles.iconText}`} />;
      if (account.id === 'rrsp') return <Landmark className={`w-4 h-4 ${styles.iconText}`} />;
      if (account.id === 'tfsa') return <Sparkles className={`w-4 h-4 ${styles.iconText}`} />;
      if (account.id === 'fhsa') return <Home className={`w-4 h-4 ${styles.iconText}`} />;
      return <TrendingUp className={`w-4 h-4 ${styles.iconText}`} />;
    }, [account.id, styles.iconText]);

    const effectiveCollapsed = !isFullscreen && isCollapsed;

    return (
      <section
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 h-dvh w-screen bg-white dark:bg-slate-950 flex flex-col overflow-hidden'
            : `bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border shadow-xs overflow-hidden transition-colors ${
                account.isSubAccount
                  ? 'border-amber-200/70 dark:border-amber-900/50'
                  : 'border-slate-200 dark:border-slate-800'
              }`
        }
      >
        {/* Card Header */}
        <div
          className={`px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${
            isFullscreen ? 'bg-slate-50/90 dark:bg-slate-900/95' : ''
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${styles.iconBg}`}>
              {accountIcon}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  {account.name}
                </h3>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${styles.badge}`}
                >
                  {account.taxBadge}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
                  {account.returnBadge}
                </span>
                {auditAndTotals.isAuditClean ? (
                  <span
                    title="Every year satisfies Starting + Contributions + Transfers − Withdrawals + Interest = Closing to the penny ($0.00 variance)."
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    $0.00 Variance
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200/70 dark:border-rose-800/60">
                    <AlertTriangle className="w-3 h-3" />
                    Var {auditAndTotals.maxVarianceFormatted}
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70"
                  title="Date this account ledger was generated"
                >
                  <Calendar className="w-3 h-3 text-slate-400" />
                  Generated {generatedDateLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {account.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end lg:self-center shrink-0">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Ledger Fullscreen'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>
            {!isFullscreen && (
              <SectionCollapseButton
                isCollapsed={isCollapsed}
                onToggle={handleToggleCollapse}
                sectionLabel={account.name}
              />
            )}
          </div>
        </div>

        {/* Summary KPI Strip (always visible even when collapsed for quick scanning, compact) */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800/80 grid grid-cols-2 sm:grid-cols-5 gap-3 shrink-0">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Starting (Age {account.entries[0]?.age ?? '-'})
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums mt-0.5">
              {auditAndTotals.initialStartingFormatted}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Contributions
            </div>
            <div className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {auditAndTotals.totalContributionsFormatted}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Withdrawals
            </div>
            <div className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
              {auditAndTotals.totalWithdrawalsFormatted}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Interest Earned
            </div>
            <div
              className={`text-xs sm:text-sm font-bold tabular-nums mt-0.5 ${
                account.totalInterestEarned >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {auditAndTotals.totalInterestEarnedFormatted}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Closing (Age {account.entries[account.entries.length - 1]?.age ?? '-'})
            </div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {auditAndTotals.finalClosingFormatted}
            </div>
          </div>
        </div>

        {/* Collapsible Body */}
        {!effectiveCollapsed && (
          <div className={isFullscreen ? 'flex-1 min-h-0 flex flex-col' : 'flex flex-col'}>
            {/* Filter & Search Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5 shrink-0 bg-white dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-1.5">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      filterMode === tab.id
                        ? styles.activePill
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  defaultValue=""
                  onChange={handleSearchChange}
                  placeholder="Filter age, year, buffer, rrif..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {hasSearchText && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Table Container */}
            <div
              className={`overflow-auto ${
                isFullscreen ? 'flex-1 min-h-0' : 'max-h-[480px]'
              }`}
            >
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-slate-900 dark:bg-slate-950 text-slate-200 text-[10px] font-bold uppercase tracking-wider border-b border-slate-800">
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Age</th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Year</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-800">
                      Phase
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Starting Balance</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-emerald-300">
                      Contributions
                    </th>
                    {account.hasAnyTransfers && (
                      <th className="py-2.5 px-3 text-right whitespace-nowrap text-sky-300">
                        Transfers / Events
                      </th>
                    )}
                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-amber-300">
                      Withdrawals
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-teal-300">
                      Interest Earned
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-white border-l border-slate-800">
                      Closing Balance
                    </th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Tie-Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={account.hasAnyTransfers ? 10 : 9}
                        className="py-10 text-center text-xs text-slate-400 dark:text-slate-500"
                      >
                        No simulation years match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry, idx) => (
                      <RetirementAccountLedgerRow
                        key={entry.age}
                        entry={entry}
                        rowIndex={idx}
                        accountId={account.id}
                        hasAnyTransfers={account.hasAnyTransfers}
                        plannedContributionRef={account.plannedContributionRef}
                        showCents={showCents}
                        isHovered={highlightedAge === entry.age}
                        onMouseEnterAge={handleRowMouseEnter}
                        onMouseLeaveAge={handleRowMouseLeave}
                      />
                    ))
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 z-20 bg-slate-100 dark:bg-slate-950 border-t-2 border-slate-300 dark:border-slate-700 shadow-[0_-4px_10px_-2px_rgba(0,0,0,0.08)]">
                  <tr className="font-bold text-slate-900 dark:text-white">
                    <td colSpan={3} className="py-2.5 px-3 text-left text-[11px] uppercase tracking-wider border-r border-slate-200 dark:border-slate-800">
                      Cumulative Totals
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {auditAndTotals.initialStartingFormatted}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      +{auditAndTotals.totalContributionsFormatted}
                    </td>
                    {account.hasAnyTransfers && (
                      <td className="py-2.5 px-3 text-right text-sky-700 dark:text-sky-400 tabular-nums whitespace-nowrap">
                        +{auditAndTotals.totalTransfersInFormatted}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                      -{auditAndTotals.totalWithdrawalsFormatted}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                        account.totalInterestEarned >= 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {auditAndTotals.totalInterestEarnedFormatted}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap border-l border-slate-200 dark:border-slate-800">
                      {auditAndTotals.finalClosingFormatted}
                    </td>
                    <td className="py-2.5 px-2.5 text-center text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {auditAndTotals.tieOutFormatted}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </section>
    );
  }
);

SingleAccountLedgerCard.displayName = 'SingleAccountLedgerCard';

export interface RetirementAccountsLedgerProps {
  yearlyResults?: YearSimulationResult[];
  inputs?: RetirementInputs;
}

export const RetirementAccountsLedger: React.FC<RetirementAccountsLedgerProps> = React.memo(({
  yearlyResults: propResults,
  inputs: propInputs
}) => {
  const storeResults = useSimulationStore((state) => state.yearlyResults);
  const storeInputs = useSimulationStore((state) => state.inputs);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const setActiveInputTab = useSimulationStore((state) => state.setActiveInputTab);
  const isReconciliationCollapsed = useSimulationStore((state) =>
    Boolean(state.collapsedSections.accountsReconciliation)
  );
  const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);

  const yearlyResults = propResults ?? storeResults;
  const inputs = propInputs ?? storeInputs;
  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const primaryLabel = inputs.userName?.trim() || 'Primary';
  const spouseLabel = inputs.spouse?.name?.trim() || 'Spouse';

  const [ownerScope, setOwnerScope] = useState<OwnerScope>('combined');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [showCents, setShowCents] = useState<boolean>(true);
  const [highlightedAge, setHighlightedAge] = useState<number | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState<boolean>(false);

  const generatedDateLabel = useMemo(() => formatLedgerGeneratedDate(), []);

  const handleHoverAge = useCallback((age: number | null) => {
    setHighlightedAge((prev) => (prev === age ? prev : age));
  }, []);

  const handleToggleReconciliationCollapse = useCallback(() => {
    toggleSectionCollapse('accountsReconciliation');
  }, [toggleSectionCollapse]);

  const handleConfigureAccounts = useCallback(() => {
    setActiveView('inputs');
    setActiveInputTab('accounts');
  }, [setActiveView, setActiveInputTab]);

  const handleShowCentsTrue = useCallback(() => setShowCents(true), []);
  const handleShowCentsFalse = useCallback(() => setShowCents(false), []);

  // Reset spouse scope if user switches from married to single
  useEffect(() => {
    if (!isCouple && ownerScope !== 'combined') {
      setOwnerScope('combined');
    }
  }, [isCouple, ownerScope]);

  const effectiveScope: OwnerScope = isCouple ? ownerScope : 'combined';

  // Helper to select roll-forward bucket by owner scope
  const pickBucket = useCallback(
    (
      yr: YearSimulationResult,
      key: 'rrsp' | 'tfsa' | 'fhsa' | 'nonReg'
    ): AccountAnnualRollforward => {
      const ledgers = yr.accountLedgers;
      if (!ledgers) return ZERO_ROLL;
      if (effectiveScope === 'primary') {
        return ledgers.primary?.[key] ?? ledgers[key] ?? ZERO_ROLL;
      }
      if (effectiveScope === 'spouse') {
        return ledgers.spouse?.[key] ?? ZERO_ROLL;
      }
      return ledgers[key] ?? ZERO_ROLL;
    },
    [effectiveScope]
  );

  // Build all tracked accounts + consolidated portfolio
  const { trackedAccounts, customSubAccounts, consolidatedAccount } = useMemo(() => {
    const ar = inputs.accountReturns;
    const rrspRet = `${ar?.rrspReturn ?? 6.5}%${
      ar?.rrspPostReturn !== undefined && ar.rrspPostReturn !== ar.rrspReturn
        ? ` → ${ar.rrspPostReturn}% ret.`
        : ' / yr'
    }`;
    const tfsaRet = `${ar?.tfsaReturn ?? 7.0}%${
      ar?.tfsaPostReturn !== undefined && ar.tfsaPostReturn !== ar.tfsaReturn
        ? ` → ${ar.tfsaPostReturn}% ret.`
        : ' / yr'
    }`;
    const fhsaRet = `${ar?.fhsaReturn ?? 6.0}% / yr`;
    const nonRegRet = `${ar?.nonRegReturn ?? 5.5}%${
      inputs.nonRegYieldTaxRate > 0 ? ` (−${inputs.nonRegYieldTaxRate}% drag)` : ' / yr'
    }`;

    const ownerSuffix =
      effectiveScope === 'primary'
        ? ` (${primaryLabel})`
        : effectiveScope === 'spouse'
        ? ` (${spouseLabel})`
        : isCouple
        ? ' (Household Combined)'
        : '';

    const hasCustomNonReg =
      effectiveScope !== 'spouse' &&
      Boolean(
        yearlyResults[0]?.accountLedgers?.customNonReg &&
          yearlyResults[0].accountLedgers.customNonReg.length > 0
      );

    const plannedRrsp =
      effectiveScope === 'spouse'
        ? inputs.spouse?.rrspAnnualContribution || 0
        : effectiveScope === 'primary'
        ? inputs.rrspAnnualContribution || 0
        : (inputs.rrspAnnualContribution || 0) + (isCouple ? inputs.spouse?.rrspAnnualContribution || 0 : 0);

    const plannedTfsa =
      effectiveScope === 'spouse'
        ? inputs.spouse?.tfsaAnnualContribution || 0
        : effectiveScope === 'primary'
        ? inputs.tfsaAnnualContribution || 0
        : (inputs.tfsaAnnualContribution || 0) + (isCouple ? inputs.spouse?.tfsaAnnualContribution || 0 : 0);

    const plannedFhsa =
      effectiveScope === 'spouse'
        ? inputs.spouse?.fhsaAnnualContribution || 0
        : effectiveScope === 'primary'
        ? inputs.fhsaAnnualContribution || 0
        : (inputs.fhsaAnnualContribution || 0) + (isCouple ? inputs.spouse?.fhsaAnnualContribution || 0 : 0);

    const plannedNonReg =
      effectiveScope === 'spouse'
        ? inputs.spouse?.nonRegAnnualContribution || 0
        : effectiveScope === 'primary'
        ? inputs.nonRegAnnualContribution || 0
        : (inputs.nonRegAnnualContribution || 0) + (isCouple ? inputs.spouse?.nonRegAnnualContribution || 0 : 0);

    const coreDefs: AccountLedgerDefinition[] = [
      buildDefinitionFromRows(
        {
          id: 'rrsp',
          sectionKey: 'accountLedger_rrsp',
          name: `RRSP / RRIF${ownerSuffix}`,
          shortName: 'RRSP / RRIF',
          taxBadge: 'Tax-Deferred',
          subtitle:
            'Pre-tax registered retirement savings with employer match, FHSA rollovers, and mandatory RRIF conversion at Age 71/72',
          returnBadge: rrspRet,
          accent: 'indigo',
          plannedContributionRef: plannedRrsp,
          isRrsp: true
        },
        yearlyResults,
        inputs.retirementAge,
        (yr) => pickBucket(yr, 'rrsp')
      ),
      buildDefinitionFromRows(
        {
          id: 'tfsa',
          sectionKey: 'accountLedger_tfsa',
          name: `TFSA${ownerSuffix}`,
          shortName: 'TFSA',
          taxBadge: 'Tax-Free',
          subtitle:
            'Tax-Free Savings Account compounding with tax-free withdrawals and zero OAS clawback impact',
          returnBadge: tfsaRet,
          accent: 'emerald',
          plannedContributionRef: plannedTfsa
        },
        yearlyResults,
        inputs.retirementAge,
        (yr) => pickBucket(yr, 'tfsa')
      ),
      buildDefinitionFromRows(
        {
          id: 'fhsa',
          sectionKey: 'accountLedger_fhsa',
          name: `FHSA${ownerSuffix}`,
          shortName: 'FHSA',
          taxBadge: 'Tax-Free First Home',
          subtitle:
            'First Home Savings Account with tax-deductible contributions, qualifying home purchase draws, or tax-free rollover to RRSP',
          returnBadge: fhsaRet,
          accent: 'sky',
          plannedContributionRef: plannedFhsa
        },
        yearlyResults,
        inputs.retirementAge,
        (yr) => pickBucket(yr, 'fhsa')
      ),
      buildDefinitionFromRows(
        {
          id: 'nonReg',
          sectionKey: 'accountLedger_nonReg',
          name: hasCustomNonReg
            ? `Non-Registered Portfolio — Combined${ownerSuffix}`
            : `Non-Registered Account${ownerSuffix}`,
          shortName: hasCustomNonReg ? 'Non-Reg (Total)' : 'Non-Registered',
          taxBadge: 'Taxable',
          subtitle: hasCustomNonReg
            ? 'Combined total across all tracked Non-Registered sub-accounts (individual sub-account ledgers shown below)'
            : 'Taxable brokerage / savings account subject to annual yield drag and capital gains inclusion on withdrawals',
          returnBadge: nonRegRet,
          accent: 'amber',
          plannedContributionRef: plannedNonReg
        },
        yearlyResults,
        inputs.retirementAge,
        (yr) => pickBucket(yr, 'nonReg')
      )
    ];

    const isTracked = (def: AccountLedgerDefinition) =>
      def.initialStarting >= 0.01 ||
      def.totalContributions >= 0.01 ||
      def.totalTransfersIn >= 0.01 ||
      def.totalWithdrawals >= 0.01 ||
      def.finalClosing >= 0.01 ||
      def.plannedContributionRef > 0;

    const activeCore = coreDefs.filter(isTracked);

    // Individual custom Non-Registered sub-accounts
    const subAccounts: AccountLedgerDefinition[] = [];
    if (hasCustomNonReg) {
      const sampleCustom = yearlyResults[0]?.accountLedgers?.customNonReg || [];
      sampleCustom.forEach((meta, idx) => {
        const catLabel = CATEGORY_LABELS[meta.category] || 'Non-Registered';
        const gicInfo =
          meta.category === 'gic' && meta.gicCloseYear ? ` • Matures ${meta.gicCloseYear}` : '';
        const inputAcc = inputs.nonRegCustomAccounts?.find((a) => a.id === meta.id);

        const def = buildDefinitionFromRows(
          {
            id: `custom_${meta.id}`,
            sectionKey: `accountLedger_custom_${meta.id}`,
            name: meta.name || `Non-Reg Sub-Account #${idx + 1}`,
            shortName: meta.name || `Sub-Account ${idx + 1}`,
            taxBadge: catLabel,
            subtitle: `Individual tracked Non-Registered sub-account${gicInfo} • Ties into Primary Non-Registered balance`,
            returnBadge: `${meta.expectedReturn}%${
              inputs.nonRegYieldTaxRate > 0 ? ` (−${inputs.nonRegYieldTaxRate}% drag)` : ' / yr'
            }`,
            accent: 'violet',
            isSubAccount: true,
            parentGroup: 'nonReg',
            plannedContributionRef: inputAcc?.annualContribution || 0
          },
          yearlyResults,
          inputs.retirementAge,
          (yr) => yr.accountLedgers?.customNonReg?.[idx] ?? ZERO_ROLL
        );
        subAccounts.push(def);
      });
    }

    // Consolidated Portfolio Roll-Forward (sum of RRSP + TFSA + FHSA + Non-Reg)
    const consolidated = buildDefinitionFromRows(
      {
        id: 'consolidated',
        sectionKey: 'accountLedger_consolidated',
        name: `Consolidated Liquid Portfolio${ownerSuffix}`,
        shortName: 'Consolidated Total',
        taxBadge: 'All Accounts Sum',
        subtitle:
          'Combined annual roll-forward across RRSP/RRIF, TFSA, FHSA, and Non-Registered accounts — ties directly to Simulation & Cash Flow Ledgers',
        returnBadge: `${activeCore.length} Active Accounts`,
        accent: 'slate',
        plannedContributionRef: plannedRrsp + plannedTfsa + plannedFhsa + plannedNonReg
      },
      yearlyResults,
      inputs.retirementAge,
      (yr) => {
        const r = pickBucket(yr, 'rrsp');
        const t = pickBucket(yr, 'tfsa');
        const f = pickBucket(yr, 'fhsa');
        const n = pickBucket(yr, 'nonReg');
        return {
          startingBalance: r.startingBalance + t.startingBalance + f.startingBalance + n.startingBalance,
          contributions: r.contributions + t.contributions + f.contributions + n.contributions,
          transfersIn: r.transfersIn + t.transfersIn + f.transfersIn + n.transfersIn,
          withdrawals: r.withdrawals + t.withdrawals + f.withdrawals + n.withdrawals,
          interestEarned: r.interestEarned + t.interestEarned + f.interestEarned + n.interestEarned,
          closingBalance: r.closingBalance + t.closingBalance + f.closingBalance + n.closingBalance,
          employerMatch: (r.employerMatch || 0) || undefined,
          bufferDraw:
            ((r.bufferDraw || 0) + (t.bufferDraw || 0) + (n.bufferDraw || 0)) || undefined,
          housingDraw:
            ((r.housingDraw || 0) + (t.housingDraw || 0) + (f.housingDraw || 0) + (n.housingDraw || 0)) ||
            undefined,
          meltdownDraw: (r.meltdownDraw || 0) || undefined,
          meltdownReinvestIn: ((t.meltdownReinvestIn || 0) + (n.meltdownReinvestIn || 0)) || undefined,
          fhsaRolloverIn: (r.fhsaRolloverIn || 0) || undefined,
          fhsaRolloverOut: (f.fhsaRolloverOut || 0) || undefined,
          homeSaleIn: (n.homeSaleIn || 0) || undefined,
          retirementSurplusIn:
            ((t.retirementSurplusIn || 0) + (n.retirementSurplusIn || 0)) || undefined
        };
      }
    );

    return {
      trackedAccounts: activeCore,
      customSubAccounts: subAccounts,
      consolidatedAccount: consolidated
    };
  }, [yearlyResults, inputs, effectiveScope, isCouple, primaryLabel, spouseLabel, pickBucket]);

  // Reset selectedAccountId if the selected account is no longer present
  useEffect(() => {
    if (selectedAccountId === 'all' || selectedAccountId === 'consolidated') return;
    const allIds = [...trackedAccounts, ...customSubAccounts].map((a) => a.id);
    if (!allIds.includes(selectedAccountId)) {
      setSelectedAccountId('all');
    }
  }, [selectedAccountId, trackedAccounts, customSubAccounts]);

  // Cross-Ledger Reconciliation against MilestoneTable (Simulation Ledger) & CashFlowLedgerTable
  const reconciliation = useMemo(() => {
    const lastYr = yearlyResults[yearlyResults.length - 1];

    // Always compute combined household tie-out against the household Simulation & CashFlow ledgers
    const combinedTotals = yearlyResults.reduce(
      (acc, yr) => {
        const l = yr.accountLedgers;
        if (l) {
          const yrContrib =
            l.rrsp.contributions + l.tfsa.contributions + l.fhsa.contributions + l.nonReg.contributions;
          const yrMatch = l.rrsp.employerMatch || 0;
          const yrInterest =
            l.rrsp.interestEarned + l.tfsa.interestEarned + l.fhsa.interestEarned + l.nonReg.interestEarned;
          const yrAllWdr =
            l.rrsp.withdrawals + l.tfsa.withdrawals + l.fhsa.withdrawals + l.nonReg.withdrawals;
          const yrHousingWdr =
            (l.rrsp.housingDraw || 0) +
            (l.tfsa.housingDraw || 0) +
            (l.fhsa.housingDraw || 0) +
            (l.nonReg.housingDraw || 0);
          const yrFhsaRollOut = l.fhsa.fhsaRolloverOut || 0;
          acc.accountContributions += yrContrib;
          acc.accountEmployerMatch += yrMatch;
          acc.accountInterest += yrInterest;
          acc.accountAllWithdrawals += yrAllWdr;
          acc.accountCapitalEvents += yrHousingWdr + yrFhsaRollOut;
          acc.accountCashflowDraws += yrAllWdr - yrHousingWdr - yrFhsaRollOut;
        }
        // CashFlowLedger & MilestoneTable reported values
        acc.simContribRounded +=
          (yr.rrspContribution || 0) +
          (yr.tfsaContribution || 0) +
          (yr.fhsaContribution || 0) +
          (yr.nonRegContribution || 0);
        acc.cashflowOutOfPocket += yr.outOfPocketContributions || 0;
        acc.cashflowMatch += yr.employerMatchContribution || 0;
        acc.cashflowPortfolioDraws += yr.totalWithdrawals || 0;
        acc.simInterestRounded += yr.totalInvestmentGrowth || 0;
        return acc;
      },
      {
        accountContributions: 0,
        accountEmployerMatch: 0,
        accountInterest: 0,
        accountAllWithdrawals: 0,
        accountCapitalEvents: 0,
        accountCashflowDraws: 0,
        simContribRounded: 0,
        cashflowOutOfPocket: 0,
        cashflowMatch: 0,
        cashflowPortfolioDraws: 0,
        simInterestRounded: 0
      }
    );

    const lastLedgers = lastYr?.accountLedgers;
    const accountsFinalLiquid = lastLedgers
      ? lastLedgers.rrsp.closingBalance +
        lastLedgers.tfsa.closingBalance +
        lastLedgers.fhsa.closingBalance +
        lastLedgers.nonReg.closingBalance
      : 0;
    const simFinalLiquid = lastYr
      ? (lastYr.rrspBalance || 0) +
        (lastYr.rrifBalance || 0) +
        (lastYr.tfsaBalance || 0) +
        (lastYr.fhsaBalance || 0) +
        (lastYr.nonRegBalance || 0)
      : 0;

    // Max rounding diff per year across 4 accounts is at most ~$2/yr in rounded integer tables, while exact unrounded variance is $0.00
    const maxRollVarianceAll = [
      ...trackedAccounts,
      ...customSubAccounts,
      consolidatedAccount
    ].reduce((mx, a) => Math.max(mx, a.maxRowVariance, a.cumulativeVariance), 0);

    // Custom sub-accounts vs Primary Non-Reg closing tie-out
    const customSubVariance =
      customSubAccounts.length > 0 && lastLedgers?.primary
        ? Math.abs(
            customSubAccounts.reduce((s, c) => s + c.finalClosing, 0) -
              lastLedgers.primary.nonReg.closingBalance
          )
        : 0;

    return {
      accountsFinalLiquid,
      simFinalLiquid,
      finalLiquidDiff: Math.abs(Math.round(accountsFinalLiquid) - simFinalLiquid),
      accountContributions: combinedTotals.accountContributions,
      accountEmployerMatch: combinedTotals.accountEmployerMatch,
      cashflowSavingsTotal: combinedTotals.cashflowOutOfPocket + combinedTotals.cashflowMatch,
      simContribRounded: combinedTotals.simContribRounded,
      accountCashflowDraws: combinedTotals.accountCashflowDraws,
      accountCapitalEvents: combinedTotals.accountCapitalEvents,
      cashflowPortfolioDraws: combinedTotals.cashflowPortfolioDraws,
      accountInterest: combinedTotals.accountInterest,
      simInterestRounded: combinedTotals.simInterestRounded,
      maxRollVarianceAll,
      customSubVariance,
      isFullyReconciled: maxRollVarianceAll < 0.005 && customSubVariance < 0.005
    };
  }, [yearlyResults, trackedAccounts, customSubAccounts, consolidatedAccount]);

  const handleExportExcel = useCallback(async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const toDescriptor = (def: AccountLedgerDefinition): AccountExportDescriptor => ({
        id: def.id,
        name: def.name,
        subtitle: def.subtitle,
        rows: def.entries.map((e) => ({
          age: e.age,
          year: e.year,
          calendarYear: e.calendarYear,
          phase: e.isRrifActive ? 'RRIF' : e.isRetired ? 'Retirement' : 'Working',
          roll: e.roll,
          eventTag: e.eventTags.join(', ')
        }))
      });

      await runWithExcelExportOverlay(
        {
          title: 'Exporting Retirement Accounts Workbook',
          processingSubtitle:
            'Building penny-exact per-account roll-forward schedules with native Excel formulas...',
          successMessage:
            'Your Retirement Accounts Excel workbook has been generated with native roll-forward formulas.'
        },
        async () => {
          const { exportRetirementAccountsToExcel } = await dynamicImportWithRetry(
            () => import('../utils/accountsExcelExport')
          );
          await exportRetirementAccountsToExcel({
            accounts: [...trackedAccounts, ...customSubAccounts].map(toDescriptor),
            consolidated: toDescriptor(consolidatedAccount),
            inputs,
            yearlyResults
          });
        }
      );
    } finally {
      setIsExportingExcel(false);
    }
  }, [
    isExportingExcel,
    trackedAccounts,
    customSubAccounts,
    consolidatedAccount,
    inputs,
    yearlyResults
  ]);

  const visibleAccounts = useMemo(() => {
    if (selectedAccountId === 'consolidated') {
      return [consolidatedAccount];
    }
    if (selectedAccountId === 'all') {
      return [...trackedAccounts, ...customSubAccounts];
    }
    const found = [...trackedAccounts, ...customSubAccounts].find(
      (a) => a.id === selectedAccountId
    );
    return found ? [found] : trackedAccounts;
  }, [selectedAccountId, trackedAccounts, customSubAccounts, consolidatedAccount]);

  if (trackedAccounts.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 mx-auto flex items-center justify-center text-slate-500">
          <Wallet className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No Retirement Accounts Tracked Yet
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add starting balances or annual contributions to your RRSP, TFSA, FHSA, or
            Non-Registered accounts to view penny-exact annual roll-forward ledgers.
          </p>
        </div>
        <button
          type="button"
          onClick={handleConfigureAccounts}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Configure Accounts in Inputs
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Cross-Ledger Tie-Out & Controls Hub */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Retirement Accounts Roll-Forward Ledgers
                </h2>
                {reconciliation.isFullyReconciled ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Reconciled • $0.00 Variance
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Audit Check Warning
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                  title="Date these account ledgers were generated"
                >
                  <Calendar className="w-3 h-3 text-slate-400" />
                  Generated {generatedDateLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Annual opening balance, contributions, withdrawals, interest earned, and closing
                balance for every tracked account — tied to the penny against Cash Flow &amp;
                Simulation ledgers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
            {/* Precision Toggle */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/70 dark:border-slate-700/70">
              <button
                type="button"
                onClick={handleShowCentsTrue}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  showCents
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                $0.00 Cents
              </button>
              <button
                type="button"
                onClick={handleShowCentsFalse}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  !showCents
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                $0 Whole
              </button>
            </div>

            {/* Excel Export */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
            >
              {isExportingExcel ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>Export Accounts (Excel)</span>
            </button>

            <SectionCollapseButton
              isCollapsed={isReconciliationCollapsed}
              onToggle={handleToggleReconciliationCollapse}
              sectionLabel="Retirement Accounts Reconciliation"
            />
          </div>
        </div>

        {/* Cross-Ledger Tie-Out Audit Grid */}
        {!isReconciliationCollapsed && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Tile 1: Terminal Liquid Portfolio */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Ending Liquid Portfolio
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    Tied
                  </span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                  {formatCurrency(reconciliation.accountsFinalLiquid, showCents, false)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                  <span>Simulation Ledger:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(reconciliation.simFinalLiquid, false, false)}
                  </span>
                </div>
              </div>

              {/* Tile 2: Cumulative Contributions */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Lifetime Contributions
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    Tied
                  </span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                  {formatCurrency(reconciliation.accountContributions, showCents, false)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                  <span>
                    Cash Flow{reconciliation.accountEmployerMatch > 0 ? ' + Match' : ''}:
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(reconciliation.cashflowSavingsTotal, false, false)}
                  </span>
                </div>
              </div>

              {/* Tile 3: Cumulative Portfolio Withdrawals */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Cashflow Portfolio Draws
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    Tied
                  </span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-amber-700 dark:text-amber-400 tabular-nums mt-1">
                  {formatCurrency(reconciliation.accountCashflowDraws, showCents, false)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                  <span>Cash Flow Ledger Draw:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(reconciliation.cashflowPortfolioDraws, false, false)}
                  </span>
                </div>
                {reconciliation.accountCapitalEvents >= 0.01 && (
                  <div className="text-[10px] text-sky-700 dark:text-sky-400 mt-0.5">
                    + {formatCurrency(reconciliation.accountCapitalEvents, showCents, false)} capital
                    events (home purchase / FHSA rollover)
                  </div>
                )}
              </div>

              {/* Tile 4: Cumulative Interest Earned */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Lifetime Interest Earned
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    Tied
                  </span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-teal-700 dark:text-teal-400 tabular-nums mt-1">
                  {formatCurrency(reconciliation.accountInterest, showCents, false)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                  <span>Simulation Inv. Growth:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(reconciliation.simInterestRounded, false, false)}
                  </span>
                </div>
              </div>
            </div>

            {/* Owner Scope (Couples) + Account Focus Selector Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
              {/* Account Picker */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedAccountId('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    selectedAccountId === 'all'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  All Tracked Accounts ({trackedAccounts.length + customSubAccounts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAccountId('consolidated')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    selectedAccountId === 'consolidated'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Consolidated Total
                </button>
                {trackedAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      selectedAccountId === acc.id
                        ? ACCENT_STYLES[acc.accent].activePill
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {acc.shortName}
                  </button>
                ))}
                {customSubAccounts.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedAccountId(sub.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      selectedAccountId === sub.id
                        ? ACCENT_STYLES[sub.accent].activePill
                        : 'bg-violet-50/70 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border border-violet-200/60 dark:border-violet-800/50 hover:bg-violet-100 dark:hover:bg-violet-900/50'
                    }`}
                  >
                    <ArrowUpRight className="w-3 h-3" />
                    {sub.shortName}
                  </button>
                ))}
              </div>

              {/* Owner Toggle (Couples Only) */}
              {isCouple && (
                <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/70 dark:border-slate-700/70 self-start md:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setOwnerScope('combined')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      ownerScope === 'combined'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    Household
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerScope('primary')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      ownerScope === 'primary'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    {primaryLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerScope('spouse')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      ownerScope === 'spouse'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    {spouseLabel}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. Per-Account Detailed Annual Ledgers */}
      <div className="flex flex-col gap-6">
        {visibleAccounts.map((account) => (
          <SingleAccountLedgerCard
            key={`${effectiveScope}_${account.id}`}
            account={account}
            showCents={showCents}
            highlightedAge={highlightedAge}
            generatedDateLabel={generatedDateLabel}
            onHoverAge={handleHoverAge}
          />
        ))}
      </div>
    </div>
  );
});

RetirementAccountsLedger.displayName = 'RetirementAccountsLedger';
