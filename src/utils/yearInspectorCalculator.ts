import {
  CanadianProvince,
  RetirementInputs,
  YearSimulationResult
} from '../types/retirement';
import {
  DEFAULT_TAX_YEAR_CONFIG,
  TaxBracket,
  getRrifMinimumRate
} from './canadianTax';
import { getCalendarYearForSimYear } from './dateOfBirth';

export interface TaxBracketSlice {
  index: number;
  lower: number;
  upper: number | null; // null for top open-ended bracket
  rate: number; // decimal e.g. 0.15
  incomeInBracket: number;
  taxInBracket: number;
  fillPercent: number; // 0-100
  isCurrentTopBracket: boolean;
}

export interface TaxCreditItem {
  id: string;
  label: string;
  baseAmount: number;
  creditValue: number;
  detail: string;
}

export interface CashFlowLineItem {
  id: string;
  label: string;
  amount: number;
  category: 'earned' | 'pension' | 'withdrawal' | 'event' | 'living' | 'housing' | 'debt' | 'savings' | 'tax';
  note?: string;
  subItems?: { label: string; amount: number; note?: string }[];
}

export interface YearMilestoneJump {
  age: number;
  label: string;
  tag: 'today' | 'retire' | 'cpp' | 'oas' | 'rrif' | 'peak_tax' | 'clawback' | 'meltdown';
}

export interface YearInspectorBreakdown {
  age: number;
  calendarYear: number;
  simYear: number;
  isRetired: boolean;
  isPartialYear: boolean;
  yearFraction: number;
  daysRemainingInYear: number;
  province: CanadianProvince;
  provinceName: string;
  isCouple: boolean;
  spouseAge?: number;

  // Headline KPIs
  grossInflow: number;
  totalOutflowExTax: number;
  totalTaxPaid: number;
  effectiveTaxRate: number; // 0-1
  marginalTaxRate: number; // 0-1
  netSpendableCashflow: number;
  netCashFlowPosition: number;
  cashflowGap: number;
  endOfYearNetWorth: number;
  liquidPortfolioEnd: number;

  // Cash-Flow Reconciliation
  inflowItems: CashFlowLineItem[];
  outflowItems: CashFlowLineItem[];
  employerMatchBenefit: number;
  outOfPocketContributions: number;
  totalContributionsAllSources: number;
  deficitBufferDrawTotal: number;
  discretionaryScaleFactor: number;

  // Canadian Tax Waterfall
  taxableIncomeHousehold: number;
  taxableIncomeForBrackets: number;
  bracketFilingBasisNote: string | null;
  federalBrackets: TaxBracketSlice[];
  provincialBrackets: TaxBracketSlice[];
  federalTaxBeforeCredits: number;
  provincialTaxBeforeCredits: number;
  credits: TaxCreditItem[];
  ontarioHealthPremium: number;
  quebecAbatementSavings: number;
  primaryTaxPaid: number;
  spouseTaxPaid: number;
  nextFederalBracketAt: number | null;
  headroomToNextFederalBracket: number | null;
  nextFederalBracketRate: number | null;
  nextProvincialBracketAt: number | null;
  headroomToNextProvincialBracket: number | null;
  nextProvincialBracketRate: number | null;

  // OAS Recovery Tax (Clawback)
  oasGross: number;
  oasClawback: number;
  oasNet: number;
  oasClawbackThresholdNominal: number;
  oasHeadroomBeforeClawback: number;
  oasExcessAboveThreshold: number;
  oasClawbackFillPercent: number;
  isOasAge75BoostActive: boolean;

  // RRIF & Meltdown Compliance
  isRrifMandatory: boolean;
  rrifMinimumRate: number;
  rrifMinimumRequired: number;
  rrifActualWithdrawn: number;
  isRrspMeltdownActive: boolean;
  rrspMeltdownDrawdown: number;

  // End-of-Year Balance Sheet Snapshot
  balances: {
    rrspOrRrif: number;
    tfsa: number;
    fhsa: number;
    nonReg: number;
    homeEquity: number;
    remainingDebt: number;
    totalNetWorth: number;
  };
  notes: string[];
}

function sliceProgressiveBrackets(
  annualTaxableIncome: number,
  brackets: TaxBracket[],
  prorationFactor: number
): {
  slices: TaxBracketSlice[];
  grossTaxBeforeCredits: number;
  nextBracketThreshold: number | null;
  headroomToNext: number | null;
  nextBracketRate: number | null;
} {
  let grossTaxAnnual = 0;
  let activeTopIndex = -1;
  let nextBracketThreshold: number | null = null;
  let headroomToNext: number | null = null;
  let nextBracketRate: number | null = null;

  const slices: TaxBracketSlice[] = brackets.map((bracket, i) => {
    const lower = bracket.threshold;
    const next = brackets[i + 1];
    const upper = next ? next.threshold : null;
    const width = upper !== null ? Math.max(1, upper - lower) : null;

    let incomeInBracket = 0;
    if (annualTaxableIncome > lower) {
      incomeInBracket =
        upper !== null
          ? Math.min(annualTaxableIncome, upper) - lower
          : annualTaxableIncome - lower;
      activeTopIndex = i;
    }

    const taxAnnual = incomeInBracket * bracket.rate;
    grossTaxAnnual += taxAnnual;

    let fillPercent = 0;
    if (incomeInBracket > 0) {
      if (width !== null) {
        fillPercent = Math.min(100, (incomeInBracket / width) * 100);
      } else {
        // Open-ended top bracket: scale smoothly against $100k reference span
        fillPercent = Math.min(100, Math.max(15, (incomeInBracket / 100000) * 100));
      }
    }

    return {
      index: i,
      lower,
      upper,
      rate: bracket.rate,
      incomeInBracket: incomeInBracket * prorationFactor,
      taxInBracket: taxAnnual * prorationFactor,
      fillPercent,
      isCurrentTopBracket: false
    };
  });

  if (activeTopIndex >= 0 && slices[activeTopIndex]) {
    slices[activeTopIndex].isCurrentTopBracket = true;
    const nextBracket = brackets[activeTopIndex + 1];
    if (nextBracket) {
      nextBracketThreshold = nextBracket.threshold;
      headroomToNext = Math.max(0, nextBracket.threshold - annualTaxableIncome);
      nextBracketRate = nextBracket.rate;
    }
  } else if (brackets.length > 1) {
    nextBracketThreshold = brackets[1].threshold;
    headroomToNext = Math.max(0, brackets[1].threshold - annualTaxableIncome);
    nextBracketRate = brackets[1].rate;
  }

  return {
    slices,
    grossTaxBeforeCredits: grossTaxAnnual * prorationFactor,
    nextBracketThreshold,
    headroomToNext,
    nextBracketRate
  };
}

export function buildYearMilestoneJumps(
  yearlyResults: YearSimulationResult[],
  inputs: RetirementInputs
): YearMilestoneJump[] {
  if (!yearlyResults || yearlyResults.length === 0) return [];

  const jumps: YearMilestoneJump[] = [];
  const seenAges = new Set<number>();

  const pushIfPresent = (age: number | undefined | null, label: string, tag: YearMilestoneJump['tag']) => {
    if (age === undefined || age === null) return;
    if (seenAges.has(age)) return;
    if (!yearlyResults.some((r) => r.age === age)) return;
    seenAges.add(age);
    jumps.push({ age, label, tag });
  };

  pushIfPresent(yearlyResults[0].age, `Today (${yearlyResults[0].age})`, 'today');
  pushIfPresent(inputs.retirementAge, `Retire (${inputs.retirementAge})`, 'retire');

  if (inputs.cppStartAge && inputs.cppStartAge !== inputs.retirementAge) {
    pushIfPresent(inputs.cppStartAge, `CPP (${inputs.cppStartAge})`, 'cpp');
  }
  if (inputs.oasStartAge && inputs.oasStartAge !== inputs.retirementAge && inputs.oasStartAge !== inputs.cppStartAge) {
    pushIfPresent(inputs.oasStartAge, `OAS (${inputs.oasStartAge})`, 'oas');
  }

  const firstMeltdown = yearlyResults.find((r) => r.isRrspMeltdownStartMilestone || r.isRrspMeltdownActive);
  if (firstMeltdown) {
    pushIfPresent(firstMeltdown.age, `Meltdown (${firstMeltdown.age})`, 'meltdown');
  }

  pushIfPresent(72, 'RRIF Min (72)', 'rrif');

  const firstClawback = yearlyResults.find((r) => (r.oasClawback || 0) > 10);
  if (firstClawback) {
    pushIfPresent(firstClawback.age, `OAS Clawback (${firstClawback.age})`, 'clawback');
  }

  const retiredYears = yearlyResults.filter((r) => r.isRetired);
  const peakTaxPool = retiredYears.length > 0 ? retiredYears : yearlyResults;
  const peakTaxRow = peakTaxPool.reduce<YearSimulationResult | null>(
    (best, row) => (!best || (row.totalTaxPaid || 0) > (best.totalTaxPaid || 0) ? row : best),
    null
  );
  if (peakTaxRow && (peakTaxRow.totalTaxPaid || 0) > 0) {
    pushIfPresent(peakTaxRow.age, `Peak Tax (${peakTaxRow.age})`, 'peak_tax');
  }

  return jumps.slice(0, 7);
}

export function computeYearInspectorBreakdown(
  row: YearSimulationResult,
  inputs: RetirementInputs
): YearInspectorBreakdown {
  const config = DEFAULT_TAX_YEAR_CONFIG;
  const province = inputs.province || 'ON';
  const provConfig = config.provincial[province] || config.provincial.ON;
  const fedConfig = config.federal;

  const calendarYear = row.calendarYear ?? getCalendarYearForSimYear(row.year);
  const yearFraction = row.yearFraction !== undefined && row.yearFraction > 0 ? row.yearFraction : 1;
  const isPartialYear = Boolean(row.isPartialYear && yearFraction < 0.999);
  const daysRemainingInYear = row.daysRemainingInYear ?? (isPartialYear ? Math.round(yearFraction * 365) : 365);

  // Inflation factor relative to Year 1 for indexing statutory thresholds
  const inflationRate = (inputs.inflationRate ?? 2.1) / 100;
  const yearsElapsed = Math.max(0, row.year - 1);
  const inflationFactor = Math.pow(1 + inflationRate, yearsElapsed);

  // Cash flow inflows
  const earnedIncome = row.employmentIncome || 0;
  const cppIncome = row.cppIncome || 0;
  const oasNet = row.oasNetIncome || 0;
  const oasGross = row.oasGrossIncome || 0;
  const oasClawback = row.oasClawback || 0;
  const rrspDraw = (row.rrspWithdrawal || 0) + (row.rrifWithdrawal || 0);
  const tfsaDraw = row.tfsaWithdrawal || 0;
  const nonRegDraw = row.nonRegWithdrawal || 0;
  const totalWithdrawals = row.totalWithdrawals || (rrspDraw + tfsaDraw + nonRegDraw);
  const lifeEventInflow = row.lifeEventInflow || 0;
  const homeSaleProceeds = row.homeSaleProceeds || 0;

  const inflowItems: CashFlowLineItem[] = [];
  if (earnedIncome > 0.5) {
    const primaryEarned = row.isCouple
      ? Math.max(0, earnedIncome - (row.spouseEmploymentIncome || 0))
      : earnedIncome;
    const spouseEarned = row.isCouple ? (row.spouseEmploymentIncome || 0) : 0;
    inflowItems.push({
      id: 'earned',
      label: 'Employment & Earned Income',
      amount: earnedIncome,
      category: 'earned',
      subItems:
        row.isCouple && spouseEarned > 0
          ? [
              { label: inputs.userName?.trim() || 'Primary', amount: primaryEarned },
              { label: inputs.spouse?.name?.trim() || 'Spouse', amount: spouseEarned }
            ]
          : undefined
    });
  }

  if (cppIncome + oasNet > 0.5) {
    const subItems: { label: string; amount: number; note?: string }[] = [];
    if (cppIncome > 0.5) subItems.push({ label: 'Canada Pension Plan (CPP)', amount: cppIncome });
    if (oasGross > 0.5) {
      subItems.push({
        label: 'Old Age Security (Net OAS)',
        amount: oasNet,
        note: oasClawback > 1 ? `Gross $${Math.round(oasGross).toLocaleString()} − $${Math.round(oasClawback).toLocaleString()} clawback` : undefined
      });
    }
    inflowItems.push({
      id: 'pensions',
      label: 'Government Pensions (CPP & OAS)',
      amount: cppIncome + oasNet,
      category: 'pension',
      subItems
    });
  }

  if (totalWithdrawals > 0.5) {
    const subItems: { label: string; amount: number; note?: string }[] = [];
    if (rrspDraw > 0.5) {
      subItems.push({
        label: row.age >= 72 ? 'RRIF Drawdown (Taxable)' : 'RRSP Drawdown (Taxable)',
        amount: rrspDraw,
        note: row.isRrspMeltdownActive ? 'Includes strategic RRSP meltdown' : undefined
      });
    }
    if (tfsaDraw > 0.5) {
      subItems.push({ label: 'TFSA Drawdown', amount: tfsaDraw, note: '100% tax-free' });
    }
    if (nonRegDraw > 0.5) {
      subItems.push({ label: 'Non-Registered Drawdown', amount: nonRegDraw, note: '50% capital gains inclusion' });
    }
    inflowItems.push({
      id: 'withdrawals',
      label: 'Portfolio Withdrawals',
      amount: totalWithdrawals,
      category: 'withdrawal',
      note: (row.deficitBufferDrawTotal || 0) > 1 ? 'Includes cash-flow deficit buffer draw' : undefined,
      subItems
    });
  }

  if (lifeEventInflow > 0.5 || homeSaleProceeds > 0.5) {
    const subItems: { label: string; amount: number }[] = [];
    if (lifeEventInflow > 0.5) {
      subItems.push({
        label: row.lifeEventNames?.length ? row.lifeEventNames.join(', ') : 'Life Event Windfall',
        amount: lifeEventInflow
      });
    }
    if (homeSaleProceeds > 0.5) {
      subItems.push({ label: 'Net Home Sale Proceeds', amount: homeSaleProceeds });
    }
    inflowItems.push({
      id: 'events_in',
      label: 'One-Time Windfalls & Property Sale',
      amount: lifeEventInflow + homeSaleProceeds,
      category: 'event',
      subItems
    });
  }

  const grossInflow = earnedIncome + cppIncome + oasNet + totalWithdrawals + lifeEventInflow;

  // Cash flow outflows
  const rentMortgage = row.rentOrMortgagePayment ?? 0;
  const livingExpenses = row.livingExpensesNominal ?? Math.max(0, (row.targetSpendingNominal || 0) - rentMortgage);
  const debtPayment = row.debtPayment || 0;
  const lifeEventOutflow = row.lifeEventOutflow || 0;
  const rrspContrib = row.rrspContribution || 0;
  const tfsaContrib = row.tfsaContribution || 0;
  const fhsaContrib = row.fhsaContribution || 0;
  const nonRegContrib = row.nonRegContribution || 0;
  const totalContributionsAllSources = rrspContrib + tfsaContrib + fhsaContrib + nonRegContrib;
  const employerMatchBenefit = row.employerMatchContribution || 0;
  const outOfPocketContributions =
    row.outOfPocketContributions !== undefined
      ? row.outOfPocketContributions
      : Math.max(0, totalContributionsAllSources - employerMatchBenefit);
  const totalTaxPaid = row.totalTaxPaid || 0;

  const outflowItems: CashFlowLineItem[] = [];
  if (livingExpenses > 0.5) {
    const discrScaled =
      !row.isRetired &&
      row.discretionaryScaleFactor !== undefined &&
      row.discretionaryScaleFactor < 0.99;
    outflowItems.push({
      id: 'living',
      label: 'Core Living Expenses',
      amount: livingExpenses,
      category: 'living',
      note: discrScaled
        ? `Discretionary spending auto-scaled to ${Math.round(row.discretionaryScaleFactor! * 100)}%`
        : undefined
    });
  }

  if (rentMortgage > 0.5) {
    outflowItems.push({
      id: 'housing',
      label: row.housingCostType === 'mortgage' ? 'Mortgage Payments' : 'Residential Rent',
      amount: rentMortgage,
      category: 'housing'
    });
  }

  if (debtPayment > 0.5) {
    outflowItems.push({
      id: 'debt',
      label: 'Consumer Debt Service',
      amount: debtPayment,
      category: 'debt',
      note:
        (row.debtInterestPaid || 0) > 0
          ? `Principal $${Math.round(row.debtPrincipalPaid || 0).toLocaleString()} · Interest $${Math.round(row.debtInterestPaid || 0).toLocaleString()}`
          : undefined
    });
  }

  if (lifeEventOutflow > 0.5) {
    outflowItems.push({
      id: 'events_out',
      label: 'Planned Life Event Outflows',
      amount: lifeEventOutflow,
      category: 'event',
      note: row.lifeEventNames?.length ? row.lifeEventNames.join(', ') : undefined
    });
  }

  if (outOfPocketContributions > 0.5 || employerMatchBenefit > 0.5) {
    const subItems: { label: string; amount: number; note?: string }[] = [];
    const employeeRrsp = Math.max(0, rrspContrib - employerMatchBenefit);
    if (employeeRrsp > 0.5) {
      subItems.push({ label: 'RRSP (Personal Contribution)', amount: employeeRrsp, note: 'Tax-deductible' });
    }
    if (employerMatchBenefit > 0.5) {
      subItems.push({
        label: 'Employer RRSP Match (Non-Cash)',
        amount: employerMatchBenefit,
        note: 'Paid by employer; counts toward RRSP room'
      });
    }
    if (tfsaContrib > 0.5) subItems.push({ label: 'TFSA Contribution', amount: tfsaContrib });
    if (fhsaContrib > 0.5) subItems.push({ label: 'FHSA Contribution', amount: fhsaContrib, note: 'Tax-deductible' });
    if (nonRegContrib > 0.5) subItems.push({ label: 'Non-Registered / Surplus Invested', amount: nonRegContrib });

    outflowItems.push({
      id: 'contributions',
      label: 'Out-of-Pocket Contributions & Surplus',
      amount: outOfPocketContributions,
      category: 'savings',
      note:
        employerMatchBenefit > 0.5
          ? `Plus $${Math.round(employerMatchBenefit).toLocaleString()} employer RRSP match`
          : undefined,
      subItems
    });
  }

  if (totalTaxPaid > 0.5) {
    outflowItems.push({
      id: 'taxes',
      label: 'CRA Income Tax & OAS Recovery',
      amount: totalTaxPaid,
      category: 'tax',
      note: `Effective ${(row.effectiveTaxRate * 100).toFixed(1)}% · Marginal ${(row.marginalTaxRate * 100).toFixed(1)}%`
    });
  }

  const totalOutflowExTax = livingExpenses + rentMortgage + debtPayment + lifeEventOutflow + outOfPocketContributions;
  const rawNetPosition = grossInflow - totalOutflowExTax - totalTaxPaid;
  const cashflowGap = row.cashflowGap || 0;
  const netCashFlowPosition =
    cashflowGap > 100 ? -cashflowGap : Math.abs(rawNetPosition) <= 5 ? 0 : rawNetPosition;

  // Tax bracket waterfall (individual filing basis — Canada taxes individuals, not joint returns)
  const householdTaxable = Math.max(0, row.taxableIncome || 0);
  const spouseTaxPaid = row.isCouple ? (row.spouseTaxPaid || 0) : 0;
  const primaryTaxPaid = Math.max(0, totalTaxPaid - spouseTaxPaid);

  let taxableIncomeForBrackets = householdTaxable;
  let bracketFilingBasisNote: string | null = null;
  if (row.isCouple) {
    const primaryShare = totalTaxPaid > 0 ? Math.min(1, Math.max(0.2, primaryTaxPaid / totalTaxPaid)) : 0.5;
    taxableIncomeForBrackets = householdTaxable * primaryShare;
    const isPensionSplitting =
      Boolean(inputs.spouse?.pensionIncomeSplitting) &&
      row.isRetired &&
      row.age >= 65 &&
      (row.spouseAge ?? row.age) >= 65;
    bracketFilingBasisNote = isPensionSplitting
      ? 'Canada taxes individuals separately. Brackets below show primary filer’s share with up to 50% RRIF pension income splitting applied.'
      : 'Canada taxes individuals separately. Brackets below show primary filer’s estimated individual share of household taxable income.';
  }

  // Annualize stub taxable income for progressive bracket slicing if partial year
  const annualTaxableForBrackets = isPartialYear
    ? taxableIncomeForBrackets / yearFraction
    : taxableIncomeForBrackets;
  const prorationFactor = isPartialYear ? yearFraction : 1;

  const fedSliceResult = sliceProgressiveBrackets(annualTaxableForBrackets, fedConfig.brackets, prorationFactor);
  const provSliceResult = sliceProgressiveBrackets(annualTaxableForBrackets, provConfig.brackets, prorationFactor);

  // Non-refundable tax credits
  const credits: TaxCreditItem[] = [];
  const fedLowestRate = fedConfig.brackets[0]?.rate || 0.15;
  const provLowestRate = provConfig.brackets[0]?.rate || 0.0505;

  if (annualTaxableForBrackets > 0) {
    credits.push({
      id: 'fed_bpa',
      label: 'Federal Basic Personal Amount',
      baseAmount: fedConfig.bpa,
      creditValue: fedConfig.bpa * fedLowestRate * prorationFactor,
      detail: `${(fedLowestRate * 100).toFixed(1)}% non-refundable credit`
    });
    credits.push({
      id: 'prov_bpa',
      label: `${provConfig.name} Basic Personal Amount`,
      baseAmount: provConfig.bpa,
      creditValue: provConfig.bpa * provLowestRate * prorationFactor,
      detail: `${(provLowestRate * 100).toFixed(2)}% provincial credit`
    });
  }

  if (row.age >= 65 && annualTaxableForBrackets > 0) {
    const ageReduction = Math.max(0, (annualTaxableForBrackets - fedConfig.ageAmountThreshold) * 0.15);
    const eligibleAgeAmount = Math.max(0, fedConfig.ageAmount - ageReduction);
    if (eligibleAgeAmount > 0) {
      credits.push({
        id: 'fed_age',
        label: 'Federal Age Amount Credit (65+)',
        baseAmount: eligibleAgeAmount,
        creditValue: eligibleAgeAmount * 0.15 * prorationFactor,
        detail:
          ageReduction > 0
            ? `Phased down above $${fedConfig.ageAmountThreshold.toLocaleString()}`
            : 'Full statutory credit'
      });
    }

    const eligiblePension = row.age >= 65 ? rrspDraw : 0;
    if (eligiblePension > 0) {
      const pensionBase = Math.min(fedConfig.pensionIncomeAmount, eligiblePension / prorationFactor);
      credits.push({
        id: 'fed_pension',
        label: 'Federal Pension Income Credit',
        baseAmount: pensionBase,
        creditValue: pensionBase * 0.15 * prorationFactor,
        detail: '15% on first $2,000 of eligible RRIF/pension income'
      });
    }
  }

  // Ontario Health Premium & Quebec Federal Abatement
  let ontarioHealthPremium = 0;
  if (province === 'ON' && annualTaxableForBrackets > 25000) {
    if (annualTaxableForBrackets > 200000) ontarioHealthPremium = 900 * prorationFactor;
    else if (annualTaxableForBrackets > 72000) ontarioHealthPremium = 750 * prorationFactor;
    else if (annualTaxableForBrackets > 48000) ontarioHealthPremium = 600 * prorationFactor;
    else if (annualTaxableForBrackets > 36000) ontarioHealthPremium = 450 * prorationFactor;
    else ontarioHealthPremium = 300 * prorationFactor;
  }

  let quebecAbatementSavings = 0;
  if (province === 'QC' && fedSliceResult.grossTaxBeforeCredits > 0) {
    const netFedEstimate = Math.max(
      0,
      fedSliceResult.grossTaxBeforeCredits -
        credits
          .filter((c) => c.id.startsWith('fed_'))
          .reduce((sum, c) => sum + c.creditValue, 0)
    );
    quebecAbatementSavings = netFedEstimate * 0.165;
  }

  // OAS Recovery Tax (Clawback) gauge
  const oasClawbackThresholdNominal = config.oas.clawbackThreshold * inflationFactor;
  const oasHeadroomBeforeClawback = Math.max(0, oasClawbackThresholdNominal - annualTaxableForBrackets);
  const oasExcessAboveThreshold = Math.max(0, annualTaxableForBrackets - oasClawbackThresholdNominal);
  const oasClawbackFillPercent =
    oasClawbackThresholdNominal > 0
      ? Math.min(100, (annualTaxableForBrackets / oasClawbackThresholdNominal) * 100)
      : 0;

  // RRIF minimum compliance
  const isRrifMandatory = Boolean(row.isRrifMandatory || row.age >= 72);
  const rrifMinimumRate = getRrifMinimumRate(row.age, config);
  const rrifMinimumRequired = row.rrifMinimumWithdrawal || 0;
  const rrifActualWithdrawn = row.rrifWithdrawal || 0;

  // End-of-Year Balances
  const rrspOrRrifEnd = row.age >= 72 ? (row.rrifBalance || 0) : (row.rrspBalance || 0);
  const liquidPortfolioEnd =
    rrspOrRrifEnd +
    (row.tfsaBalance || 0) +
    (row.fhsaBalance || 0) +
    (row.nonRegBalance || 0);

  return {
    age: row.age,
    calendarYear,
    simYear: row.year,
    isRetired: row.isRetired,
    isPartialYear,
    yearFraction,
    daysRemainingInYear,
    province,
    provinceName: provConfig.name,
    isCouple: row.isCouple,
    spouseAge: row.spouseAge,

    grossInflow,
    totalOutflowExTax,
    totalTaxPaid,
    effectiveTaxRate: row.effectiveTaxRate || 0,
    marginalTaxRate: row.marginalTaxRate || 0,
    netSpendableCashflow: row.netSpendableCashflow || 0,
    netCashFlowPosition,
    cashflowGap,
    endOfYearNetWorth: row.totalNetWorth || 0,
    liquidPortfolioEnd,

    inflowItems,
    outflowItems,
    employerMatchBenefit,
    outOfPocketContributions,
    totalContributionsAllSources,
    deficitBufferDrawTotal: row.deficitBufferDrawTotal || 0,
    discretionaryScaleFactor: row.discretionaryScaleFactor ?? 1,

    taxableIncomeHousehold: householdTaxable,
    taxableIncomeForBrackets,
    bracketFilingBasisNote,
    federalBrackets: fedSliceResult.slices,
    provincialBrackets: provSliceResult.slices,
    federalTaxBeforeCredits: fedSliceResult.grossTaxBeforeCredits,
    provincialTaxBeforeCredits: provSliceResult.grossTaxBeforeCredits,
    credits,
    ontarioHealthPremium,
    quebecAbatementSavings,
    primaryTaxPaid,
    spouseTaxPaid,
    nextFederalBracketAt: fedSliceResult.nextBracketThreshold,
    headroomToNextFederalBracket: fedSliceResult.headroomToNext,
    nextFederalBracketRate: fedSliceResult.nextBracketRate,
    nextProvincialBracketAt: provSliceResult.nextBracketThreshold,
    headroomToNextProvincialBracket: provSliceResult.headroomToNext,
    nextProvincialBracketRate: provSliceResult.nextBracketRate,

    oasGross,
    oasClawback,
    oasNet,
    oasClawbackThresholdNominal,
    oasHeadroomBeforeClawback,
    oasExcessAboveThreshold,
    oasClawbackFillPercent,
    isOasAge75BoostActive: row.age >= 75 && oasGross > 0,

    isRrifMandatory,
    rrifMinimumRate,
    rrifMinimumRequired,
    rrifActualWithdrawn,
    isRrspMeltdownActive: Boolean(row.isRrspMeltdownActive),
    rrspMeltdownDrawdown: row.rrspMeltdownDrawdown || 0,

    balances: {
      rrspOrRrif: rrspOrRrifEnd,
      tfsa: row.tfsaBalance || 0,
      fhsa: row.fhsaBalance || 0,
      nonReg: row.nonRegBalance || 0,
      homeEquity: row.homeEquity || 0,
      remainingDebt: row.remainingDebt || 0,
      totalNetWorth: row.totalNetWorth || 0
    },
    notes: row.notes || []
  };
}
