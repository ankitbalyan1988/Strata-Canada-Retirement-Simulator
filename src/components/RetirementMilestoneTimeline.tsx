import React, { useState, useMemo, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { 
  CalendarClock,
  Flag, 
  Landmark, 
  Receipt, 
  TrendingUp, 
  ShieldCheck, 
  Coins, 
  Home, 
  Flame, 
  Sparkles, 
  Clock, 
  AlertTriangle, 
  Info, 
  Calendar,
  CreditCard,
  X
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import { SectionCollapseButton } from './SectionCollapseButton';
import { YearSimulationResult } from '../types/retirement';
import { getEffectiveDebts, calculateDebtMonthlyPayment } from '../utils/debtCalculator';
import { getActiveAdditionalProperties, calculateAdditionalPropertySummary } from '../utils/mortgage';
import { RoadmapCashflowHealthMonitor } from './RoadmapCashflowHealthMonitor';
import { getBufferAccountLabel, resolveCashflowBufferOrder } from '../utils/engine/calculateLifeEvents';

export type MilestoneCategory = 'all' | 'pension' | 'cra_tax' | 'wealth' | 'lifestyle';

export interface TimelineMilestone {
  id: string;
  age: number;
  year: number;
  title: string;
  shortTitle: string;
  category: 'pension' | 'cra_tax' | 'wealth' | 'lifestyle' | 'career';
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  pinBorderColor: string;
  pinRingColor: string;
  isKeyTurningPoint?: boolean;
  isWarning?: boolean;
  tagline: string;
  description: string;
  craStatutoryRule?: string;
  planningTakeaway: string;
}

interface PopupLayout {
  left: number;
  top: number;
  width: number;
  arrowLeft: number;
  placement: 'bottom' | 'top';
}

export const RetirementMilestoneTimeline: React.FC = React.memo(() => {
  const inputs = useSimulationStore(useShallow((state) => state.inputs));
  const summary = useSimulationStore(useShallow((state) => state.summary));
  const yearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));
  const isCollapsed = useSimulationStore((state) => Boolean(state.collapsedSections.milestoneTimeline));
  const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);

  const [activeCategory, setActiveCategory] = useState<MilestoneCategory>('all');
  const [openPopupAge, setOpenPopupAge] = useState<number | null>(null);
  const [popupLayout, setPopupLayout] = useState<PopupLayout | null>(null);
  const [trackWidthPx, setTrackWidthPx] = useState<number>(760);

  const timelineSectionRef = useRef<HTMLDivElement>(null);
  const pinsTrackRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const currentAge = inputs.currentAge;
  const retirementAge = inputs.retirementAge;
  const lifeExpectancy = inputs.lifeExpectancy;
  const startYear = 2026;
  const endYear = startYear + Math.max(0, lifeExpectancy - currentAge);
  const totalYears = Math.max(1, lifeExpectancy - currentAge);
  const workingYears = Math.max(0, retirementAge - currentAge);
  const retirementYears = Math.max(0, lifeExpectancy - retirementAge);

  // Format currency helper
  const formatCur = (val: number | undefined) => {
    if (val === undefined || isNaN(val)) return '$0';
    if (Math.abs(val) >= 1_000_000) {
      return `$${(val / 1_000_000).toFixed(2)}M`;
    }
    return `$${Math.round(val).toLocaleString()}`;
  };

  // Compile all plan milestones dynamically from inputs, summary, and yearlyResults
  const allMilestones = useMemo<TimelineMilestone[]>(() => {
    const list: TimelineMilestone[] = [];
    const getYear = (age: number) => {
      const match = yearlyResults.find((y) => y.age === age);
      return match ? startYear + Math.max(0, match.year - 1) : startYear + (age - currentAge);
    };

    // 1. Current Age / Plan Baseline
    list.push({
      id: 'current_age',
      age: currentAge,
      year: getYear(currentAge),
      title: 'Current Age & Plan Launch',
      shortTitle: 'Plan Launch',
      category: 'career',
      icon: Clock,
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400',
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      pinBorderColor: 'border-indigo-600',
      pinRingColor: 'ring-indigo-300 dark:ring-indigo-800',
      tagline: 'Working accumulation phase active',
      description: `Baseline starting point for your Canadian wealth simulation at Age ${currentAge}. Monthly contributions and employer matches are actively compounding.`,
      planningTakeaway: 'Maximizing tax deductions in high marginal tax brackets today builds compounding momentum across registered shelters (RRSP, TFSA, FHSA).'
    });

    // 2. Future / Qualifying First Home Purchase (only when user plans a future home purchase or sets FHSA intent to home_purchase)
    const isFutureRealEstatePurchase =
      inputs.housingStatus === 'rent'
        ? Boolean(inputs.planFutureHomePurchase)
        : Boolean(
            inputs.housingStatus === undefined &&
              inputs.realEstate?.ownsHome &&
              inputs.realEstate?.purchaseType === 'future'
          );
    const isFhsaHomePurchase = inputs.fhsaIntent === 'home_purchase';

    const homePurchaseAge = isFutureRealEstatePurchase
      ? (inputs.realEstate?.futurePurchaseAge && inputs.realEstate.futurePurchaseAge > currentAge
          ? inputs.realEstate.futurePurchaseAge
          : (isFhsaHomePurchase ? inputs.fhsaHomePurchaseAge : undefined) || currentAge + 3)
      : isFhsaHomePurchase
      ? (inputs.fhsaHomePurchaseAge || currentAge + 3)
      : null;

    if (homePurchaseAge && homePurchaseAge > currentAge && homePurchaseAge <= lifeExpectancy) {
      const targetHomePrice = inputs.realEstate?.costOfHome || 0;
      const usesFhsa = isFhsaHomePurchase || inputs.realEstate?.fundWithFhsa !== false;
      list.push({
        id: 'home_purchase',
        age: homePurchaseAge,
        year: getYear(homePurchaseAge),
        title: isFutureRealEstatePurchase && !isFhsaHomePurchase
          ? 'Planned Home Purchase'
          : 'Qualifying First Home Purchase',
        shortTitle: 'Home Buy',
        category: 'lifestyle',
        icon: Home,
        iconBg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
        iconColor: 'text-cyan-600 dark:text-cyan-400',
        pinBorderColor: 'border-cyan-500',
        pinRingColor: 'ring-cyan-300 dark:ring-cyan-800',
        tagline: usesFhsa
          ? 'Tax-free FHSA & RRSP HBP withdrawal'
          : targetHomePrice > 0
          ? `Planned home acquisition (${formatCur(targetHomePrice)})`
          : 'Transition from renting to homeownership',
        description: usesFhsa
          ? `Qualifying first home acquisition${targetHomePrice > 0 ? ` (${formatCur(targetHomePrice)} target price)` : ''}. FHSA funds are withdrawn 100% tax-free with zero CRA repayment obligation, stacked with up to $60,000 from the RRSP Home Buyers' Plan.`
          : `Planned transition from renting to homeownership${targetHomePrice > 0 ? ` with a target home price of ${formatCur(targetHomePrice)}` : ''}.`,
        craStatutoryRule: 'CRA allows tax-free FHSA qualifying withdrawals up to $40,000 lifetime limit plus tax-deferred RRSP HBP loan repaid over 15 years.',
        planningTakeaway: 'Home equity serves as an inflation-hedged wealth anchor that can later be tapped via downsizing or reverse mortgage.'
      });
    }

    // 2B. Planned Additional Future Property Purchases
    const activeAdditionalProps = getActiveAdditionalProperties(inputs);
    activeAdditionalProps.forEach((prop) => {
      if (prop.timing !== 'future') return;
      const stats = calculateAdditionalPropertySummary(prop, currentAge, startYear);
      const pAge = stats.purchaseAge;
      if (pAge > currentAge && pAge <= lifeExpectancy) {
        const cashLabel = stats.isPaidOff ? '100% Cash (Paid Off)' : `${formatCur(stats.futureMonthlyPayment)}/mo mortgage`;
        list.push({
          id: `add_home_purchase_${prop.id}`,
          age: pAge,
          year: getYear(pAge),
          title: `Acquire: ${prop.name || 'Additional Property'}`,
          shortTitle: prop.name ? prop.name.slice(0, 14) : 'Add\'l Home',
          category: 'lifestyle',
          icon: Home,
          iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400',
          iconColor: 'text-indigo-600 dark:text-indigo-400',
          pinBorderColor: 'border-indigo-500',
          pinRingColor: 'ring-indigo-300 dark:ring-indigo-800',
          tagline: `${formatCur(stats.projectedPurchasePrice)} projected · ${cashLabel}`,
          description: `Planned acquisition of "${prop.name || 'Additional Property'}" at Age ${pAge} for an estimated nominal price of ${formatCur(stats.projectedPurchasePrice)} (${stats.isPaidOff ? 'all-cash purchase with $0 mortgage' : `${formatCur(stats.projectedDownPayment)} down payment + ${formatCur(stats.futureInitialLoan)} mortgage`}).`,
          planningTakeaway: stats.isPaidOff
            ? 'Purchasing all-cash eliminates ongoing mortgage interest drag while adding appreciating real estate equity.'
            : 'Model ongoing property taxes, condo fees, and optional rental income offsets carefully alongside retirement cash flows.'
        });
      }
    });

    // 3. Coast FIRE Milestone (if achieved before retirement)
    if (summary?.coastFireAge && summary.coastFireAge >= currentAge && summary.coastFireAge < retirementAge) {
      list.push({
        id: 'coast_fire',
        age: summary.coastFireAge,
        year: getYear(summary.coastFireAge),
        title: 'Coast FIRE Tipping Point',
        shortTitle: 'Coast FIRE',
        category: 'wealth',
        icon: TrendingUp,
        iconBg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
        iconColor: 'text-teal-600 dark:text-teal-400',
        pinBorderColor: 'border-teal-500',
        pinRingColor: 'ring-teal-300 dark:ring-teal-800',
        tagline: 'Compounding alone covers target retirement',
        description: `Your invested liquid portfolio reaches critical velocity. Even if you contribute $0 in all future years, existing compounding will fully fund your retirement at Age ${retirementAge}.`,
        planningTakeaway: 'Unlocks ultimate career flexibility—enabling part-time work, sabbatical, consulting, or passion pursuits without endangering retirement security.'
      });
    }

    // 4. Financial Crossover Milestone (Investment returns >= living expenses)
    if (summary?.crossoverAge && summary.crossoverAge >= currentAge && summary.crossoverAge <= lifeExpectancy) {
      list.push({
        id: 'crossover',
        age: summary.crossoverAge,
        year: getYear(summary.crossoverAge),
        title: 'Financial Crossover Day',
        shortTitle: 'Crossover',
        category: 'wealth',
        icon: Sparkles,
        iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        pinBorderColor: 'border-emerald-500',
        pinRingColor: 'ring-emerald-300 dark:ring-emerald-800',
        tagline: 'Investment growth exceeds 100% of living expenses',
        description: `The pivotal inflection point where annual portfolio investment returns match and exceed 100% of household annual living expenses ($${Math.round(summary.crossoverLivingExpenses || 0).toLocaleString()}/yr).`,
        planningTakeaway: 'At this stage, your money makes more money per year than your household spends, accelerating true financial independence.'
      });
    }

    // 4B. Planned Future Debt Origination Milestones
    const modeledDebts = getEffectiveDebts(inputs);
    modeledDebts.forEach((debt) => {
      const startAge = debt.startAge ?? currentAge;
      const principal = Number(debt.initialBalance) || 0;
      if (principal > 0 && startAge > currentAge && startAge <= lifeExpectancy) {
        const rate = Number(debt.interestRate) || 0;
        const termMonths = Number(debt.remainingTermMonths) || 60;
        const monthlyPmt = (debt.monthlyPayment && debt.monthlyPayment > 0)
          ? debt.monthlyPayment
          : calculateDebtMonthlyPayment(principal, rate, termMonths);
        const annualPmt = Math.round(monthlyPmt * 12);
        list.push({
          id: `future_debt_${debt.id}`,
          age: startAge,
          year: getYear(startAge),
          title: `Future Debt: ${debt.name || 'Loan'}`,
          shortTitle: debt.name ? debt.name.slice(0, 14) : 'Future Debt',
          category: 'lifestyle',
          icon: CreditCard,
          iconBg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400',
          iconColor: 'text-rose-600 dark:text-rose-400',
          pinBorderColor: 'border-rose-500',
          pinRingColor: 'ring-rose-300 dark:ring-rose-800',
          tagline: `${formatCur(principal)} @ ${rate}% APR · $${annualPmt.toLocaleString()}/yr outflow`,
          description: `Scheduled future loan "${debt.name || 'Loan'}" originates at Age ${startAge} for ${formatCur(principal)} over ${termMonths} months (${rate}% APR), adding $${Math.round(monthlyPmt).toLocaleString()}/mo ($${annualPmt.toLocaleString()}/yr) in cash outflow until amortized.`,
          planningTakeaway: 'Future debt payments reduce post-tax cash surplus and pre-retirement savings capacity while active, then free up cash flow upon payoff.'
        });
      }
    });

    // 5. Debt / Mortgage Free Milestone
    const debtFreeAge = summary?.mortgagePayoffAge || summary?.debtPayoffAge;
    if (debtFreeAge && debtFreeAge > currentAge && debtFreeAge <= lifeExpectancy) {
      list.push({
        id: 'debt_free',
        age: debtFreeAge,
        year: getYear(debtFreeAge),
        title: 'Mortgage & Debt Freedom',
        shortTitle: 'Debt Free',
        category: 'wealth',
        icon: ShieldCheck,
        iconBg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400',
        iconColor: 'text-blue-600 dark:text-blue-400',
        pinBorderColor: 'border-blue-500',
        pinRingColor: 'ring-blue-300 dark:ring-blue-800',
        tagline: 'Amortization complete ($0 liabilities)',
        description: `All fixed mortgage and consumer debts are fully amortized to $0. Monthly debt service payments disappear completely, freeing up significant discretionary cash flow.`,
        planningTakeaway: 'Freed monthly debt payments can be strategically redirected into TFSA and non-registered investment accounts for rapid decumulation buffer.'
      });
    }

    // 6. $1,000,000 Liquid Wealth Milestone
    if (summary?.millionaireAge && summary.millionaireAge >= currentAge && summary.millionaireAge <= lifeExpectancy) {
      list.push({
        id: 'millionaire',
        age: summary.millionaireAge,
        year: getYear(summary.millionaireAge),
        title: '$1M Net Worth Milestone',
        shortTitle: '$1M Wealth',
        category: 'wealth',
        icon: Coins,
        iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
        iconColor: 'text-amber-600 dark:text-amber-400',
        pinBorderColor: 'border-amber-500',
        pinRingColor: 'ring-amber-300 dark:ring-amber-800',
        tagline: 'Seven-figure balance achieved',
        description: `Total household net worth crosses the $1,000,000 CAD threshold for the first time in the simulation.`,
        planningTakeaway: 'Provides substantial psychological peace of mind and resilience against sequence-of-returns shocks.'
      });
    }

    // 7. RRSP Meltdown Start Age (if selected strategy)
    if (inputs.drawdownStrategy === 'rrsp_meltdown' && inputs.meltdownStartAge && inputs.meltdownStartAge >= currentAge) {
      list.push({
        id: 'rrsp_meltdown',
        age: inputs.meltdownStartAge,
        year: getYear(inputs.meltdownStartAge),
        title: 'RRSP Meltdown Decumulation Start',
        shortTitle: 'RRSP Meltdown',
        category: 'cra_tax',
        icon: Flame,
        iconBg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400',
        iconColor: 'text-rose-600 dark:text-rose-400',
        pinBorderColor: 'border-rose-500',
        pinRingColor: 'ring-rose-300 dark:ring-rose-800',
        tagline: 'Strategic early de-cumulation to curb future RRIF tax brackets',
        description: `Strategic voluntary RRSP drawdowns commence prior to age 71 to lock in lower 15%–20.05% marginal tax brackets and avoid OAS clawback spikes in later retirement.`,
        craStatutoryRule: 'Voluntary withdrawals taxed at personal marginal rates; unspent proceeds shifted into TFSA and non-registered shelters.',
        planningTakeaway: 'Defuses future terminal estate tax liabilities (CRA §70(5)) where RRSP/RRIF balances can be taxed at up to 53.53%.'
      });
    }

    // 8. Target Retirement Day (DECISIVE TURNING POINT)
    list.push({
      id: 'retirement_day',
      age: retirementAge,
      year: getYear(retirementAge),
      title: 'Target Retirement Day',
      shortTitle: 'Retirement Day',
      category: 'career',
      icon: Flag,
      iconBg: 'bg-amber-500 text-white shadow-sm',
      iconColor: 'text-amber-500',
      pinBorderColor: 'border-amber-500',
      pinRingColor: 'ring-amber-400 dark:ring-amber-700',
      isKeyTurningPoint: true,
      tagline: 'Career transition from accumulation to decumulation',
      description: `The decisive inflection point of your life plan. Active employment ends and strategic portfolio decumulation begins to fund your target nominal spending of $${Math.round(summary?.averageAnnualRetirementSpendNominal || 60000).toLocaleString()}/yr.`,
      planningTakeaway: 'Safe withdrawal rate waterfall engages across RRSP, TFSA, and non-registered assets to minimize lifetime tax drag.'
    });

    // 9. Canada Pension Plan (CPP) Activation
    list.push({
      id: 'cpp_activation',
      age: inputs.cppStartAge,
      year: getYear(inputs.cppStartAge),
      title: `CPP Pension Benefit Activation (Age ${inputs.cppStartAge})`,
      shortTitle: `CPP (Age ${inputs.cppStartAge})`,
      category: 'pension',
      icon: Landmark,
      iconBg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400',
      iconColor: 'text-blue-600 dark:text-blue-400',
      pinBorderColor: 'border-blue-600',
      pinRingColor: 'ring-blue-300 dark:ring-blue-800',
      tagline: inputs.cppStartAge < 65 
        ? `Early claiming: -${((65 - inputs.cppStartAge) * 7.2).toFixed(1)}% permanent reduction` 
        : inputs.cppStartAge > 65 
        ? `Delayed claiming: +${((inputs.cppStartAge - 65) * 8.4).toFixed(1)}% enhanced payout`
        : 'Standard statutory entitlement age 65',
      description: `Canada Pension Plan benefits commence. Indexed annually to Statistics Canada Consumer Price Index (CPI) to provide inflation-guaranteed lifetime longevity protection.`,
      craStatutoryRule: 'CRA & Service Canada rules: Early claims (age 60-64) penalized 0.6%/month (up to -36%); delayed claims (age 66-70) boosted by 0.7%/month (up to +42%). Fully taxable.',
      planningTakeaway: inputs.cppStartAge >= 68
        ? 'Delaying CPP acts as an exceptional government-backed longevity annuity hedge with an 8.4%/yr return multiplier.'
        : 'Starting CPP early supplies immediate guaranteed cashflow, easing reliance on portfolio withdrawals.'
    });

    // 10. Old Age Security (OAS) Activation
    list.push({
      id: 'oas_activation',
      age: inputs.oasStartAge,
      year: getYear(inputs.oasStartAge),
      title: `OAS Pension Benefit Activation (Age ${inputs.oasStartAge})`,
      shortTitle: `OAS (Age ${inputs.oasStartAge})`,
      category: 'pension',
      icon: Landmark,
      iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400',
      iconColor: 'text-sky-600 dark:text-sky-400',
      pinBorderColor: 'border-sky-500',
      pinRingColor: 'ring-sky-300 dark:ring-sky-800',
      tagline: inputs.oasStartAge > 65 
        ? `Delayed OAS: +${((inputs.oasStartAge - 65) * 7.2).toFixed(1)}% enhancement` 
        : 'Standard baseline entitlement (Age 65)',
      description: `Old Age Security monthly benefits commence. Universal federal pension funded from general tax revenues, adjusted quarterly for Canadian inflation.`,
      craStatutoryRule: 'Statutory recovery tax (OAS clawback) applies a 15% surtax on net individual income exceeding the CRA threshold (~$93,208 for 2025/2026). At age 75, base OAS automatically increases by 10%.',
      planningTakeaway: 'Keep taxable retirement income under the clawback threshold by utilizing TFSA withdrawals and splitting pension income with a spouse.'
    });

    // 11. Age 71 Mandatory RRIF Conversion Deadline
    if (lifeExpectancy >= 71) {
      list.push({
        id: 'rrif_conversion',
        age: 71,
        year: getYear(71),
        title: 'Mandatory RRIF Conversion Deadline (Age 71)',
        shortTitle: 'RRIF Deadline (71)',
        category: 'cra_tax',
        icon: Receipt,
        iconBg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400',
        iconColor: 'text-purple-600 dark:text-purple-400',
        pinBorderColor: 'border-purple-600',
        pinRingColor: 'ring-purple-300 dark:ring-purple-800',
        tagline: 'CRA deadline: Convert all RRSPs to RRIF or Annuity by Dec 31',
        description: `Statutory milestone under Income Tax Act Section 146. You must convert all RRSP accounts to a Registered Retirement Income Fund (RRIF) or purchase a registered annuity before December 31. No new contributions can be deposited.`,
        craStatutoryRule: 'Failure to convert by Dec 31 results in the entire RRSP balance being deemed fully withdrawn and 100% taxable in that tax year.',
        planningTakeaway: 'You can base minimum RRIF withdrawals on a younger spouse’s age to lower mandatory annual taxable draws.'
      });
    }

    // 12. Age 72 First Mandatory RRIF Minimum Withdrawal
    if (lifeExpectancy >= 72) {
      list.push({
        id: 'rrif_min_draw',
        age: 72,
        year: getYear(72),
        title: 'First Mandatory RRIF Minimum Draw (Age 72)',
        shortTitle: 'RRIF Min (72)',
        category: 'cra_tax',
        icon: Receipt,
        iconBg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400',
        iconColor: 'text-violet-600 dark:text-violet-400',
        pinBorderColor: 'border-violet-500',
        pinRingColor: 'ring-violet-300 dark:ring-violet-800',
        tagline: 'CRA minimum prescribed schedule starts at 5.40%',
        description: `First calendar year of statutory required RRIF withdrawals. CRA mandates a minimum percentage (5.40% at age 72, climbing annually) must be withdrawn and included in taxable income.`,
        craStatutoryRule: 'CRA statutory minimum factor = 1 / (90 - age) until age 70, then fixed prescribed table starting at 5.40% at age 72, 6.58% at age 80, and 20.0% at age 95+.',
        planningTakeaway: 'Any mandatory RRIF withdrawal not required for living expenses should be immediately swept into your TFSA to resume tax-sheltered compounding.'
      });
    }

    // 13. Peak Lifetime Net Worth (if distinct from retirement day)
    if (summary?.peakNetWorthAge && summary.peakNetWorthAge !== retirementAge && summary.peakNetWorthAge <= lifeExpectancy) {
      list.push({
        id: 'peak_net_worth',
        age: summary.peakNetWorthAge,
        year: getYear(summary.peakNetWorthAge),
        title: `Peak Net Worth Milestone (Age ${summary.peakNetWorthAge})`,
        shortTitle: 'Peak Wealth',
        category: 'wealth',
        icon: TrendingUp,
        iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        pinBorderColor: 'border-emerald-600',
        pinRingColor: 'ring-emerald-300 dark:ring-emerald-800',
        tagline: `All-time high net worth of ${formatCur(summary.peakNetWorth)}`,
        description: `Your portfolio reaches its highest nominal value before decumulation outflows outpace investment returns.`,
        planningTakeaway: 'Represents the pinnacle of financial buffer, providing maximum insulation against sequence-of-returns shocks.'
      });
    }

    // 13B. Early Account Depletion Start (Pre-Retirement Cash Flow Issue)
    if (
      summary?.earlyDepletionStartAge !== undefined &&
      summary.earlyDepletionStartAge !== null &&
      summary.earlyDepletionStartAge >= currentAge &&
      summary.earlyDepletionStartAge < retirementAge
    ) {
      const earlyAge = summary.earlyDepletionStartAge;
      const yrsBeforeRetire = retirementAge - earlyAge;
      const bufferOrderLabels = resolveCashflowBufferOrder(inputs.cashflowDeficitBufferOrder)
        .map(getBufferAccountLabel)
        .join(' → ');
      const byAcc = summary.earlyDepletionByAccount;
      const drawnSummaryParts: string[] = [];
      if (byAcc?.nonReg) drawnSummaryParts.push(`Non-Reg ${formatCur(byAcc.nonReg)}`);
      if (byAcc?.tfsa) drawnSummaryParts.push(`TFSA ${formatCur(byAcc.tfsa)}`);
      if (byAcc?.rrsp) drawnSummaryParts.push(`RRSP ${formatCur(byAcc.rrsp)}`);

      list.push({
        id: 'early_depletion_start',
        age: earlyAge,
        year: getYear(earlyAge),
        title: `Early Account Depletion Begins (Age ${earlyAge})`,
        shortTitle: 'Early Depletion',
        category: 'wealth',
        icon: AlertTriangle,
        iconBg: 'bg-amber-500 text-white shadow-sm',
        iconColor: 'text-amber-600 dark:text-amber-400',
        pinBorderColor: 'border-amber-500',
        pinRingColor: 'ring-amber-300 dark:ring-amber-800',
        isWarning: true,
        tagline: `Starts ${yrsBeforeRetire} ${yrsBeforeRetire === 1 ? 'yr' : 'yrs'} before planned Age ${retirementAge} retirement`,
        description: `Household cash flow turns negative at Age ${earlyAge}, forcing early withdrawals from your selected buffer accounts (${bufferOrderLabels || 'none'}) across ${summary.earlyDepletionYearsCount || 1} working ${(summary.earlyDepletionYearsCount || 1) === 1 ? 'year' : 'years'} totaling ${formatCur(summary.totalEarlyDepletionDrawn || 0)}${drawnSummaryParts.length > 0 ? ` (${drawnSummaryParts.join(', ')})` : ''}.`,
        planningTakeaway: 'Review expenses, career income shocks, debt service, or your Cash Flow Buffer Account priority order under Strategy to protect compounding.'
      });
    }

    // 13C. Pre-Retirement Unfunded Cash Flow Shortfall (if buffers run dry before retirement)
    if (
      summary?.firstUnfundedCashflowAge !== undefined &&
      summary.firstUnfundedCashflowAge !== null &&
      summary.firstUnfundedCashflowAge < retirementAge &&
      summary.firstUnfundedCashflowAge !== summary.portfolioDepletionAge
    ) {
      const gapAge = summary.firstUnfundedCashflowAge;
      list.push({
        id: 'pre_ret_unfunded_gap',
        age: gapAge,
        year: getYear(gapAge),
        title: `Unfunded Cash Flow Shortfall (Age ${gapAge})`,
        shortTitle: 'Cash Shortfall',
        category: 'wealth',
        icon: AlertTriangle,
        iconBg: 'bg-rose-600 text-white shadow-sm',
        iconColor: 'text-rose-500',
        pinBorderColor: 'border-rose-600',
        pinRingColor: 'ring-rose-400 dark:ring-rose-800',
        isWarning: true,
        tagline: `Selected buffer accounts exhausted ${retirementAge - gapAge} yrs before retirement`,
        description: `At Age ${gapAge}, selected cash flow buffer accounts cannot cover the annual deficit, leaving an unfunded shortfall totaling ${formatCur(summary.totalUnfundedCashflowGap || 0)} across ${summary.unfundedCashflowYearsCount || 1} year(s).`,
        planningTakeaway: 'Lower fixed outflows, expand your enabled buffer accounts under Strategy, or increase liquid emergency reserves before this age.'
      });
    }

    // 14. Depletion Warning (if simulation runs out of liquid funds in retirement)
    if (summary?.portfolioDepletionAge && summary.portfolioDepletionAge <= lifeExpectancy) {
      list.push({
        id: 'portfolio_depletion',
        age: summary.portfolioDepletionAge,
        year: getYear(summary.portfolioDepletionAge),
        title: `Portfolio Depletion Risk (Age ${summary.portfolioDepletionAge})`,
        shortTitle: 'Depletion Alert',
        category: 'wealth',
        icon: AlertTriangle,
        iconBg: 'bg-rose-500 text-white shadow-sm',
        iconColor: 'text-rose-500',
        pinBorderColor: 'border-rose-600',
        pinRingColor: 'ring-rose-400 dark:ring-rose-800',
        isWarning: true,
        tagline: `Liquid assets exhausted ${lifeExpectancy - summary.portfolioDepletionAge} years before life expectancy`,
        description: `Under current spending and return assumptions, liquid accounts cannot fund retirement cash outflows starting at Age ${summary.portfolioDepletionAge} (unsold home equity cannot cover annual living costs). Only government pensions (CPP/OAS) remain.`,
        planningTakeaway: 'Modestly decreasing discretionary living spending, boosting pre-retirement savings, downsizing real estate, or delaying CPP can close this gap.'
      });
    }

    // 15. Simulation Horizon / Life Expectancy
    list.push({
      id: 'life_expectancy',
      age: lifeExpectancy,
      year: getYear(lifeExpectancy),
      title: `Plan Horizon & Estate Succession (Age ${lifeExpectancy})`,
      shortTitle: 'Estate Horizon',
      category: 'lifestyle',
      icon: CalendarClock,
      iconBg: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200',
      iconColor: 'text-slate-700 dark:text-slate-300',
      pinBorderColor: 'border-slate-600 dark:border-slate-400',
      pinRingColor: 'ring-slate-300 dark:ring-slate-700',
      tagline: 'Terminal estate deemed disposition under CRA §70(5)',
      description: `Target simulation life expectancy. Estate succession, probate fees, and final terminal return taxation occur here, distributing remaining net worth to chosen heirs and charities.`,
      craStatutoryRule: 'CRA Section 70(5) deems all capital property disposed of at fair market value immediately prior to death. Spousal rollovers defer tax (s.70(6)).',
      planningTakeaway: 'Review beneficiary designations on RRSP/TFSA to ensure assets bypass probate and avoid administrative executor delays.'
    });

    // Deduplicate any accidental duplicate ids and sort by age ascending
    const unique = Array.from(new Map(list.map((m) => [m.id, m])).values());
    unique.sort((a, b) => a.age - b.age);
    return unique;
  }, [inputs, summary, yearlyResults, currentAge, retirementAge, lifeExpectancy, startYear]);

  // Filtered milestones based on active category tab
  const filteredMilestones = useMemo(() => {
    if (activeCategory === 'all') return allMilestones;
    if (activeCategory === 'pension') {
      return allMilestones.filter((m) => m.category === 'pension');
    }
    if (activeCategory === 'cra_tax') {
      return allMilestones.filter((m) => m.category === 'cra_tax');
    }
    if (activeCategory === 'wealth') {
      return allMilestones.filter((m) => m.category === 'wealth' || m.category === 'career');
    }
    if (activeCategory === 'lifestyle') {
      return allMilestones.filter((m) => m.category === 'lifestyle');
    }
    return allMilestones;
  }, [allMilestones, activeCategory]);

  // Group milestones that fall on the exact same age for the timeline track
  const groupedMilestonesByAge = useMemo(() => {
    const groups: { [age: number]: TimelineMilestone[] } = {};
    filteredMilestones.forEach((m) => {
      if (!groups[m.age]) groups[m.age] = [];
      groups[m.age].push(m);
    });
    return groups;
  }, [filteredMilestones]);

  // Close open popup if its age is filtered out when switching category tabs
  useEffect(() => {
    if (openPopupAge !== null && !groupedMilestonesByAge[openPopupAge]) {
      setOpenPopupAge(null);
    }
  }, [groupedMilestonesByAge, openPopupAge]);

  // Close popup on Escape key or click/tap outside popup & pin triggers
  useEffect(() => {
    if (openPopupAge === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopupAge(null);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popupRef.current && popupRef.current.contains(target)) return;
      const activePinEl = pinRefs.current[openPopupAge];
      if (activePinEl && activePinEl.contains(target)) return;
      const clickedAnotherPin = Object.values(pinRefs.current).some(
        (el) => el && el.contains(target)
      );
      if (!clickedAnotherPin) {
        setOpenPopupAge(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [openPopupAge]);

  // Measure actual timeline track pixel width across screen resolutions so pin anti-collision adapts dynamically
  useLayoutEffect(() => {
    const el = pinsTrackRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0) {
        setTrackWidthPx((prev) => (Math.abs(prev - nextWidth) > 1 ? nextWidth : prev));
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Calculate percentage along track (0% to 100%)
  const getPercentPosition = useCallback(
    (age: number) => {
      const clamped = Math.max(currentAge, Math.min(lifeExpectancy, age));
      return ((clamped - currentAge) / totalYears) * 100;
    },
    [currentAge, lifeExpectancy, totalYears]
  );

  const retirementPercent = getPercentPosition(retirementAge);

  // Pixel-based greedy multi-lane interval packing for milestone pins.
  // Guarantees zero horizontal or vertical overlap between adjacent pin icons, count badges, and Age labels
  // across mobile portrait (~320px), landscape/tablet, and wide desktop resolutions.
  const { pinLayouts, trackHeightPx, maxLane } = useMemo(() => {
    const sortedAges = Object.keys(groupedMilestonesByAge)
      .map(Number)
      .sort((a, b) => a - b);

    const isCompactViewport = trackWidthPx < 480;
    const edgeMarginPx = isCompactViewport ? 24 : 28;
    const minHorizontalSpacingPx = isCompactViewport ? 58 : 70;
    const baseTopOffsetPx = 10;
    const laneHeightPx = isCompactViewport ? 60 : 66;
    const pinBlockHeightPx = isCompactViewport ? 54 : 58;

    const layouts: Record<number, { leftPx: number; lane: number; topPx: number }> = {};
    const laneLastCenterX: number[] = [];
    let highestLane = 0;

    sortedAges.forEach((age) => {
      const pct = getPercentPosition(age);
      const rawX = (pct / 100) * trackWidthPx;
      const safeLeftPx = Math.max(
        edgeMarginPx,
        Math.min(Math.max(edgeMarginPx, trackWidthPx - edgeMarginPx), rawX)
      );

      let assignedLane = laneLastCenterX.findIndex(
        (lastX) => safeLeftPx - lastX >= minHorizontalSpacingPx
      );

      if (assignedLane === -1) {
        assignedLane = laneLastCenterX.length;
        laneLastCenterX.push(safeLeftPx);
      } else {
        laneLastCenterX[assignedLane] = safeLeftPx;
      }

      if (assignedLane > highestLane) {
        highestLane = assignedLane;
      }

      layouts[age] = {
        leftPx: safeLeftPx,
        lane: assignedLane,
        topPx: baseTopOffsetPx + assignedLane * laneHeightPx
      };
    });

    const totalHeight =
      sortedAges.length > 0
        ? baseTopOffsetPx + highestLane * laneHeightPx + pinBlockHeightPx + 8
        : 68;

    return {
      pinLayouts: layouts,
      trackHeightPx: totalHeight,
      maxLane: highestLane
    };
  }, [groupedMilestonesByAge, getPercentPosition, trackWidthPx]);

  // Dynamically compute and clamp popup position against both container and viewport edges
  const computePopupPosition = useCallback(() => {
    if (openPopupAge === null) {
      setPopupLayout(null);
      return;
    }
    const containerEl = timelineSectionRef.current;
    const pinEl = pinRefs.current[openPopupAge];
    if (!containerEl || !pinEl) return;

    const containerRect = containerEl.getBoundingClientRect();
    const pinRect = pinEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const edgePadding = 12;

    const maxAllowedWidth = Math.max(240, viewportWidth - edgePadding * 2);
    const width = Math.min(384, maxAllowedWidth);

    const pinCenterX = pinRect.left + pinRect.width / 2;
    const idealViewportLeft = pinCenterX - width / 2;

    const containerSafeLeft = Math.max(edgePadding, containerRect.left + 4);
    const containerSafeRight = Math.min(viewportWidth - edgePadding, containerRect.right - 4);

    let minLeft = edgePadding;
    let maxLeft = viewportWidth - edgePadding - width;
    if (containerSafeRight - containerSafeLeft >= width) {
      minLeft = containerSafeLeft;
      maxLeft = containerSafeRight - width;
    }

    const clampedViewportLeft = Math.max(minLeft, Math.min(maxLeft, idealViewportLeft));
    const relativeLeft = clampedViewportLeft - containerRect.left;
    const arrowLeft = Math.max(18, Math.min(width - 18, pinCenterX - clampedViewportLeft));

    const measuredHeight = popupRef.current?.offsetHeight || 280;
    const gap = 10;
    const spaceBelow = viewportHeight - pinRect.bottom - edgePadding - gap;
    const spaceAbove = pinRect.top - edgePadding - gap;
    const placement: 'bottom' | 'top' =
      spaceBelow < measuredHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

    const idealViewportTop =
      placement === 'bottom'
        ? pinRect.bottom + gap
        : pinRect.top - measuredHeight - gap;
    const minViewportTop = edgePadding;
    const maxViewportTop = Math.max(edgePadding, viewportHeight - edgePadding - measuredHeight);
    const clampedViewportTop = Math.max(minViewportTop, Math.min(maxViewportTop, idealViewportTop));
    const top = clampedViewportTop - containerRect.top;

    setPopupLayout({
      left: relativeLeft,
      top,
      width,
      arrowLeft,
      placement
    });
  }, [openPopupAge]);

  useLayoutEffect(() => {
    computePopupPosition();
  }, [computePopupPosition, filteredMilestones, maxLane, trackWidthPx]);

  useEffect(() => {
    if (openPopupAge === null) return;
    window.addEventListener('resize', computePopupPosition);
    window.addEventListener('scroll', computePopupPosition, { passive: true });
    return () => {
      window.removeEventListener('resize', computePopupPosition);
      window.removeEventListener('scroll', computePopupPosition);
    };
  }, [openPopupAge, computePopupPosition]);

  const openMilestonesAtAge = openPopupAge !== null ? groupedMilestonesByAge[openPopupAge] || [] : [];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6 transition-colors duration-200">
      {/* 1. Header Bar: Title, Context Metrics, Category Segmented Control */}
      <div
        className={`flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 ${
          isCollapsed ? '' : 'pb-5 border-b border-slate-100 dark:border-slate-800'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 rounded-xl border border-indigo-100/60 dark:border-indigo-800/60 shadow-xs shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2 flex-wrap">
                <span>Interactive Retirement Roadmap &amp; Milestones</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                  {allMilestones.length} Key Milestones
                </span>
              </h3>
              {/* Clean unboxed metadata with subtle typographic separators */}
              <div className="flex items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                <span>Simulation Span: Age {currentAge} ({startYear}) – Age {lifeExpectancy} ({endYear})</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{totalYears} Years Modeled</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-medium">{workingYears} Yrs Working</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{retirementYears} Yrs Retirement</span>
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Buttons & Collapse Toggle */}
        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto xl:shrink-0 justify-between xl:justify-end">
          {!isCollapsed && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-2.5 sm:px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                All Milestones
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('pension')}
                className={`px-2.5 sm:px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === 'pension'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Govt &amp; Pensions
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('cra_tax')}
                className={`px-2.5 sm:px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === 'cra_tax'
                    ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-400 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                CRA &amp; Tax Rules
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('wealth')}
                className={`px-2.5 sm:px-3 py-1.5 font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === 'wealth'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Wealth &amp; Freedom
              </button>
            </div>
          )}

          <SectionCollapseButton
            isCollapsed={isCollapsed}
            onToggle={() => toggleSectionCollapse('milestoneTimeline')}
            sectionLabel="Interactive Retirement Roadmap & Milestones"
          />
        </div>
      </div>

      {!isCollapsed && (
        <>

      {/* 2. Visual Horizontal Interactive Progress Bar & Phase Segments + Anchored Age Popups */}
      <div ref={timelineSectionRef} className="relative pt-6 pb-2">
        {/* Phase Track Labels */}
        <div className="flex items-center justify-between text-xs font-medium pb-2 px-1 gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
            <span className="text-slate-700 dark:text-slate-300 font-semibold">
              Working & Accumulation Phase
            </span>
            <span className="text-slate-400 dark:text-slate-500">({workingYears} years · Age {currentAge} to {retirementAge})</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
            <span className="text-slate-700 dark:text-slate-300 font-semibold">
              Retirement Decumulation Phase
            </span>
            <span className="text-slate-400 dark:text-slate-500">({retirementYears} years · Age {retirementAge} to {lifeExpectancy})</span>
          </div>
        </div>

        {/* Dual Segmented Lifecycle Track */}
        <div className="relative w-full h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex border border-slate-200 dark:border-slate-700 shadow-inner">
          {/* Working Phase Segment */}
          <div
            style={{ width: `${retirementPercent}%` }}
            className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-300 relative"
          />
          {/* Retirement Phase Segment */}
          <div
            style={{ width: `${100 - retirementPercent}%` }}
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300 relative"
          />
        </div>

        {/* Age Axis Scale (Ticks every 5 or 10 years) */}
        <div className="relative w-full h-5 mt-1 select-none">
          {Array.from({ length: Math.floor(totalYears / 5) + 1 }).map((_, i) => {
            const ageTick = currentAge + i * 5;
            if (ageTick > lifeExpectancy) return null;
            const pct = getPercentPosition(ageTick);
            const isRetireTick = ageTick === retirementAge;

            return (
              <div
                key={ageTick}
                style={{ left: `${pct}%` }}
                className="absolute -translate-x-1/2 flex flex-col items-center"
              >
                <div
                  className={`w-0.5 ${
                    isRetireTick ? 'h-2.5 bg-amber-500 font-bold' : 'h-1.5 bg-slate-300 dark:bg-slate-600'
                  }`}
                />
                <span
                  className={`text-[10px] mt-0.5 ${
                    isRetireTick
                      ? 'text-amber-600 dark:text-amber-400 font-bold'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {ageTick}
                </span>
              </div>
            );
          })}
        </div>

        {/* Milestone Interactive Pin Nodes Placed on Timeline */}
        <div
          ref={pinsTrackRef}
          style={{ height: `${trackHeightPx}px` }}
          className="relative w-full mt-2 transition-[height] duration-300"
        >
          {Object.entries(groupedMilestonesByAge).map(([ageStr, milestonesAtAge]) => {
            const age = Number(ageStr);
            const layout = pinLayouts[age] || {
              leftPx: (getPercentPosition(age) / 100) * trackWidthPx,
              lane: 0,
              topPx: 10
            };
            const isPopupOpenForAge = openPopupAge === age;
            const primaryMilestone = milestonesAtAge[0];
            const isRetirement = milestonesAtAge.some((m) => m.isKeyTurningPoint);
            const isWarning = milestonesAtAge.some((m) => m.isWarning);
            const IconComponent = primaryMilestone.icon;

            const stalkColorClass = isPopupOpenForAge
              ? 'bg-indigo-600 dark:bg-indigo-400'
              : isRetirement
              ? 'bg-amber-500/80 dark:bg-amber-400/80'
              : isWarning
              ? 'bg-rose-500/80 dark:bg-rose-400/80'
              : 'bg-slate-300 dark:bg-slate-600';

            return (
              <React.Fragment key={age}>
                {/* Connecting Vertical Stalk Rendered Below Pin Layer So It Never Cuts Over Upper-Lane Pins */}
                <div
                  aria-hidden="true"
                  style={{
                    left: `${layout.leftPx}px`,
                    top: 0,
                    height: `${layout.topPx}px`
                  }}
                  className={`absolute -translate-x-1/2 w-[1.5px] pointer-events-none z-0 transition-all duration-200 ${stalkColorClass}`}
                >
                  <span
                    className={`absolute -top-[2px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${stalkColorClass}`}
                  />
                </div>

                {/* Clickable Pin + Age Label Node in Non-Overlapping Lane */}
                <div
                  ref={(el) => {
                    pinRefs.current[age] = el;
                  }}
                  style={{
                    left: `${layout.leftPx}px`,
                    top: `${layout.topPx}px`
                  }}
                  className={`absolute -translate-x-1/2 flex flex-col items-center group transition-all duration-200 ${
                    isPopupOpenForAge ? 'z-30' : 'z-10 hover:z-20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenPopupAge((prev) => (prev === age ? null : age))}
                    aria-expanded={isPopupOpenForAge}
                    aria-haspopup="dialog"
                    aria-label={`Age ${age} milestones: ${milestonesAtAge.map((m) => m.title).join(', ')}. Click to ${isPopupOpenForAge ? 'hide' : 'view'} details.`}
                    className="flex flex-col items-center cursor-pointer focus:outline-none"
                  >
                    {/* Pin Head */}
                    <span
                      className={`relative flex items-center justify-center rounded-xl p-1 sm:p-1.5 transition-all shadow-xs ${
                        isPopupOpenForAge
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-200 dark:ring-indigo-900/60 scale-110'
                          : isRetirement
                          ? 'bg-amber-500 text-white ring-2 ring-amber-200 dark:ring-amber-900/60 group-hover:scale-105'
                          : isWarning
                          ? 'bg-rose-500 text-white ring-2 ring-rose-200 dark:ring-rose-900/60 group-hover:scale-105'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 group-hover:border-indigo-500 dark:group-hover:border-indigo-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 group-hover:scale-105'
                      }`}
                    >
                      <IconComponent className="w-3.5 h-3.5" />

                      {/* Multi-milestone badge counter if >=2 events at this age */}
                      {milestonesAtAge.length > 1 && (
                        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[9px] font-bold flex items-center justify-center border border-white dark:border-slate-900">
                          {milestonesAtAge.length}
                        </span>
                      )}
                    </span>

                    {/* Anti-collision Clickable Age Pill */}
                    <span
                      className={`text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-2xs whitespace-nowrap transition-all border mt-1 select-none ${
                        isPopupOpenForAge
                          ? 'text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950 border-indigo-400 dark:border-indigo-500 ring-2 ring-indigo-300/40 dark:ring-indigo-500/30'
                          : isRetirement
                          ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 group-hover:border-amber-400'
                          : isWarning
                          ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 group-hover:border-rose-400'
                          : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 group-hover:border-indigo-400 dark:group-hover:border-indigo-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-300'
                      }`}
                    >
                      Age {age}
                    </span>
                  </button>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Edge-Aware Interactive Milestone Detail Tooltip Popup */}
        {openPopupAge !== null && openMilestonesAtAge.length > 0 && (
          <div
            ref={popupRef}
            role="dialog"
            aria-label={`Milestones at Age ${openPopupAge}`}
            style={{
              left: popupLayout ? `${popupLayout.left}px` : '0px',
              top: popupLayout ? `${popupLayout.top}px` : '100%',
              width: popupLayout
                ? `${popupLayout.width}px`
                : `${typeof window !== 'undefined' ? Math.min(384, Math.max(240, window.innerWidth - 24)) : 360}px`,
              visibility: popupLayout ? 'visible' : 'hidden'
            }}
            className="absolute z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/90 shadow-xl dark:shadow-2xl ring-1 ring-slate-900/5 dark:ring-white/10 text-left animate-in fade-in duration-150"
          >
            {/* Dynamic Pointer Caret Aligned to Clicked Age Pin */}
            {popupLayout && (
              <span
                aria-hidden="true"
                style={{ left: `${popupLayout.arrowLeft}px` }}
                className={`absolute w-3 h-3 -translate-x-1/2 rotate-45 border-slate-200 dark:border-slate-700/90 ${
                  popupLayout.placement === 'bottom'
                    ? '-top-1.5 border-t border-l bg-slate-50 dark:bg-slate-800'
                    : '-bottom-1.5 border-b border-r bg-white dark:bg-slate-900'
                }`}
              />
            )}

            {/* Popup Header */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800 rounded-t-2xl">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-50">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Age {openPopupAge} ({openMilestonesAtAge[0].year})</span>
                </span>
                {(() => {
                  const yearsUntil = openPopupAge - currentAge;
                  return (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                        yearsUntil === 0
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : yearsUntil > 0
                          ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {yearsUntil === 0 ? 'Today' : yearsUntil > 0 ? `In ${yearsUntil} yrs` : `${Math.abs(yearsUntil)} yrs ago`}
                    </span>
                  );
                })()}
                {openMilestonesAtAge.length > 1 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">
                    {openMilestonesAtAge.length} events
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOpenPopupAge(null)}
                aria-label="Close milestone popup"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Popup Body: Scrollable list of milestone details at this age */}
            <div className="p-4 flex flex-col gap-3.5 max-h-[min(60vh,380px)] overflow-y-auto">
              {openMilestonesAtAge.map((m, idx) => {
                const MIcon = m.icon;
                return (
                  <div
                    key={m.id}
                    className={idx > 0 ? 'pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1.5' : 'flex flex-col gap-1.5'}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${m.iconBg}`}>
                        <MIcon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 leading-snug">
                          {m.title}
                        </h4>
                        <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5 leading-snug">
                          {m.tagline}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {m.description}
                    </p>

                    {m.craStatutoryRule && (
                      <div className="p-2 rounded-lg bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/50 text-[10.5px] text-purple-900 dark:text-purple-200 leading-snug">
                        <strong className="font-bold">CRA Rule: </strong>
                        {m.craStatutoryRule}
                      </div>
                    )}

                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                      <strong className="text-slate-800 dark:text-slate-100 font-semibold">Planning Note: </strong>
                      {m.planningTakeaway}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Cash Flow Health & Early Account Depletion Monitor */}
      {summary && (
        <RoadmapCashflowHealthMonitor
          inputs={inputs}
          summary={summary}
          yearlyResults={yearlyResults}
          onInspectAge={(age) => {
            setActiveCategory('all');
            setOpenPopupAge(age);
          }}
        />
      )}

      {/* Subtle Interactive Discovery Hint */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
        <span className="inline-flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>Click any age on the timeline above to inspect milestone details.</span>
        </span>
        <span className="font-mono text-[10.5px] text-slate-400 dark:text-slate-500">
          {filteredMilestones.length} {filteredMilestones.length === 1 ? 'milestone' : 'milestones'} displayed
        </span>
      </div>
        </>
      )}
    </div>
  );
});

RetirementMilestoneTimeline.displayName = 'RetirementMilestoneTimeline';
