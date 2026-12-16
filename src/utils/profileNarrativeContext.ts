import {
  CashflowBufferAccount,
  RetirementInputs,
  SimulationSummary,
  YearSimulationResult
} from '../types/retirement';
import { fastSimulateEndNetWorth, SavingsPulseResult } from './simulator';
import { resolveCashflowBufferOrder, getBufferAccountLabel } from './engine/calculateLifeEvents';

export interface ProfileNarrativeRedFlag {
  title: string;
  severity: 'critical' | 'warning' | 'watch';
  detail: string;
  impact: string;
}

export interface ProfileNarrativeActionItem {
  priority: number;
  title: string;
  action: string;
  expectedImpact: string;
}

export interface ProfileNarrativeReport {
  headline: string;
  healthStatus: 'strong' | 'caution' | 'at_risk';
  executiveSummary: string[];
  retirementTimingAnalysis: string;
  redFlags: ProfileNarrativeRedFlag[];
  strengths: string[];
  actionPlan: ProfileNarrativeActionItem[];
  suggestedQuestions: string[];
}

export interface ProfileNarrativeQaMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  followUpQuestions?: string[];
  timestamp: number;
}

export interface KeyYearSnapshot {
  label: string;
  age: number;
  calendarYear: number;
  isRetired: boolean;
  employmentIncome: number;
  cppAndOas: number;
  totalWithdrawals: number;
  targetSpending: number;
  totalTaxPaid: number;
  oasClawback: number;
  deficitBufferDrawTotal: number;
  cashflowGap: number;
  liquidPortfolio: number;
  homeEquity: number;
  remainingDebt: number;
  totalNetWorth: number;
}

export interface ProfileNarrativeDigest {
  client: {
    name: string;
    province: string;
    maritalStatus: string;
    currentAge: number;
    targetRetirementAge: number;
    lifeExpectancy: number;
    workingYearsRemaining: number;
    retirementYearsPlanned: number;
    spouse: {
      name: string;
      currentAge: number;
      retirementAge: number;
      annualIncome: number;
      pensionIncomeSplitting: boolean;
    } | null;
  };
  retirementTiming: {
    targetRetirementAge: number;
    earliestSustainableRetirementAge: number | null;
    deltaYearsVsTarget: number | null;
    canRetireEarlier: boolean;
    needsDelayOrAdjustment: boolean;
    coastFireAge: number | null;
    crossoverAge: number | null;
  };
  readinessAndSolvency: {
    readinessScore: number;
    isFullyFunded: boolean;
    yearsFunded: number;
    totalYearsInRetirement: number;
    portfolioDepletionAge: number | null;
    netWorthAtRetirement: number;
    liquidNetWorthAtRetirement: number;
    homeEquityAtRetirement: number;
    netWorthAtLifeExpectancy: number;
    peakNetWorth: number;
    peakNetWorthAge: number;
    illiquidEquityShareAtRetirementPercent: number;
  };
  cashflowAndEarlyDepletion: {
    hasCashflowStress: boolean;
    firstCashflowIssueAge: number | null;
    earlyDepletionStartAge: number | null;
    earlyDepletionYearsCount: number;
    totalEarlyDepletionDrawn: number;
    earlyDepletionByAccount: {
      nonReg: number;
      tfsa: number;
      rrsp: number;
    };
    activeBufferOrder: string[];
    firstUnfundedCashflowAge: number | null;
    unfundedCashflowYearsCount: number;
    totalUnfundedCashflowGap: number;
  };
  incomeSavingsAndAccounts: {
    householdAnnualIncome: number;
    incomeGrowthRatePercent: number;
    targetRetirementSpendingToday: number;
    averageAnnualRetirementSpendNominal: number;
    currentLiquidPortfolio: number;
    balances: {
      rrsp: number;
      tfsa: number;
      fhsa: number;
      nonReg: number;
    };
    annualContributions: {
      total: number;
      rrsp: number;
      tfsa: number;
      fhsa: number;
      nonReg: number;
    };
    savingsPulse: {
      currentMonthlySavings: number;
      requiredMonthlySavings: number;
      monthlyGap: number;
      currentSavingsRatePercent: number;
      requiredSavingsRatePercent: number;
      status: string;
    };
  };
  realEstateAndDebts: {
    ownsHome: boolean;
    isFutureHomeBuyer: boolean;
    futurePurchaseAge: number | null;
    currentHomeValue: number;
    mortgagePayoffAge: number | null;
    planToSellHome: boolean;
    sellHomeAge: number | null;
    totalInitialDebt: number;
    debtPayoffAge: number | null;
    debtAtRetirement: number;
    totalDebtInterestPaid: number;
  };
  pensionsTaxAndStrategy: {
    cppStartAge: number;
    oasStartAge: number;
    lifetimeCppReceived: number;
    lifetimeOasReceived: number;
    pensionCoveragePercentOfRetirementSpend: number;
    drawdownStrategy: string;
    isMeltdownActive: boolean;
    meltdownStartAge: number | null;
    lifetimeTaxesPaid: number;
    averageEffectiveTaxInRetirementPercent: number;
    totalLifetimeOasClawback: number;
    peakOasClawbackAge: number | null;
    peakOasClawbackAmount: number;
    inflationRatePercent: number;
  };
  shocksAndLifeEvents: {
    careerDisruption: {
      enabled: boolean;
      shockAge: number;
      reductionPercent: number;
      isTemporary: boolean;
      recoveryYears: number;
    } | null;
    activeLifeEvents: Array<{
      name: string;
      category: string;
      kind: string;
      startAge: number;
      durationYears: number;
      amount: number;
      incomeReductionPercent?: number;
      inflationAdjusted: boolean;
    }>;
  };
  keyYearSnapshots: KeyYearSnapshot[];
}

const round0 = (n: number | undefined | null): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 0;

const round1 = (n: number | undefined | null): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;

/**
 * Finds the earliest retirement age between currentAge + 1 and min(lifeExpectancy - 2, 75)
 * where the household remains 100% liquidly funded through life expectancy.
 */
export function computeEarliestSustainableRetirementAge(inputs: RetirementInputs): number | null {
  const minAge = Math.max(inputs.currentAge + 1, 35);
  const maxAge = Math.min(inputs.lifeExpectancy - 2, 75);
  if (minAge > maxAge) return null;

  const isBlank =
    (inputs.currentAnnualIncome || 0) === 0 &&
    (inputs.targetRetirementSpendingToday || 0) === 0 &&
    (inputs.rrspBalance || 0) === 0 &&
    (inputs.tfsaBalance || 0) === 0 &&
    (inputs.nonRegBalance || 0) === 0 &&
    (inputs.fhsaBalance || 0) === 0;
  if (isBlank) return null;

  const spouseAgeDelta =
    inputs.maritalStatus === 'married' && inputs.spouse
      ? inputs.spouse.retirementAge - inputs.retirementAge
      : 0;

  for (let candidateAge = minAge; candidateAge <= maxAge; candidateAge++) {
    const candidateInputs: RetirementInputs = {
      ...inputs,
      retirementAge: candidateAge,
      spouse:
        inputs.maritalStatus === 'married' && inputs.spouse
          ? {
              ...inputs.spouse,
              retirementAge: Math.max(
                inputs.spouse.currentAge + 1,
                Math.min(75, candidateAge + spouseAgeDelta)
              )
            }
          : inputs.spouse
    };

    const res = fastSimulateEndNetWorth(candidateInputs);
    if (res.isFullyFunded && res.depletionAge === null) {
      return candidateAge;
    }
  }

  return null;
}

function buildSnapshotRow(label: string, row: YearSimulationResult): KeyYearSnapshot {
  const liquidPortfolio =
    (row.rrspBalance || 0) +
    (row.rrifBalance || 0) +
    (row.tfsaBalance || 0) +
    (row.fhsaBalance || 0) +
    (row.nonRegBalance || 0);

  return {
    label,
    age: row.age,
    calendarYear: row.calendarYear ?? (new Date().getFullYear() + Math.max(0, row.year - 1)),
    isRetired: row.isRetired,
    employmentIncome: round0(row.employmentIncome + (row.spouseEmploymentIncome || 0)),
    cppAndOas: round0(
      row.cppIncome + row.oasNetIncome + (row.spouseCppIncome || 0) + (row.spouseOasNetIncome || 0)
    ),
    totalWithdrawals: round0(row.totalWithdrawals),
    targetSpending: round0(row.targetSpendingNominal),
    totalTaxPaid: round0(row.totalTaxPaid),
    oasClawback: round0(row.oasClawback),
    deficitBufferDrawTotal: round0(row.deficitBufferDrawTotal),
    cashflowGap: round0(row.cashflowGap),
    liquidPortfolio: round0(liquidPortfolio),
    homeEquity: round0(row.realEstateShare ?? row.homeEquity),
    remainingDebt: round0(row.remainingDebt),
    totalNetWorth: round0(row.totalNetWorth)
  };
}

export function buildProfileNarrativeDigest(
  inputs: RetirementInputs,
  summary: SimulationSummary,
  yearlyResults: YearSimulationResult[],
  savingsPulse: SavingsPulseResult
): ProfileNarrativeDigest {
  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const spouse = inputs.spouse;

  const earliestSustainableRetirementAge = computeEarliestSustainableRetirementAge(inputs);
  const deltaYearsVsTarget =
    earliestSustainableRetirementAge !== null
      ? earliestSustainableRetirementAge - inputs.retirementAge
      : null;

  const rrspTotal = (inputs.rrspBalance || 0) + (isCouple && spouse ? spouse.rrspBalance || 0 : 0);
  const tfsaTotal = (inputs.tfsaBalance || 0) + (isCouple && spouse ? spouse.tfsaBalance || 0 : 0);
  const fhsaTotal = (inputs.fhsaBalance || 0) + (isCouple && spouse ? spouse.fhsaBalance || 0 : 0);
  const nonRegTotal =
    (inputs.nonRegBalance || 0) +
    (inputs.nonRegCustomAccounts || []).reduce((acc, item) => acc + (item.balance || 0), 0) +
    (isCouple && spouse ? spouse.nonRegBalance || 0 : 0);

  const rrspContrib =
    (inputs.rrspAnnualContribution || 0) +
    (isCouple && spouse ? spouse.rrspAnnualContribution || 0 : 0);
  const tfsaContrib =
    (inputs.tfsaAnnualContribution || 0) +
    (isCouple && spouse ? spouse.tfsaAnnualContribution || 0 : 0);
  const fhsaContrib =
    (inputs.fhsaAnnualContribution || 0) +
    (isCouple && spouse ? spouse.fhsaAnnualContribution || 0 : 0);
  const nonRegContrib =
    (inputs.nonRegAnnualContribution || 0) +
    (inputs.nonRegCustomAccounts || []).reduce((acc, item) => acc + (item.annualContribution || 0), 0) +
    (isCouple && spouse ? spouse.nonRegAnnualContribution || 0 : 0);

  const householdAnnualIncome =
    (inputs.currentAnnualIncome || 0) + (isCouple && spouse ? spouse.annualIncome || 0 : 0);

  const totalRetirementSpendingNominal = yearlyResults
    .filter((y) => y.isRetired)
    .reduce((acc, y) => acc + (y.targetSpendingNominal || 0), 0);

  const totalPensions = (summary.lifetimeCppReceived || 0) + (summary.lifetimeOasReceived || 0);
  const pensionCoveragePercent =
    totalRetirementSpendingNominal > 0
      ? Math.min(100, (totalPensions / totalRetirementSpendingNominal) * 100)
      : 0;

  let totalLifetimeOasClawback = 0;
  let peakOasClawbackAmount = 0;
  let peakOasClawbackAge: number | null = null;

  for (const row of yearlyResults) {
    const clawback = row.oasClawback || 0;
    totalLifetimeOasClawback += clawback;
    if (clawback > peakOasClawbackAmount) {
      peakOasClawbackAmount = clawback;
      peakOasClawbackAge = row.age;
    }
  }

  const bufferOrder: CashflowBufferAccount[] = resolveCashflowBufferOrder(
    inputs.cashflowDeficitBufferOrder
  );

  const illiquidEquityShareAtRetirementPercent =
    summary.netWorthAtRetirement > 0
      ? Math.max(0, Math.min(100, (summary.homeEquityAtRetirement / summary.netWorthAtRetirement) * 100))
      : 0;

  // Assemble up to 7 compact key year snapshots (deduped by age)
  const snapshotMap = new Map<number, KeyYearSnapshot>();
  const addIfPresent = (label: string, row: YearSimulationResult | undefined) => {
    if (!row) return;
    if (!snapshotMap.has(row.age)) {
      snapshotMap.set(row.age, buildSnapshotRow(label, row));
    }
  };

  addIfPresent('Current Year', yearlyResults[0]);
  if (summary.earlyDepletionStartAge !== null && summary.earlyDepletionStartAge !== undefined) {
    addIfPresent(
      'First Early Buffer Depletion',
      yearlyResults.find((y) => y.age === summary.earlyDepletionStartAge)
    );
  }
  if (summary.firstUnfundedCashflowAge !== null && summary.firstUnfundedCashflowAge !== undefined) {
    addIfPresent(
      'First Unfunded Cashflow Shortfall',
      yearlyResults.find((y) => y.age === summary.firstUnfundedCashflowAge)
    );
  }
  addIfPresent(
    'Target Retirement Year',
    yearlyResults.find((y) => y.age === inputs.retirementAge)
  );
  if (summary.portfolioDepletionAge !== null) {
    addIfPresent(
      'Portfolio Depletion Year',
      yearlyResults.find((y) => y.age === summary.portfolioDepletionAge)
    );
  }
  addIfPresent(
    'RRIF Mandatory Conversion (Age 72)',
    yearlyResults.find((y) => y.age === 72)
  );
  if (peakOasClawbackAge !== null && peakOasClawbackAmount >= 500) {
    addIfPresent(
      'Peak OAS Clawback Year',
      yearlyResults.find((y) => y.age === peakOasClawbackAge)
    );
  }
  addIfPresent('Final Projection Year', yearlyResults[yearlyResults.length - 1]);

  const keyYearSnapshots = Array.from(snapshotMap.values()).sort((a, b) => a.age - b.age);

  const activeLifeEvents = (inputs.lifeEvents || [])
    .filter((ev) => ev.enabled)
    .map((ev) => ({
      name: ev.name,
      category: ev.category,
      kind: ev.kind,
      startAge: ev.startAge,
      durationYears: ev.durationYears,
      amount: round0(ev.amount),
      incomeReductionPercent: ev.incomeReductionPercent,
      inflationAdjusted: Boolean(ev.inflationAdjusted)
    }));

  const hasCashflowStress =
    (summary.earlyDepletionYearsCount || 0) > 0 ||
    (summary.unfundedCashflowYearsCount || 0) > 0 ||
    summary.portfolioDepletionAge !== null;

  return {
    client: {
      name: inputs.userName?.trim() || 'Client',
      province: inputs.province,
      maritalStatus: inputs.maritalStatus,
      currentAge: inputs.currentAge,
      targetRetirementAge: inputs.retirementAge,
      lifeExpectancy: inputs.lifeExpectancy,
      workingYearsRemaining: Math.max(0, inputs.retirementAge - inputs.currentAge),
      retirementYearsPlanned: Math.max(1, inputs.lifeExpectancy - inputs.retirementAge),
      spouse:
        isCouple && spouse
          ? {
              name: spouse.name || 'Spouse',
              currentAge: spouse.currentAge,
              retirementAge: spouse.retirementAge,
              annualIncome: round0(spouse.annualIncome),
              pensionIncomeSplitting: Boolean(spouse.pensionIncomeSplitting)
            }
          : null
    },
    retirementTiming: {
      targetRetirementAge: inputs.retirementAge,
      earliestSustainableRetirementAge,
      deltaYearsVsTarget,
      canRetireEarlier: deltaYearsVsTarget !== null && deltaYearsVsTarget < 0,
      needsDelayOrAdjustment:
        !summary.isFullyFunded || (deltaYearsVsTarget !== null && deltaYearsVsTarget > 0),
      coastFireAge: summary.coastFireAge,
      crossoverAge: summary.crossoverAge
    },
    readinessAndSolvency: {
      readinessScore: round0(summary.readinessScore),
      isFullyFunded: Boolean(summary.isFullyFunded),
      yearsFunded: round0(summary.yearsFunded),
      totalYearsInRetirement: round0(summary.totalYearsInRetirement),
      portfolioDepletionAge: summary.portfolioDepletionAge,
      netWorthAtRetirement: round0(summary.netWorthAtRetirement),
      liquidNetWorthAtRetirement: round0(summary.liquidNetWorthAtRetirement),
      homeEquityAtRetirement: round0(summary.homeEquityAtRetirement),
      netWorthAtLifeExpectancy: round0(summary.netWorthAtLifeExpectancy),
      peakNetWorth: round0(summary.peakNetWorth),
      peakNetWorthAge: round0(summary.peakNetWorthAge),
      illiquidEquityShareAtRetirementPercent: round1(illiquidEquityShareAtRetirementPercent)
    },
    cashflowAndEarlyDepletion: {
      hasCashflowStress,
      firstCashflowIssueAge: summary.firstCashflowIssueAge ?? null,
      earlyDepletionStartAge: summary.earlyDepletionStartAge ?? null,
      earlyDepletionYearsCount: round0(summary.earlyDepletionYearsCount),
      totalEarlyDepletionDrawn: round0(summary.totalEarlyDepletionDrawn),
      earlyDepletionByAccount: {
        nonReg: round0(summary.earlyDepletionByAccount?.nonReg),
        tfsa: round0(summary.earlyDepletionByAccount?.tfsa),
        rrsp: round0(summary.earlyDepletionByAccount?.rrsp)
      },
      activeBufferOrder: bufferOrder.map((acc) => getBufferAccountLabel(acc)),
      firstUnfundedCashflowAge: summary.firstUnfundedCashflowAge ?? null,
      unfundedCashflowYearsCount: round0(summary.unfundedCashflowYearsCount),
      totalUnfundedCashflowGap: round0(summary.totalUnfundedCashflowGap)
    },
    incomeSavingsAndAccounts: {
      householdAnnualIncome: round0(householdAnnualIncome),
      incomeGrowthRatePercent: round1(inputs.incomeGrowthRate),
      targetRetirementSpendingToday: round0(inputs.targetRetirementSpendingToday),
      averageAnnualRetirementSpendNominal: round0(summary.averageAnnualRetirementSpendNominal),
      currentLiquidPortfolio: round0(rrspTotal + tfsaTotal + fhsaTotal + nonRegTotal),
      balances: {
        rrsp: round0(rrspTotal),
        tfsa: round0(tfsaTotal),
        fhsa: round0(fhsaTotal),
        nonReg: round0(nonRegTotal)
      },
      annualContributions: {
        total: round0(rrspContrib + tfsaContrib + fhsaContrib + nonRegContrib),
        rrsp: round0(rrspContrib),
        tfsa: round0(tfsaContrib),
        fhsa: round0(fhsaContrib),
        nonReg: round0(nonRegContrib)
      },
      savingsPulse: {
        currentMonthlySavings: round0(savingsPulse.currentMonthlySavings),
        requiredMonthlySavings: round0(savingsPulse.requiredMonthlySavings),
        monthlyGap: round0(savingsPulse.monthlyGap),
        currentSavingsRatePercent: round1(savingsPulse.currentSavingsRate),
        requiredSavingsRatePercent: round1(savingsPulse.requiredSavingsRate),
        status: savingsPulse.status
      }
    },
    realEstateAndDebts: {
      ownsHome: Boolean(summary.ownsHome),
      isFutureHomeBuyer: Boolean(summary.isFutureHomeBuyer),
      futurePurchaseAge: summary.futurePurchaseAge ?? null,
      currentHomeValue: round0(inputs.realEstate?.currentMarketValue),
      mortgagePayoffAge: summary.mortgagePayoffAge,
      planToSellHome: Boolean(inputs.realEstate?.planToSellHome),
      sellHomeAge: inputs.realEstate?.planToSellHome ? inputs.realEstate.sellHomeAge : null,
      totalInitialDebt: round0(summary.totalInitialDebt),
      debtPayoffAge: summary.debtPayoffAge ?? null,
      debtAtRetirement: round0(summary.debtAtRetirement),
      totalDebtInterestPaid: round0(summary.totalDebtInterestPaid)
    },
    pensionsTaxAndStrategy: {
      cppStartAge: inputs.cppStartAge,
      oasStartAge: inputs.oasStartAge,
      lifetimeCppReceived: round0(summary.lifetimeCppReceived),
      lifetimeOasReceived: round0(summary.lifetimeOasReceived),
      pensionCoveragePercentOfRetirementSpend: round1(pensionCoveragePercent),
      drawdownStrategy: inputs.drawdownStrategy,
      isMeltdownActive: Boolean(summary.isMeltdownActive),
      meltdownStartAge: summary.meltdownStartAge ?? null,
      lifetimeTaxesPaid: round0(summary.lifetimeTaxesPaid),
      averageEffectiveTaxInRetirementPercent: round1(summary.averageEffectiveTaxInRetirement),
      totalLifetimeOasClawback: round0(totalLifetimeOasClawback),
      peakOasClawbackAge,
      peakOasClawbackAmount: round0(peakOasClawbackAmount),
      inflationRatePercent: round1(inputs.inflationRate)
    },
    shocksAndLifeEvents: {
      careerDisruption: inputs.careerDisruption?.enabled
        ? {
            enabled: true,
            shockAge: inputs.careerDisruption.shockAge,
            reductionPercent: inputs.careerDisruption.reductionPercent,
            isTemporary: inputs.careerDisruption.isTemporary,
            recoveryYears: inputs.careerDisruption.recoveryYears
          }
        : null,
      activeLifeEvents
    },
    keyYearSnapshots
  };
}

export function computeNarrativeFingerprint(digest: ProfileNarrativeDigest): string {
  return JSON.stringify(digest);
}
