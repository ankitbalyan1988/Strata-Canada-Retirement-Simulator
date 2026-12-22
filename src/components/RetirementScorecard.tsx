import React, { useState } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  DollarSign, 
  TrendingUp, 
  Receipt, 
  Zap, 
  Anchor,
  Wallet,
  PiggyBank,
  ChevronDown,
  ChevronUp,
  Coins,
  HelpCircle
} from 'lucide-react';
import { RetirementInputs, SimulationSummary, YearSimulationResult } from '../types/retirement';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import { calculateEmployerRrspMatch } from '../utils/employerMatch';
import { DEFAULT_TAX_YEAR_CONFIG } from '../utils/canadianTax';
import { SectionCollapseButton } from './SectionCollapseButton';
import { AnimatedNumber } from './AnimatedNumber';
import { KpiFormulaTooltip } from './KpiFormulaTooltip';

const formatCur = (val: number) => {
  if (Math.abs(val) >= 1000000) {
    return `$${(val / 1000000).toFixed(2)}M`;
  }
  return `$${Math.round(val).toLocaleString()}`;
};

const formatChip = (val: number) => {
  if (Math.abs(val) >= 1000000) {
    return `$${(val / 1000000).toFixed(1)}M`;
  }
  if (Math.abs(val) >= 1000) {
    const k = val / 1000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `$${Math.round(val)}`;
};

const formatWholeDollar = (val: number) => `$${Math.round(val).toLocaleString()}`;
const formatWholePercent = (val: number) => `${Math.round(val)}%`;
const formatOneDecimalPercent = (val: number) => `${val.toFixed(1)}%`;

export interface RetirementScorecardProps {
  inputs?: RetirementInputs;
  summary?: SimulationSummary;
  optimisticSummary?: SimulationSummary;
  yearlyResults?: YearSimulationResult[];
}

const RetirementScorecardComponent: React.FC<RetirementScorecardProps> = (props) => {
  const storeInputs = useSimulationStore(useShallow((state) => state.inputs));
  const storeOptimisticSummary = useSimulationStore(useShallow((state) => state.optimisticSummary));
  const storeSummary = useSimulationStore(useShallow((state) => state.summary));
  const storeYearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));
  const isCollapsed = useSimulationStore((state) => Boolean(state.collapsedSections.scorecard));
  const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);

  const inputs = props.inputs ?? storeInputs;
  const summary = props.optimisticSummary ?? props.summary ?? storeOptimisticSummary ?? storeSummary;
  const yearlyResults = props.yearlyResults ?? storeYearlyResults;

  const [showAccountDetails, setShowAccountDetails] = useState<boolean>(true);

  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const spouse = inputs.spouse;

  // Primary Account Balances
  const rrspBal = inputs.rrspBalance || 0;
  const tfsaBal = inputs.tfsaBalance || 0;
  const fhsaBal = inputs.fhsaBalance || 0;
  const nonRegBal = inputs.nonRegBalance || 0;

  // Spouse Account Balances
  const spouseRrspBal = isCouple && spouse ? (spouse.rrspBalance || 0) : 0;
  const spouseTfsaBal = isCouple && spouse ? (spouse.tfsaBalance || 0) : 0;
  const spouseFhsaBal = isCouple && spouse ? (spouse.fhsaBalance || 0) : 0;
  const spouseNonRegBal = isCouple && spouse ? (spouse.nonRegBalance || 0) : 0;

  const totalCurrentBalance = rrspBal + tfsaBal + fhsaBal + nonRegBal + spouseRrspBal + spouseTfsaBal + spouseFhsaBal + spouseNonRegBal;

  const isBlankCanvas = (
    (inputs.currentAnnualIncome || 0) === 0 &&
    (inputs.targetRetirementSpendingToday || 0) === 0 &&
    totalCurrentBalance === 0
  );

  // Primary Annual Contributions Target (including Employer Match if applicable)
  const pEmployerMatch = calculateEmployerRrspMatch(inputs.currentAnnualIncome, inputs.rrspAnnualContribution || 0, inputs.employerMatch);
  const rrspTarget = (inputs.rrspAnnualContribution || 0) + pEmployerMatch;
  const tfsaTarget = inputs.tfsaAnnualContribution || 0;
  const fhsaTarget = inputs.fhsaAnnualContribution || 0;
  const nonRegTarget = inputs.nonRegAnnualContribution || 0;

  // Spouse Annual Contributions Target (including Spouse Employer Match)
  const sEmployerMatch = isCouple && spouse?.employerMatch?.enabled
    ? calculateEmployerRrspMatch(spouse.annualIncome, spouse.rrspAnnualContribution || 0, spouse.employerMatch)
    : 0;
  const spouseRrspTarget = (spouse?.rrspAnnualContribution || 0) + sEmployerMatch;
  const spouseTfsaTarget = isCouple && spouse ? (spouse.tfsaAnnualContribution || 0) : 0;
  const spouseFhsaTarget = isCouple && spouse ? (spouse.fhsaAnnualContribution || 0) : 0;
  const spouseNonRegTarget = isCouple && spouse ? (spouse.nonRegAnnualContribution || 0) : 0;

  const totalAnnualContributionsTarget = rrspTarget + tfsaTarget + fhsaTarget + nonRegTarget + spouseRrspTarget + spouseTfsaTarget + spouseFhsaTarget + spouseNonRegTarget;
  const totalMonthlyContributionsTarget = Math.round(totalAnnualContributionsTarget / 12);

  const totalHouseholdIncome = (inputs.currentAnnualIncome || 0) + (isCouple && spouse ? (spouse.annualIncome || 0) : 0);
  const currentSavingsRate = totalHouseholdIncome > 0
    ? (totalAnnualContributionsTarget / totalHouseholdIncome) * 100
    : 0;

  // FHSA Remaining Room
  const fhsaRemainingRoom = inputs.fhsaRemainingContributionRoom !== undefined
    ? Math.min(40000, Math.max(0, inputs.fhsaRemainingContributionRoom))
    : Math.max(0, 40000 - Math.min(40000, fhsaBal));

  const monthlyRetirementSpend = summary.averageAnnualRetirementSpendNominal / 12;

  // Pension coverage in retirement
  const totalLifetimePensions = summary.lifetimeCppReceived + summary.lifetimeOasReceived;
  const pensionCoveragePercent = summary.lifetimeEmploymentIncome > 0 
    ? Math.min(100, Math.round((totalLifetimePensions / (summary.averageAnnualRetirementSpendNominal * summary.totalYearsInRetirement || 1)) * 100))
    : 0;

  // Dynamic tax & economic context for interactive KPI formula tooltips
  const provSchedule = DEFAULT_TAX_YEAR_CONFIG.provincial[inputs.province] || DEFAULT_TAX_YEAR_CONFIG.provincial.ON;
  const provName = provSchedule.name;
  const provMinRate = Math.round((provSchedule.brackets[0]?.rate || 0.0505) * 10000) / 100;
  const provMaxRate = Math.round((provSchedule.brackets[provSchedule.brackets.length - 1]?.rate || 0.1316) * 10000) / 100;
  const rawInflation = inputs.inflationRate ?? 2.1;
  const inflationPct = (rawInflation > 1 ? rawInflation : rawInflation * 100).toFixed(1);
  const drawdownLabel = inputs.drawdownStrategy.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const registeredTotal = rrspBal + tfsaBal + fhsaBal + spouseRrspBal + spouseTfsaBal + spouseFhsaBal;
  const taxableTotal = nonRegBal + spouseNonRegBal;
  const personalAnnualContributions = totalAnnualContributionsTarget - (pEmployerMatch + sEmployerMatch);
  const rrspsTotalBal = rrspBal + spouseRrspBal;
  const tfsasTotalBal = tfsaBal + spouseTfsaBal;
  const fhsasTotalBal = fhsaBal + spouseFhsaBal;
  const nonRegsTotalBal = nonRegBal + spouseNonRegBal;
  const oasThresholdStr = `$${DEFAULT_TAX_YEAR_CONFIG.oas.clawbackThreshold.toLocaleString()}`;
  const rrspCapStr = `$${DEFAULT_TAX_YEAR_CONFIG.registeredCaps.rrspMaxRoomBase.toLocaleString()}`;
  const tfsaCapStr = `$${DEFAULT_TAX_YEAR_CONFIG.registeredCaps.tfsaAnnualLimit.toLocaleString()}`;
  const fhsaCapStr = `$${DEFAULT_TAX_YEAR_CONFIG.registeredCaps.fhsaAnnualLimit.toLocaleString()}`;

  return (
    <section aria-label="Executive Retirement KPI Scorecard" className="flex flex-col gap-3">
      {/* Compact Collapsible Header Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl px-4 sm:px-5 py-3 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="p-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight truncate">
              Executive Financial KPI Scorecard
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Portfolio balance, annual contributions, nest egg at Age {inputs.retirementAge}, and lifetime tax summary
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isCollapsed && (
            <div className="hidden md:flex items-center gap-3 text-xs font-mono text-slate-600 dark:text-slate-300">
              <span>Portfolio <strong className="text-slate-900 dark:text-white"><AnimatedNumber value={totalCurrentBalance} format={formatCur} /></strong></span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span>Retire @ {inputs.retirementAge}: <strong className="text-emerald-600 dark:text-emerald-400"><AnimatedNumber value={summary.netWorthAtRetirement} format={formatCur} /></strong></span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span>Monthly: <strong className="text-slate-900 dark:text-white"><AnimatedNumber value={monthlyRetirementSpend} format={formatCur} />/mo</strong></span>
            </div>
          )}
          <SectionCollapseButton
            isCollapsed={isCollapsed}
            onToggle={() => toggleSectionCollapse('scorecard')}
            sectionLabel="Executive Financial KPI Scorecard"
          />
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* 6 Primary Financial KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3.5">
        
        {/* KPI 1: Current Portfolio Balance */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Current Portfolio
              </span>
              <KpiFormulaTooltip
                badge="Liquid Assets"
                title="Current Invested Portfolio"
                accent="emerald"
                explanation="Sum of all current household liquid investment balances across registered tax-sheltered accounts and taxable non-registered portfolios (excluding primary real estate equity)."
                formula={isCouple
                  ? 'Portfolio = Σ(Primary: RRSP + TFSA + FHSA + Non-Reg) + Σ(Spouse: RRSP + TFSA + FHSA + Non-Reg)'
                  : 'Portfolio = RRSP + TFSA + FHSA + Non-Registered Balance'}
                liveBreakdown={[
                  { label: 'Registered', value: formatCur(registeredTotal) },
                  { label: 'Taxable', value: formatCur(taxableTotal) },
                  { label: 'RRSP / TFSA', value: `${formatChip(rrspsTotalBal)} / ${formatChip(tfsasTotalBal)}` },
                  { label: 'FHSA / Non-Reg', value: `${formatChip(fhsasTotalBal)} / ${formatChip(nonRegsTotalBal)}` }
                ]}
                taxAssumptions={[
                  'RRSP balances hold pre-tax dollars; future withdrawals are 100% taxable as ordinary income.',
                  'TFSA balances grow and withdraw 100% tax-free without impacting OAS recovery thresholds.',
                  'FHSA balances grow tax-free for a qualifying first home or roll over tax-free into RRSP/RRIF.',
                  'Non-Registered balances are tracked against Adjusted Cost Base (ACB); realized capital gains use 50% CRA inclusion.'
                ]}
                citation="CRA Registered & Non-Registered Valuation"
              />
            </div>
            <span className="p-1.5 rounded-xl border bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/60 shrink-0">
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>

          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
              <AnimatedNumber value={totalCurrentBalance} format={formatCur} />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
              <span>Registered: <strong className="font-mono text-slate-800 dark:text-slate-200"><AnimatedNumber value={registeredTotal} format={formatChip} /></strong></span>
              <span>Taxable: <strong className="font-mono text-slate-800 dark:text-slate-200"><AnimatedNumber value={taxableTotal} format={formatChip} /></strong></span>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between gap-1 text-[10.5px] font-mono text-slate-600 dark:text-slate-400 flex-wrap">
            <span className="text-blue-600 dark:text-blue-400" title="RRSP Balance">RRSP {formatChip(rrspsTotalBal)}</span>
            <span className="text-emerald-600 dark:text-emerald-400" title="TFSA Balance">TFSA {formatChip(tfsasTotalBal)}</span>
            <span className="text-amber-600 dark:text-amber-400" title="FHSA Balance">FHSA {formatChip(fhsasTotalBal)}</span>
            <span className="text-purple-600 dark:text-purple-400" title="Non-Registered Balance">Non-Reg {formatChip(nonRegsTotalBal)}</span>
          </div>
        </div>

        {/* KPI 2: Annual Contributions Target */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Annual Contributions Target
              </span>
              <KpiFormulaTooltip
                badge="Savings Velocity"
                title="Annual Contributions & Savings Rate"
                accent="blue"
                explanation="Total yearly capital directed into your investment accounts—combining personal savings across all four Canadian buckets plus any employer RRSP/DPSP match."
                formula="Annual Target = (RRSP + Employer Match) + TFSA + FHSA + Non-Reg  |  Rate = Annual Target ÷ Gross Household Income"
                liveBreakdown={[
                  { label: 'Personal / yr', value: formatCur(personalAnnualContributions) },
                  { label: 'Employer Match', value: formatCur(pEmployerMatch + sEmployerMatch) },
                  { label: 'Gross Income', value: formatCur(totalHouseholdIncome) },
                  { label: 'Gross Rate', value: `${currentSavingsRate.toFixed(1)}%` }
                ]}
                taxAssumptions={[
                  `RRSP limit is 18% of prior-year earned income up to ${rrspCapStr}/yr (employer match consumes the same room).`,
                  `RRSP & FHSA contributions (FHSA max ${fhsaCapStr}/yr, $40,000 lifetime) deduct directly from ${provName} taxable income.`,
                  `TFSA (${tfsaCapStr}/yr statutory cap) and Non-Registered contributions are funded with after-tax dollars.`,
                  'First simulation year contributions are prorated by the remaining calendar-year fraction from the ledger date.'
                ]}
                citation="CRA 2025/2026 Contribution Caps"
              />
            </div>
            <span className="p-1.5 rounded-xl border bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/60 shrink-0">
              <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>

          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
                <AnimatedNumber value={totalAnnualContributionsTarget} format={formatCur} />
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">/yr</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
              <span>Monthly Target: <strong className="font-mono text-slate-800 dark:text-slate-200"><AnimatedNumber value={totalMonthlyContributionsTarget} format={formatCur} />/mo</strong></span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold"><AnimatedNumber value={currentSavingsRate} format={formatOneDecimalPercent} /> Inc</span>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between gap-1 text-[10.5px] font-mono text-slate-600 dark:text-slate-400 flex-wrap">
            <span className="text-blue-600 dark:text-blue-400" title="RRSP Annual Target">RRSP {formatChip(rrspTarget + spouseRrspTarget)}</span>
            <span className="text-emerald-600 dark:text-emerald-400" title="TFSA Annual Target">TFSA {formatChip(tfsaTarget + spouseTfsaTarget)}</span>
            <span className="text-amber-600 dark:text-amber-400" title="FHSA Annual Target">FHSA {formatChip(fhsaTarget + spouseFhsaTarget)}</span>
            <span className="text-purple-600 dark:text-purple-400" title="Non-Registered Annual Target">Non-Reg {formatChip(nonRegTarget + spouseNonRegTarget)}</span>
          </div>
        </div>

        {/* KPI 3: Readiness Score */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Readiness Score
              </span>
              <KpiFormulaTooltip
                badge="Plan Viability"
                title="Retirement Readiness Score"
                accent={summary.isFullyFunded ? 'emerald' : 'rose'}
                explanation="Measures the percentage of your modeled retirement years where after-tax cash flow from pensions and portfolio drawdowns fully meets your inflation-indexed spending target without depleting assets."
                formula="Score = clamp(0..100, round((Funded Retirement Years ÷ Total Retirement Years) × 100) − Pre-Ret Deficit Penalty)"
                liveBreakdown={[
                  { label: 'Funded Years', value: `${isBlankCanvas ? 0 : summary.yearsFunded} / ${summary.totalYearsInRetirement || 21} yrs` },
                  { label: 'Retire → Horizon', value: `Age ${inputs.retirementAge} → ${inputs.lifeExpectancy}` },
                  { label: 'Inflation Rate', value: `${inflationPct}% / yr` },
                  { label: 'Province', value: provName }
                ]}
                taxAssumptions={[
                  `Every retirement year deducts progressive federal (15%–33%) + ${provName} (${provMinRate}%–${provMaxRate}%) income taxes before checking spending coverage.`,
                  'Mandatory CRA RRIF minimums apply starting at Age 72 (5.40%, scaling to 20.0% at 95+).',
                  `OAS Recovery Tax (15% clawback above ${oasThresholdStr} indexed) reduces net pension cash flow if taxable withdrawals spike.`,
                  'Pre-retirement cash-flow shortfalls trigger buffer account draws and reduce the score even if retirement years stay funded.'
                ]}
                citation="Annual After-Tax Cash-Flow Solvency Test"
              />
            </div>
            <span className={`p-1.5 rounded-xl border shrink-0 ${
              isBlankCanvas
                ? 'bg-slate-50 dark:bg-slate-800/60 text-slate-400 border-slate-200/80 dark:border-slate-700/60'
                : summary.isFullyFunded 
                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-500/20' 
                : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-500/20'
            }`}>
              {isBlankCanvas ? <HelpCircle className="w-4 h-4" /> : summary.isFullyFunded ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            </span>
          </div>

          <div className="my-2">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
                <AnimatedNumber value={isBlankCanvas ? 0 : summary.readinessScore} format={formatWholePercent} />
              </span>
              <span className={`text-xs font-semibold ${
                isBlankCanvas
                  ? 'text-slate-500 dark:text-slate-400'
                  : summary.isFullyFunded 
                  ? 'text-emerald-600 dark:text-emerald-400' 
                  : 'text-rose-600 dark:text-rose-400'
              }`}>
                {isBlankCanvas ? 'Awaiting Inputs' : summary.isFullyFunded ? 'Fully Funded' : 'Shortfall Risk'}
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isBlankCanvas ? 'bg-slate-300 dark:bg-slate-700' : summary.isFullyFunded ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                style={{ width: `${isBlankCanvas ? 0 : summary.readinessScore}%` }}
              />
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>{isBlankCanvas ? '0' : summary.yearsFunded}/{summary.totalYearsInRetirement || 21} yrs funded</span>
            {isBlankCanvas ? (
              <span className="text-slate-400 italic font-mono text-[10px]">Blank Canvas</span>
            ) : summary.earlyDepletionStartAge !== undefined && summary.earlyDepletionStartAge !== null ? (
              <span
                title={`Pre-retirement cash flow shortfall triggers buffer account draws starting at Age ${summary.earlyDepletionStartAge}`}
                className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400 font-semibold font-mono"
              >
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                Early draw @ {summary.earlyDepletionStartAge}
              </span>
            ) : summary.coastFireAge !== undefined && summary.coastFireAge !== null ? (
              <span className="inline-flex items-center gap-0.5 text-slate-700 dark:text-slate-300 font-semibold font-mono">
                <Anchor className="w-2.5 h-2.5 text-slate-400" />
                Coast FIRE
              </span>
            ) : null}
          </div>
        </div>

        {/* KPI 4: Retirement Nest Egg */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Retirement Nest Egg
              </span>
              <KpiFormulaTooltip
                badge="Projected Wealth"
                title="Projected Net Worth at Retirement"
                accent="emerald"
                explanation="Total nominal household net worth projected at your target retirement age, combining compounded liquid portfolios and net real estate equity minus remaining liabilities."
                formula="Nest Egg = Liquid Portfolio(Age Ret) + (Home Market Value − Mortgage Balance) − Remaining Debts"
                liveBreakdown={[
                  { label: 'Target Age', value: `Age ${inputs.retirementAge}` },
                  { label: 'Liquid Portfolio', value: formatCur(summary.liquidNetWorthAtRetirement || summary.netWorthAtRetirement) },
                  { label: 'Home Equity', value: summary.ownsHome ? formatCur(summary.homeEquityAtRetirement) : '$0 (Renting)' },
                  { label: `Peak (Age ${summary.peakNetWorthAge})`, value: formatCur(summary.peakNetWorth) }
                ]}
                taxAssumptions={[
                  'RRSP, TFSA, and FHSA compound tax-free annually with no annual dividend or capital gains drag.',
                  'Non-Registered accounts incur annual tax drag on investment yield and 50% inclusion on realized capital gains.',
                  'Primary residence appreciation qualifies for Canada’s 100% tax-free Principal Residence Exemption (ITA §40(2)(b)).',
                  'Year 1 compounding and contributions are prorated for the remaining fraction of the current calendar year.'
                ]}
                citation="Nominal Compounding • Year-by-Year Ledger"
              />
            </div>
            <span className="p-1.5 rounded-xl border bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/60 shrink-0">
              <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>

          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
              <AnimatedNumber value={summary.netWorthAtRetirement} format={formatCur} />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
              <span>Portfolio: <strong className="font-mono text-slate-800 dark:text-slate-200"><AnimatedNumber value={summary.liquidNetWorthAtRetirement || summary.netWorthAtRetirement} format={formatCur} /></strong></span>
              {summary.ownsHome && summary.homeEquityAtRetirement > 0 && (
                <span>Home Eq: <strong className="font-mono text-slate-800 dark:text-slate-200"><AnimatedNumber value={summary.homeEquityAtRetirement} format={formatCur} /></strong></span>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>Peak at age {summary.peakNetWorthAge}:</span>
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200"><AnimatedNumber value={summary.peakNetWorth} format={formatCur} /></span>
          </div>
        </div>

        {/* KPI 5: Monthly Spendable Budget */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Monthly Spendable Budget
              </span>
              <KpiFormulaTooltip
                badge="After-Tax Lifestyle"
                title="Monthly Spendable Retirement Budget"
                accent="indigo"
                explanation="Your target monthly after-tax living budget expressed in today’s purchasing power, paired with the inflation-indexed nominal monthly average across your retirement years."
                formula="Today's Monthly = Target Spending Today ÷ 12  |  Indexed Avg = Σ(Spendable Cash in Ret.) ÷ Ret. Years ÷ 12"
                liveBreakdown={[
                  { label: "Today's $/yr", value: formatCur(inputs.targetRetirementSpendingToday) },
                  { label: 'Indexed Avg', value: `${formatWholeDollar(isBlankCanvas ? 0 : monthlyRetirementSpend)}/mo` },
                  { label: 'CPI Inflation', value: `${inflationPct}% / yr` },
                  { label: 'Pensions Cover', value: `~${isBlankCanvas ? 0 : pensionCoveragePercent}%` }
                ]}
                taxAssumptions={[
                  'Represents net after-tax spendable cash; the engine automatically grosses up RRSP/RRIF withdrawals to pay CRA income taxes.',
                  'CPP and OAS pensions are 100% taxable as ordinary income and indexed annually to CPI inflation.',
                  'TFSA draws require zero gross-up (0% tax) and do not increase Net World Income for OAS clawback testing.',
                  'Age 65+ Federal Age Amount credit and $2,000 Pension Income Credit reduce net tax on eligible RRIF/pension income.'
                ]}
                citation="Net After-Tax Gross-Up Engine"
              />
            </div>
            <span className="p-1.5 rounded-xl border bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/60 shrink-0">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>

          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
              <AnimatedNumber value={inputs.targetRetirementSpendingToday / 12} format={formatWholeDollar} />
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500">/mo</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
              <span>Indexed avg:</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                <AnimatedNumber value={isBlankCanvas ? 0 : monthlyRetirementSpend} format={formatWholeDollar} />/mo
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>Pensions Cover:</span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {isBlankCanvas ? '0%' : `~${pensionCoveragePercent}% of needs`}
            </span>
          </div>
        </div>

        {/* KPI 6: Lifetime Tax & Efficiency */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Lifetime Tax & Efficiency
              </span>
              <KpiFormulaTooltip
                badge="CRA Tax Engine"
                title="Lifetime Income Tax & Retirement Efficiency"
                accent="amber"
                explanation="Cumulative nominal federal, provincial, and OAS recovery taxes paid across all simulated years, plus your average effective income tax rate during retirement."
                formula="Lifetime Tax = Σ(Federal + Provincial + OAS Clawback)  |  Avg Ret. Rate = Mean(Annual Tax ÷ Taxable Ret. Income)"
                liveBreakdown={[
                  { label: 'Province', value: `${provName} (${provMinRate}%–${provMaxRate}%)` },
                  { label: 'Drawdown', value: drawdownLabel },
                  { label: 'Fed / Prov BPA', value: `$${DEFAULT_TAX_YEAR_CONFIG.federal.bpa.toLocaleString()} / $${provSchedule.bpa.toLocaleString()}` },
                  { label: 'Avg Ret. Tax', value: `${isBlankCanvas ? '0.0' : (summary.averageEffectiveTaxInRetirement * 100).toFixed(1)}%` }
                ]}
                taxAssumptions={[
                  `Applies 2025/2026 CRA progressive federal brackets (15%–33%) + ${provName} brackets (${provMinRate}%–${provMaxRate}%), indexed annually at ${inflationPct}% CPI.`,
                  inputs.province === 'ON'
                    ? 'Includes Ontario Health Premium tiers ($300–$900/yr) on taxable income above $25,000.'
                    : inputs.province === 'QC'
                    ? 'Applies Quebec’s 16.5% federal tax abatement alongside Revenu Québec progressive brackets.'
                    : `Applies ${provName} Basic Personal Amount ($${provSchedule.bpa.toLocaleString()}) and federal BPA ($${DEFAULT_TAX_YEAR_CONFIG.federal.bpa.toLocaleString()}) credits.`,
                  `Models Age 65+ Federal Age Amount ($${DEFAULT_TAX_YEAR_CONFIG.federal.ageAmount.toLocaleString()} phased out at 15%), $2,000 Pension Credit, and 15% OAS clawback above ${oasThresholdStr}.`,
                  isCouple
                    ? 'Models eligible pension/RRIF income splitting at Age 65+ (CRA Form T1032) to smooth spousal brackets.'
                    : 'Partial Year 1 income is annualized to determine true marginal/effective rates, then prorated back to the stub period.'
                ]}
                citation={`CRA 2025/2026 Schedule • ${provName} (${inputs.province})`}
              />
            </div>
            <span className="p-1.5 rounded-xl border bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/60 shrink-0">
              <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>

          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 font-mono tracking-tight">
              <AnimatedNumber value={isBlankCanvas ? 0 : summary.lifetimeTaxesPaid} format={formatCur} />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
              <span>Avg Tax in Ret.:</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                <AnimatedNumber value={isBlankCanvas ? 0 : summary.averageEffectiveTaxInRetirement * 100} format={formatOneDecimalPercent} />
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>Strategy:</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-tight">
              {isBlankCanvas ? 'No income modeled' : inputs.drawdownStrategy.replace('_', ' ')}
            </span>
          </div>
        </div>

      </div>

      {/* Account-Level KPI Strip: 4 Canadian Accounts (Direct reflection from Primary Accounts) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden transition">
        <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Canadian Registered & Taxable Account Balances & Targets
            </span>
            <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
              (<AnimatedNumber value={totalCurrentBalance} format={formatCur} /> portfolio • <AnimatedNumber value={totalAnnualContributionsTarget} format={formatCur} />/yr target)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAccountDetails(!showAccountDetails)}
            className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            aria-expanded={showAccountDetails}
          >
            <span>{showAccountDetails ? 'Hide Details' : 'Show Details'}</span>
            {showAccountDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showAccountDetails && (
          <div className="p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50/30 dark:bg-slate-900/60">
            {/* Card 1: RRSP */}
            <div className="p-3 rounded-xl border border-blue-200/70 dark:border-blue-500/20 bg-blue-50/40 dark:bg-blue-500/5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50">RRSP</span>
                  <KpiFormulaTooltip
                    badge="Registered RRSP/RRIF"
                    title="RRSP Compounding & Tax Rules"
                    accent="blue"
                    explanation="Pre-tax retirement savings vehicle with immediate income tax deduction and tax-deferred compounding until withdrawal."
                    formula="End = Begin + Contributions(Employee + Match) + (Begin + 0.5×NetFlow)×r − Withdrawals"
                    liveBreakdown={[
                      { label: 'Current Bal.', value: formatCur(rrspsTotalBal) },
                      { label: 'Annual Target', value: `${formatCur(rrspTarget + spouseRrspTarget)}/yr` },
                      { label: 'Expected Return', value: `${inputs.accountReturns?.rrspReturn ?? 6.5}% / yr` },
                      { label: 'Employer Match', value: formatCur(pEmployerMatch + sEmployerMatch) }
                    ]}
                    taxAssumptions={[
                      `Contributions deduct at your ${provName} marginal rate up to 18% of earned income (max ${rrspCapStr}/yr).`,
                      'Mandatory conversion to RRIF by Dec 31 of Age 71; CRA minimum draws start at Age 72 (5.40%).',
                      'Withdrawals are 100% taxable as ordinary income and count toward the OAS recovery tax threshold.'
                    ]}
                    citation="ITA §146 • Form T4RSP / T4RIF"
                  />
                </div>
                <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-100/80 dark:bg-blue-500/20 px-2 py-0.5 rounded">
                  Tax-Deductible
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center font-mono">
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-blue-100 dark:border-blue-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Current</span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50"><AnimatedNumber value={rrspsTotalBal} format={formatCur} /></span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-blue-100 dark:border-blue-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Target</span>
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{formatChip(rrspTarget + spouseRrspTarget)}/yr</span>
                  {(pEmployerMatch + sEmployerMatch > 0) && (
                    <span className="text-[8.5px] font-sans font-bold text-emerald-600 dark:text-emerald-400 block" title="Includes employer contribution match">
                      +{formatChip(pEmployerMatch + sEmployerMatch)} match
                    </span>
                  )}
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-blue-100 dark:border-blue-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Return</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{inputs.accountReturns?.rrspReturn ?? 6.5}%</span>
                </div>
              </div>
            </div>

            {/* Card 2: TFSA */}
            <div className="p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-500/5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50">TFSA</span>
                  <KpiFormulaTooltip
                    badge="Tax-Free Account"
                    title="TFSA Compounding & Tax Rules"
                    accent="emerald"
                    explanation="After-tax savings shelter where capital gains, dividends, interest, and retirement withdrawals remain 100% free of Canadian income tax."
                    formula="End = Begin + Contributions + (Begin + 0.5×NetFlow)×r − Tax-Free Withdrawals"
                    liveBreakdown={[
                      { label: 'Current Bal.', value: formatCur(tfsasTotalBal) },
                      { label: 'Annual Target', value: `${formatCur(tfsaTarget + spouseTfsaTarget)}/yr` },
                      { label: 'Expected Return', value: `${inputs.accountReturns?.tfsaReturn ?? 7.0}% / yr` },
                      { label: 'Annual Cap', value: `${tfsaCapStr} / person` }
                    ]}
                    taxAssumptions={[
                      'Contributions are made with after-tax dollars (no upfront deduction).',
                      'Withdrawals incur 0% tax, never trigger OAS clawback, and restore contribution room the next January 1st.',
                      'Passes to beneficiaries or a Successor Holder tax-free at estate settlement.'
                    ]}
                    citation="ITA §146.2 • CRA Form RC343"
                  />
                </div>
                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-500/20 px-2 py-0.5 rounded">
                  100% Tax-Free
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center font-mono">
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-emerald-100 dark:border-emerald-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Current</span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50"><AnimatedNumber value={tfsasTotalBal} format={formatCur} /></span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-emerald-100 dark:border-emerald-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Target</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{formatChip(tfsaTarget + spouseTfsaTarget)}/yr</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-emerald-100 dark:border-emerald-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Return</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{inputs.accountReturns?.tfsaReturn ?? 7.0}%</span>
                </div>
              </div>
            </div>

            {/* Card 3: FHSA */}
            <div className="p-3 rounded-xl border border-amber-200/70 dark:border-amber-500/20 bg-amber-50/40 dark:bg-amber-500/5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50">FHSA</span>
                  <KpiFormulaTooltip
                    badge="First Home Savings"
                    title="FHSA Triple-Tax-Advantage Formula"
                    accent="amber"
                    explanation="Combines RRSP-style upfront tax deductions with TFSA-style tax-free growth and qualifying home-purchase withdrawals."
                    formula="End = Begin + min(Target, Room Left) + Return − Home Purchase / Year-15 RRSP Rollover"
                    liveBreakdown={[
                      { label: 'Current Bal.', value: formatCur(fhsasTotalBal) },
                      { label: 'Room Remaining', value: formatCur(fhsaRemainingRoom) },
                      { label: 'Annual Target', value: `${formatCur(fhsaTarget + spouseFhsaTarget)}/yr` },
                      { label: 'Expected Return', value: `${inputs.accountReturns?.fhsaReturn ?? 6.0}% / yr` }
                    ]}
                    taxAssumptions={[
                      `Capped at ${fhsaCapStr}/year and $40,000 lifetime per eligible first-time buyer.`,
                      'Qualifying first-home withdrawals are 100% tax-free with zero repayment required.',
                      'Unused balance after 15 years (or Age 71) automatically rolls over tax-free into RRSP without consuming RRSP room.'
                    ]}
                    citation="ITA §146.6 • CRA Form T4FHSA"
                  />
                </div>
                <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-500/20 px-2 py-0.5 rounded">
                  Deductible + Tax-Free
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 pt-1 text-center font-mono">
                <div className="bg-white/80 dark:bg-slate-950/40 p-1 rounded-lg border border-amber-100 dark:border-amber-500/20">
                  <span className="text-[8.5px] uppercase text-slate-400 block font-sans">Current</span>
                  <span className="text-[11px] font-bold text-slate-900 dark:text-slate-50"><AnimatedNumber value={fhsasTotalBal} format={formatChip} /></span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1 rounded-lg border border-amber-100 dark:border-amber-500/20">
                  <span className="text-[8.5px] uppercase text-slate-400 block font-sans">Room Left</span>
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">{formatChip(fhsaRemainingRoom)}</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1 rounded-lg border border-amber-100 dark:border-amber-500/20">
                  <span className="text-[8.5px] uppercase text-slate-400 block font-sans">Target</span>
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">{formatChip(fhsaTarget + spouseFhsaTarget)}/yr</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1 rounded-lg border border-amber-100 dark:border-amber-500/20">
                  <span className="text-[8.5px] uppercase text-slate-400 block font-sans">Return</span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{inputs.accountReturns?.fhsaReturn ?? 6.0}%</span>
                </div>
              </div>
            </div>

            {/* Card 4: Non-Registered */}
            <div className="p-3 rounded-xl border border-purple-200/70 dark:border-purple-500/20 bg-purple-50/40 dark:bg-purple-500/5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-600"></span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50">Non-Registered</span>
                  <KpiFormulaTooltip
                    badge="Taxable Brokerage"
                    title="Non-Registered Capital Gains & ACB Model"
                    accent="purple"
                    explanation="Unrestricted after-tax investment account with no contribution cap, subject to annual income tax drag and capital gains taxation upon disposition."
                    formula="Taxable Capital Gain = (Sale Proceeds − Proportional ACB) × 50% Inclusion Rate"
                    liveBreakdown={[
                      { label: 'Current Bal.', value: formatCur(nonRegsTotalBal) },
                      { label: 'Annual Target', value: `${formatCur(nonRegTarget + spouseNonRegTarget)}/yr` },
                      { label: 'Expected Return', value: `${inputs.accountReturns?.nonRegReturn ?? 5.5}% / yr` },
                      { label: 'Contribution Cap', value: 'Unlimited' }
                    ]}
                    taxAssumptions={[
                      'Return of original Adjusted Cost Base (ACB) principal is 100% tax-free on withdrawal.',
                      'Realized capital gains above ACB are taxed at a 50% inclusion rate at your marginal bracket.',
                      'Only the taxable capital gain (not total sale proceeds) counts toward OAS clawback income.'
                    ]}
                    citation="CRA Schedule 3 • Form T5"
                  />
                </div>
                <span className="text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-100/80 dark:bg-purple-500/20 px-2 py-0.5 rounded">
                  Taxable
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center font-mono">
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-purple-100 dark:border-purple-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Current</span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-50"><AnimatedNumber value={nonRegBal + spouseNonRegBal} format={formatCur} /></span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-purple-100 dark:border-purple-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Target</span>
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400">{formatChip(nonRegTarget + spouseNonRegTarget)}/yr</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-950/40 p-1.5 rounded-lg border border-purple-100 dark:border-purple-500/20">
                  <span className="text-[9px] uppercase text-slate-400 block font-sans">Return</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{inputs.accountReturns?.nonRegReturn ?? 5.5}%</span>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
        </>
      )}
    </section>
  );
};

export const RetirementScorecard = React.memo(RetirementScorecardComponent);
