import {
  RetirementInputs,
  YearSimulationResult,
  SimulationSummary,
  StressTestOptions,
  AccountAnnualRollforward,
  CustomNonRegAccountRollforward,
  NonRegAccountCategory,
  YearAccountLedgers
} from '../types/retirement';
import { calculateProratedCanadianTax } from './canadianTax';
import { calculateEmployerRrspMatch } from './employerMatch';
import { getFirstYearProration } from './dateOfBirth';
import {
  initializeMortgageAndHousingParams,
  calculateMortgageAndHousingForYear,
  createInitialHousingState
} from './engine/calculateMortgageAndHousing';
import {
  calculateContributionsForYear,
  reconcilePreRetirementOutflowsAndSurplus,
  ContributionYearState,
  CustomAccountState
} from './engine/calculateContributions';
import { calculateInvestmentReturnsForYear } from './engine/calculateInvestmentReturns';
import { calculateDecumulationForYear } from './engine/calculateDecumulation';
import {
  calculateGovernmentPensionsForYear,
  calculateRetirementTaxesAndCashflow,
  GovernmentPensionsResult
} from './engine/calculatePensionsAndTaxes';
import {
  evaluateSimulationMilestones,
  MilestoneSimulationOptions
} from './engine/evaluateSimulationMilestones';
import {
  initializeDebtStates,
  calculateDebtsForYear,
  DebtYearState,
  calculateEarlyPayoffComparison,
  getEffectiveDebts
} from './debtCalculator';
import { fastSimulateEndNetWorth, FastSimulationResult } from './engine/fastSimulator';
import {
  evaluateLifeEventsForYear,
  fundLiquidCashDeficit,
  formatLifeEventYearNotes,
  formatCashflowBufferDrawNotes,
  resolveCashflowBufferOrder,
  LiquidDeficitDrawResult
} from './engine/calculateLifeEvents';

export { fastSimulateEndNetWorth };
export type { FastSimulationResult };

export interface SimulationOptions extends MilestoneSimulationOptions {}

/**
 * Executes multi-year Canadian retirement projection simulation using modular engine sub-routines.
 */
export function runRetirementSimulation(
  inputs: RetirementInputs,
  stressTest?: StressTestOptions,
  simulationOptions?: SimulationOptions
): {
  yearlyResults: YearSimulationResult[];
  summary: SimulationSummary;
} {
  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const spouse = inputs.spouse;

  const {
    currentAge,
    retirementAge,
    lifeExpectancy,
    province,
    currentAnnualIncome,
    targetRetirementSpendingToday,
    rrspBalance: initialRrsp,
    tfsaBalance: initialTfsa,
    fhsaBalance: initialFhsa,
    nonRegBalance: initialNonReg,
    inflationRate,
    drawdownStrategy
  } = inputs;

  const isBlankCanvas = (
    (currentAnnualIncome || 0) === 0 &&
    (targetRetirementSpendingToday || 0) === 0 &&
    (initialRrsp || 0) === 0 &&
    (initialTfsa || 0) === 0 &&
    (initialNonReg || 0) === 0 &&
    (initialFhsa || 0) === 0 &&
    (!isCouple || (((spouse?.annualIncome || 0) === 0) && ((spouse?.rrspBalance || 0) === 0)))
  );

  const firstYearProration = getFirstYearProration(simulationOptions?.referenceDate);

  if (isBlankCanvas) {
    const baseCalendarYear = firstYearProration.calendarYear;
    const totalRetirementYears = Math.max(1, lifeExpectancy - retirementAge);
    const totalSimYears = Math.max(1, lifeExpectancy - currentAge + 1);
    const emptyResults: YearSimulationResult[] = [];

    for (let i = 0; i < totalSimYears; i++) {
      const age = currentAge + i;
      emptyResults.push({
        age,
        year: i + 1,
        calendarYear: baseCalendarYear + i,
        yearFraction: i === 0 ? firstYearProration.yearFraction : 1,
        daysRemainingInYear: i === 0 ? firstYearProration.daysRemaining : firstYearProration.daysInYear,
        isPartialYear: i === 0 && firstYearProration.isPartialYear,
        isRetired: age >= retirementAge,
        employmentIncome: 0,
        cppIncome: 0,
        oasGrossIncome: 0,
        oasClawback: 0,
        oasNetIncome: 0,
        rrspBalance: 0,
        rrifBalance: 0,
        tfsaBalance: 0,
        fhsaBalance: 0,
        nonRegBalance: 0,
        totalNetWorth: 0,
        homeValue: 0,
        remainingMortgage: 0,
        homeEquity: 0,
        realEstateShare: 0,
        homeSoldThisYear: false,
        homeSaleProceeds: 0,
        remainingDebt: 0,
        debtPayment: 0,
        debtPrincipalPaid: 0,
        debtInterestPaid: 0,
        rrspContribution: 0,
        tfsaContribution: 0,
        fhsaContribution: 0,
        nonRegContribution: 0,
        rrspWithdrawal: 0,
        rrifWithdrawal: 0,
        tfsaWithdrawal: 0,
        nonRegWithdrawal: 0,
        fhsaWithdrawalOrTransfer: 0,
        totalWithdrawals: 0,
        totalInvestmentGrowth: 0,
        targetSpendingNominal: 0,
        livingExpensesNominal: 0,
        rentOrMortgagePayment: 0,
        housingCostType: 'none',
        discretionaryScaleFactor: 1,
        surplusSaved: 0,
        totalGrossIncome: 0,
        taxableIncome: 0,
        totalTaxPaid: 0,
        effectiveTaxRate: 0,
        marginalTaxRate: 0,
        netSpendableCashflow: 0,
        cashflowGap: 0,
        isRrifMandatory: false,
        rrifMinimumWithdrawal: 0,
        fhsaRolledOver: false,
        notes: [],
        isCouple,
        spouseAge: isCouple && spouse ? spouse.currentAge + i : undefined,
        isSpouseRetired: isCouple && spouse ? ((spouse.currentAge + i) >= spouse.retirementAge) : true,
        spouseEmploymentIncome: 0,
        spouseCppIncome: 0,
        spouseOasNetIncome: 0,
        spouseTaxPaid: 0,
        isRrspMeltdownStartMilestone: false,
        isRrspMeltdownActive: false,
        rrspMeltdownDrawdown: 0,
        rrspMeltdownSurplusReinvested: 0,
        accountLedgers: {
          rrsp: { startingBalance: 0, contributions: 0, transfersIn: 0, withdrawals: 0, interestEarned: 0, closingBalance: 0 },
          tfsa: { startingBalance: 0, contributions: 0, transfersIn: 0, withdrawals: 0, interestEarned: 0, closingBalance: 0 },
          fhsa: { startingBalance: 0, contributions: 0, transfersIn: 0, withdrawals: 0, interestEarned: 0, closingBalance: 0 },
          nonReg: { startingBalance: 0, contributions: 0, transfersIn: 0, withdrawals: 0, interestEarned: 0, closingBalance: 0 }
        }
      });
    }

    const blankSummary: SimulationSummary = {
      portfolioDepletionAge: null,
      yearsFunded: 0,
      totalYearsInRetirement: totalRetirementYears,
      isFullyFunded: false,
      readinessScore: 0,
      netWorthAtRetirement: 0,
      netWorthAtLifeExpectancy: 0,
      peakNetWorth: 0,
      peakNetWorthAge: retirementAge,
      ownsHome: false,
      isFutureHomeBuyer: false,
      futurePurchaseAge: null,
      futurePurchaseYear: null,
      homeEquityAtRetirement: 0,
      homeSoldAge: null,
      homeNetProceedsAtSale: 0,
      liquidNetWorthAtRetirement: 0,
      lifetimeEmploymentIncome: 0,
      lifetimeCppReceived: 0,
      lifetimeOasReceived: 0,
      lifetimeTaxesPaid: 0,
      lifetimeInvestmentGrowth: 0,
      averageAnnualRetirementSpendNominal: 0,
      averageEffectiveTaxInRetirement: 0,
      retirementAge,
      firstRrifMandatoryYear: 72,
      cppStartAge: inputs.cppStartAge,
      oasStartAge: inputs.oasStartAge,
      crossoverAge: null,
      crossoverYear: null,
      crossoverInvestmentGrowth: 0,
      crossoverLivingExpenses: 0,
      coastFireAge: null,
      coastFireYear: null,
      coastFireNetWorth: 0,
      millionaireAge: null,
      millionaireYear: null,
      mortgagePayoffAge: null,
      mortgagePayoffYear: null,
      debtPayoffAge: null,
      debtPayoffYear: null,
      totalInitialDebt: 0,
      debtAtRetirement: 0,
      totalDebtInterestPaid: 0,
      debtInterestSaved: 0,
      isCouple,
      spouseRetirementAge: isCouple && spouse ? spouse.retirementAge : undefined,
      isMeltdownActive: false,
      meltdownTargetStrategy: 'bracket1'
    };

    return { yearlyResults: emptyResults, summary: blankSummary };
  }

  const baseCalendarYear = firstYearProration.calendarYear;
  const totalYears = Math.max(1, lifeExpectancy - currentAge + 1);
  const yearlyResults: YearSimulationResult[] = [];

  // 1. Initialize Real Estate & Housing Engine Params
  const housingParams = initializeMortgageAndHousingParams(inputs, isCouple, baseCalendarYear);

  // 2. Initialize Liquid Balances & Custom Accounts
  const hasCustomNonReg = Boolean(inputs.nonRegCustomAccounts && inputs.nonRegCustomAccounts.length > 0);
  const customAccountsState: CustomAccountState[] = hasCustomNonReg
    ? inputs.nonRegCustomAccounts!.map((acc) => ({
        id: acc.id,
        name: acc.name,
        category: acc.category,
        balance: Math.max(0, acc.balance),
        annualContribution: Math.max(0, acc.annualContribution),
        expectedReturn: acc.expectedReturn,
        gicCloseYear: acc.gicCloseYear || (acc.gicCloseDate ? parseInt(acc.gicCloseDate.split('-')[0], 10) : 2028),
        matured: false,
        currentContribution: 0
      }))
    : [];

  const initialNonRegCalculated = hasCustomNonReg
    ? customAccountsState.reduce((sum, a) => sum + a.balance, 0)
    : Math.max(0, initialNonReg);

  const balances = {
    pRrsp: Math.max(0, initialRrsp),
    pTfsa: Math.max(0, initialTfsa),
    pFhsa: Math.max(0, initialFhsa),
    pNonReg: initialNonRegCalculated,
    sRrsp: isCouple && spouse ? Math.max(0, spouse.rrspBalance) : 0,
    sTfsa: isCouple && spouse ? Math.max(0, spouse.tfsaBalance) : 0,
    sFhsa: isCouple && spouse ? Math.max(0, spouse.fhsaBalance) : 0,
    sNonReg: isCouple && spouse ? Math.max(0, spouse.nonRegBalance) : 0,
    customAccountsState
  };

  const pFhsaActive = balances.pFhsa > 0 || (inputs.fhsaAnnualContribution > 0 && currentAge < 71);
  const sFhsaActive = isCouple && spouse ? (balances.sFhsa > 0 || (spouse.fhsaAnnualContribution > 0 && spouse.currentAge < 71)) : false;

  // 3. Engine States
  const housingState = createInitialHousingState(housingParams, pFhsaActive, sFhsaActive);

  const pRemainingFhsa = inputs.fhsaRemainingContributionRoom !== undefined
    ? Math.min(40000, Math.max(0, inputs.fhsaRemainingContributionRoom))
    : Math.max(0, 40000 - Math.min(40000, initialFhsa));
  const pInitialCumulativeFhsa = Math.max(0, 40000 - pRemainingFhsa);

  const sRemainingFhsa = (isCouple && spouse && spouse.fhsaRemainingContributionRoom !== undefined)
    ? Math.min(40000, Math.max(0, spouse.fhsaRemainingContributionRoom))
    : Math.max(0, 40000 - Math.min(40000, isCouple && spouse ? spouse.fhsaBalance : 0));
  const sInitialCumulativeFhsa = Math.max(0, 40000 - sRemainingFhsa);

  const contributionState: ContributionYearState = {
    pEmploymentIncome: currentAnnualIncome,
    sEmploymentIncome: isCouple && spouse ? spouse.annualIncome : 0,
    pBaselineIncome: currentAnnualIncome,
    sBaselineIncome: isCouple && spouse ? spouse.annualIncome : 0,
    pCumulativeFhsa: pInitialCumulativeFhsa,
    sCumulativeFhsa: sInitialCumulativeFhsa,
    pFhsaActive,
    sFhsaActive,
    lifetimeEmploymentIncome: 0
  };

  // Lifetime & milestone tracking metrics
  let depletionAge: number | null = null;
  let peakNetWorth = 0;
  let peakNetWorthAge = currentAge;
  let netWorthAtRetirement = 0;
  let homeEquityAtRetirement = 0;
  let liquidNetWorthAtRetirement = 0;

  let lifetimeCppReceived = 0;
  let lifetimeOasReceived = 0;
  let lifetimeTaxesPaid = 0;
  let lifetimeInvestmentGrowth = 0;
  let totalRetirementYears = 0;
  let sumAnnualRetirementSpend = 0;
  let sumEffectiveTaxInRetirement = 0;

  // Initialize Consumer & Fixed-Term Debt State Machine
  const effectiveDebts = getEffectiveDebts(inputs);
  const debtStates: DebtYearState[] = initializeDebtStates(effectiveDebts, currentAge, inputs.debtStrategy);
  const totalInitialDebt = effectiveDebts.reduce((sum, d) => sum + (Number(d.initialBalance) || 0), 0);
  let debtAtRetirement = 0;
  let lifetimeDebtInterest = 0;
  let totalLifeEventInflows = 0;
  let totalLifeEventOutflows = 0;

  // Cash flow stress & early account depletion tracking
  const bufferOrder = resolveCashflowBufferOrder(inputs.cashflowDeficitBufferOrder);
  let earlyDepletionStartAge: number | null = null;
  let earlyDepletionStartYear: number | null = null;
  let earlyDepletionYearsCount = 0;
  let totalEarlyDepletionDrawn = 0;
  let earlyDepletionNonRegTotal = 0;
  let earlyDepletionTfsaTotal = 0;
  let earlyDepletionRrspTotal = 0;
  let firstUnfundedCashflowAge: number | null = null;
  let unfundedCashflowYearsCount = 0;
  let retirementShortfallYearsCount = 0;
  let totalUnfundedCashflowGap = 0;

  // 4. Primary Multi-Year Simulation Loop
  for (let i = 0; i < totalYears; i++) {
    const age = currentAge + i;
    const spouseAge = isCouple && spouse ? spouse.currentAge + i : undefined;
    const yearNumber = i + 1;
    const isPrimaryRetired = age >= retirementAge;
    const isSpouseRetired = isCouple && spouse ? (spouseAge! >= spouse.retirementAge) : true;
    const isRetired = isPrimaryRetired;
    const yearNotes: string[] = [];

    const yearFraction = i === 0 ? firstYearProration.yearFraction : 1;
    const isPartialYear = i === 0 && firstYearProration.isPartialYear;
    const elapsedYears = i === 0 ? 0 : firstYearProration.yearFraction + (i - 1);
    const wageGrowthYears = i === 0 ? 0 : (i === 1 ? firstYearProration.yearFraction : 1);
    const inflationFactor = Math.pow(1 + inflationRate / 100, elapsedYears);

    if (isPartialYear) {
      if (firstYearProration.daysRemaining === 0) {
        yearNotes.push(
          `📅 Year-End Snapshot (${baseCalendarYear}): Generated on ${firstYearProration.asOfDateLabel} (0 days left in ${baseCalendarYear}). Balances reflect starting inputs as of year-end; full-year cash flows and compounding begin in ${baseCalendarYear + 1}.`
        );
      } else {
        yearNotes.push(
          `📅 Partial Year (${baseCalendarYear}): Prorated for the remaining ${firstYearProration.daysRemaining} days of ${baseCalendarYear} (${firstYearProration.asOfDateLabel}–Dec 31; ${(yearFraction * 100).toFixed(1)}% of year). Income, expenses, contributions, taxes, and investment compounding reflect only the remaining calendar period.`
        );
      }
    }

    // Per-account roll-forward trackers (exact penny-level tie-out)
    const startBal = {
      pRrsp: balances.pRrsp,
      pTfsa: balances.pTfsa,
      pFhsa: balances.pFhsa,
      pNonReg: balances.pNonReg,
      sRrsp: balances.sRrsp,
      sTfsa: balances.sTfsa,
      sFhsa: balances.sFhsa,
      sNonReg: balances.sNonReg,
      custom: balances.customAccountsState.map((a) => a.balance)
    };

    const creditPrimaryCustomNonReg = (amount: number) => {
      if (!hasCustomNonReg || amount <= 0 || balances.customAccountsState.length === 0) return;
      const targetAcc =
        balances.customAccountsState.find((a) => a.category === 'investment') ||
        balances.customAccountsState.find((a) => a.category === 'savings') ||
        balances.customAccountsState[0];
      if (targetAcc) {
        targetAcc.balance += amount;
      }
    };

    // Sub-Routine 1: Mortgage & Real Estate
    const housingResult = calculateMortgageAndHousingForYear(
      age,
      spouseAge,
      i,
      housingParams,
      housingState,
      balances,
      isCouple,
      yearFraction,
      baseCalendarYear,
      elapsedYears
    );
    yearNotes.push(...housingResult.notes);

    const afterHousingBal = {
      pRrsp: balances.pRrsp,
      pTfsa: balances.pTfsa,
      pFhsa: balances.pFhsa,
      pNonReg: balances.pNonReg,
      sRrsp: balances.sRrsp,
      sTfsa: balances.sTfsa,
      sFhsa: balances.sFhsa,
      sNonReg: balances.sNonReg,
      custom: balances.customAccountsState.map((a) => a.balance)
    };

    // Sync FHSA active status: once closed or deployed, it remains closed
    if (!housingState.pFhsaActive) {
      contributionState.pFhsaActive = false;
    }
    if (!housingState.sFhsaActive) {
      contributionState.sFhsaActive = false;
    }

    // Sub-Routine 2: Advance Consumer & Fixed-Term Debts for this year
    const debtResult = calculateDebtsForYear(debtStates, age, inputs.debtStrategy, yearFraction);
    lifetimeDebtInterest += debtResult.totalInterestPaid;
    if (debtResult.newlyOriginatedDebtsThisYear.length > 0) {
      debtResult.newlyOriginatedDebtsThisYear.forEach((d) => {
        yearNotes.push(`💳 Future Debt Originated: ${d.name} ($${Math.round(d.amount).toLocaleString()} @ ${d.rate}% APR) — loan payments started.`);
      });
    }
    if (debtResult.paidOffDebtsThisYear.length > 0) {
      debtResult.paidOffDebtsThisYear.forEach((name) => {
        yearNotes.push(`💳 Debt Paid Off: ${name} fully amortized & paid off!`);
      });
    }

    // Sub-Routine 2B: Evaluate Discrete Life Events & Cash Flow Shocks for this age
    const lifeEventsResult = evaluateLifeEventsForYear(age, inflationFactor, inputs, isCouple);
    totalLifeEventInflows += lifeEventsResult.totalInflowNominal;
    totalLifeEventOutflows += lifeEventsResult.outflowNominal;

    // Sub-Routine 3: Contributions, Wage Growth & Discretionary Scaling Factor
    const contributionResult = calculateContributionsForYear(
      age,
      spouseAge,
      i,
      inputs,
      contributionState,
      balances,
      isCouple,
      spouse,
      inflationFactor,
      isPrimaryRetired,
      isSpouseRetired,
      housingParams.initialAnnualExpenses,
      simulationOptions?.stopContributionsAge,
      lifeEventsResult.hasEvents
        ? {
            pIncomeMultiplier: lifeEventsResult.pIncomeMultiplier,
            sIncomeMultiplier: lifeEventsResult.sIncomeMultiplier,
            taxableInflowNominal: !isPrimaryRetired ? lifeEventsResult.taxableInflowNominal : 0
          }
        : undefined,
      yearFraction,
      baseCalendarYear,
      wageGrowthYears
    );
    yearNotes.push(...contributionResult.notes);

    const afterContribFnBal = {
      pRrsp: balances.pRrsp,
      pTfsa: balances.pTfsa,
      pFhsa: balances.pFhsa,
      pNonReg: balances.pNonReg,
      sRrsp: balances.sRrsp,
      sTfsa: balances.sTfsa,
      sFhsa: balances.sFhsa,
      sNonReg: balances.sNonReg,
      custom: balances.customAccountsState.map((a) => a.balance)
    };

    const pIncomeLostThisYear = !isPrimaryRetired && lifeEventsResult.pIncomeMultiplier < 1
      ? Math.max(0, contributionState.pEmploymentIncome * yearFraction - contributionResult.pYearIncome)
      : 0;
    const sIncomeLostThisYear = isCouple && spouse && !isSpouseRetired && lifeEventsResult.sIncomeMultiplier < 1
      ? Math.max(0, contributionState.sEmploymentIncome * yearFraction - contributionResult.sYearIncome)
      : 0;
    const totalIncomeLostThisYear = pIncomeLostThisYear + sIncomeLostThisYear;

    // Sync FHSA active status back to housingState so future loop iterations never reactivate it
    if (!contributionState.pFhsaActive) {
      housingState.pFhsaActive = false;
    }
    if (!contributionState.sFhsaActive) {
      housingState.sFhsaActive = false;
    }

    // Sub-Routine 4: Separate Cash Outflows (Living Expenses, Rent/Mortgage, Debts, Discrete Life Event Shocks)
    const rentPaymentNominal = housingResult.rentPaidThisYear > 0 ? Math.round(housingResult.rentPaidThisYear * inflationFactor) : 0;
    const mortgagePaymentNominal = housingResult.mortgagePaidThisYear > 0 ? Math.round(housingResult.mortgagePaidThisYear) : 0;
    const rentOrMortgagePayment = rentPaymentNominal + mortgagePaymentNominal;
    const housingCostType: 'rent' | 'mortgage' | 'none' =
      mortgagePaymentNominal > 0 ? 'mortgage' : (rentPaymentNominal > 0 ? 'rent' : 'none');

    const fixedOwnershipNominal = (housingResult.propertyTaxPaidThisYear + housingResult.condoFeesPaidThisYear) * inflationFactor;
    const rentalIncomeNominal = Math.round((housingResult.rentalIncomeThisYear || 0) * inflationFactor);
    let livingExpensesNominal = 0;

    if (isRetired) {
      const retireBaseNominal = targetRetirementSpendingToday * inflationFactor * yearFraction;
      if (rentPaymentNominal > 0 && mortgagePaymentNominal === 0) {
        livingExpensesNominal = Math.max(0, Math.round(retireBaseNominal - rentOrMortgagePayment));
      } else if (rentPaymentNominal > 0) {
        livingExpensesNominal = Math.max(0, Math.round(retireBaseNominal - rentPaymentNominal + fixedOwnershipNominal));
      } else {
        livingExpensesNominal = Math.round(retireBaseNominal + fixedOwnershipNominal);
      }
    } else {
      const fixedUtilitiesNominal = housingParams.utilitiesMonthly * 12 * yearFraction * inflationFactor;
      const scaledDiscretionaryNominal =
        housingParams.discretionaryMonthly * 12 * yearFraction * inflationFactor * contributionResult.discretionaryScaleFactor;
      livingExpensesNominal = Math.round(fixedUtilitiesNominal + fixedOwnershipNominal + scaledDiscretionaryNominal);

      if (contributionResult.discretionaryScaleFactor < 0.99 && housingParams.discretionaryMonthly > 0) {
        const dropPct = Math.round((1 - contributionResult.discretionaryScaleFactor) * 100);
        if (i === 0 || (inputs.careerDisruption?.enabled && age === inputs.careerDisruption.shockAge) || (inputs.spouse?.careerDisruption?.enabled && spouseAge === inputs.spouse.careerDisruption.shockAge)) {
          yearNotes.push(
            `📉 Discretionary Living Adjustment (Age ${age}): Non-fixed discretionary spending scaled down ${dropPct}% to $${Math.round(scaledDiscretionaryNominal).toLocaleString()}/yr; fixed rent/mortgage, utilities & debts kept at 100%.`
          );
        }
      }
    }

    const targetSpendingNominal = livingExpensesNominal + rentOrMortgagePayment;
    // Net any optional gross rental income against non-living property carrying outflows, plus discrete life event outflows
    const totalOutflowsBeforeRental =
      targetSpendingNominal + debtResult.totalAnnualPayment + lifeEventsResult.outflowNominal;
    const totalOutflows = Math.max(0, totalOutflowsBeforeRental - rentalIncomeNominal);

    // Sub-Routine 5: Pre-Retirement Outflow Reconciliation & Surplus-to-Savings Sweep
    const sweepResult = reconcilePreRetirementOutflowsAndSurplus(
      age,
      spouseAge,
      inputs,
      spouse,
      isCouple,
      isPrimaryRetired,
      isSpouseRetired,
      inflationFactor,
      totalOutflows,
      contributionResult,
      contributionState,
      balances,
      simulationOptions?.stopContributionsAge,
      false,
      !isPrimaryRetired ? lifeEventsResult.totalInflowNominal : 0,
      !isPrimaryRetired ? lifeEventsResult.taxableInflowNominal : 0,
      yearFraction
    );
    let surplusSavedThisYear = sweepResult.surplusSaved;

    // Fund ANY pre-retirement cash flow shortfall by cascading through user-selected buffer accounts
    let preRetDeficitDraw: LiquidDeficitDrawResult | undefined;
    if (!isPrimaryRetired && sweepResult.unfundedDeficit > 1) {
      preRetDeficitDraw = fundLiquidCashDeficit(
        sweepResult.unfundedDeficit,
        balances,
        isCouple,
        province,
        age,
        contributionResult.pTaxable,
        bufferOrder,
        contributionResult.sTaxable,
        spouseAge,
        yearFraction
      );
      if (preRetDeficitDraw.pRrspWithdrawn > 0) {
        contributionResult.pTaxable += preRetDeficitDraw.pRrspWithdrawn;
        contributionResult.pTaxPaid += preRetDeficitDraw.pRrspTax;
      }
      if (isCouple && preRetDeficitDraw.sRrspWithdrawn > 0) {
        contributionResult.sTaxable += preRetDeficitDraw.sRrspWithdrawn;
        contributionResult.sTaxPaid += preRetDeficitDraw.sRrspTax;
      }
    }

    if (lifeEventsResult.hasEvents) {
      yearNotes.push(
        ...formatLifeEventYearNotes(age, lifeEventsResult, totalIncomeLostThisYear, preRetDeficitDraw)
      );
      if (preRetDeficitDraw && preRetDeficitDraw.remainingGap > 100) {
        yearNotes.push(
          ...formatCashflowBufferDrawNotes(age, { ...preRetDeficitDraw, nonRegWithdrawn: 0, tfsaWithdrawn: 0, rrspWithdrawn: 0 }, false, bufferOrder)
        );
      }
    } else if (preRetDeficitDraw && (preRetDeficitDraw.totalFunded > 1 || preRetDeficitDraw.remainingGap > 100)) {
      yearNotes.push(...formatCashflowBufferDrawNotes(age, preRetDeficitDraw, false, bufferOrder));
    }

    const afterPreRetBufferBal = {
      pRrsp: balances.pRrsp,
      pTfsa: balances.pTfsa,
      pFhsa: balances.pFhsa,
      pNonReg: balances.pNonReg,
      sRrsp: balances.sRrsp,
      sTfsa: balances.sTfsa,
      sFhsa: balances.sFhsa,
      sNonReg: balances.sNonReg,
      custom: balances.customAccountsState.map((a) => a.balance)
    };
    const customPreRetContribs = balances.customAccountsState.map((a) =>
      isPrimaryRetired ? 0 : (a.currentContribution || 0)
    );

    // Sub-Routine 6: Investment Returns, Yield Drag, GIC Maturity & Stress Testing
    const investmentResult = calculateInvestmentReturnsForYear(
      age,
      retirementAge,
      i,
      inputs,
      balances,
      {
        pRrspContrib: contributionResult.pRrspContrib,
        pTfsaContrib: contributionResult.pTfsaContrib,
        pFhsaContrib: contributionResult.pFhsaContrib,
        pNonRegContrib: contributionResult.pNonRegContrib,
        sRrspContrib: contributionResult.sRrspContrib,
        sTfsaContrib: contributionResult.sTfsaContrib,
        sFhsaContrib: contributionResult.sFhsaContrib,
        sNonRegContrib: contributionResult.sNonRegContrib
      },
      isRetired,
      isPrimaryRetired,
      stressTest,
      yearFraction,
      baseCalendarYear
    );
    yearNotes.push(...investmentResult.notes);
    lifetimeInvestmentGrowth += investmentResult.totalGrowth;

    const afterReturnsCustom = balances.customAccountsState.map((a) => a.balance);
    const customInterestEarned = balances.customAccountsState.map((_, idx) =>
      afterReturnsCustom[idx] - afterPreRetBufferBal.custom[idx] - customPreRetContribs[idx]
    );
    let customAfterDecum = [...afterReturnsCustom];
    let customAfterRetBuffer = [...afterReturnsCustom];
    let customRetSurplusContrib = balances.customAccountsState.map(() => 0);
    let customMeltdownReinvestIn = balances.customAccountsState.map(() => 0);
    let pRetSurplusTfsaIn = 0;
    let sRetSurplusTfsaIn = 0;
    let pRetSurplusNonRegIn = 0;
    let sRetSurplusNonRegIn = 0;
    let pMeltdownDrawAmt = 0;
    let sMeltdownDrawAmt = 0;
    let pMeltdownTfsaIn = 0;
    let sMeltdownTfsaIn = 0;
    let pMeltdownNonRegIn = 0;
    let sMeltdownNonRegIn = 0;

    // Decumulation & Retirement Cashflow variables
    let pensions: GovernmentPensionsResult = { pCppIncome: 0, sCppIncome: 0, pGrossOas: 0, sGrossOas: 0 };
    let pRrspWithdrawal = preRetDeficitDraw?.pRrspWithdrawn ?? 0;
    let sRrspWithdrawal = preRetDeficitDraw?.sRrspWithdrawn ?? 0;
    let pRrifWithdrawal = 0;
    let sRrifWithdrawal = 0;
    let pTfsaWithdrawal = preRetDeficitDraw?.pTfsaWithdrawn ?? 0;
    let sTfsaWithdrawal = preRetDeficitDraw?.sTfsaWithdrawn ?? 0;
    let pNonRegWithdrawal = preRetDeficitDraw?.pNonRegWithdrawn ?? 0;
    let sNonRegWithdrawal = preRetDeficitDraw?.sNonRegWithdrawn ?? 0;
    let retDeficitDraw: LiquidDeficitDrawResult | undefined;
    const isPrimaryRrif = age >= 72;
    const isSpouseRrif = Boolean(isCouple && spouse && spouseAge !== undefined && spouseAge >= 72);
    let isRrifMandatory = Boolean(isPrimaryRrif || isSpouseRrif);
    let rrifMinimumWithdrawal = 0;
    let isRrifMinMet = true;

    let pTaxable = contributionResult.pTaxable;
    let sTaxable = contributionResult.sTaxable;
    let pTaxPaid = contributionResult.pTaxPaid;
    let sTaxPaid = contributionResult.sTaxPaid;
    let pOasClawback = 0;
    let sOasClawback = 0;
    let pNetOas = 0;
    let sNetOas = 0;
    let cashflowGap = preRetDeficitDraw?.remainingGap ?? 0;
    let surplusReinvestedThisYear = 0;

    if (isRetired) {
      totalRetirementYears++;
      sumAnnualRetirementSpend += targetSpendingNominal;

      // Sub-Routine 4A: Government Pensions
      pensions = calculateGovernmentPensionsForYear(age, spouseAge, inputs, isCouple, spouse, inflationFactor, yearFraction);
      lifetimeCppReceived += pensions.pCppIncome + pensions.sCppIncome;

      const guaranteedCash =
        pensions.pCppIncome +
        pensions.pGrossOas +
        pensions.sCppIncome +
        pensions.sGrossOas +
        lifeEventsResult.taxFreeInflowNominal +
        lifeEventsResult.taxableInflowNominal +
        (!isSpouseRetired ? contributionResult.sYearIncome - contributionResult.sTaxPaid : 0);

      // Sub-Routine 4B: Decumulation Sequencing (funds totalOutflows = living + rent/mortgage + consumer debt + life event shocks)
      const decumulationResult = calculateDecumulationForYear(
        age,
        spouseAge,
        i,
        totalOutflows,
        guaranteedCash,
        drawdownStrategy,
        balances,
        isCouple,
        spouse,
        inflationFactor,
        {
          startAge: inputs.meltdownStartAge ?? inputs.retirementAge,
          targetStrategy: inputs.meltdownTargetStrategy ?? 'bracket1'
        },
        yearFraction,
        baseCalendarYear
      );

      pRrspWithdrawal = decumulationResult.pRrspWithdrawal;
      sRrspWithdrawal = decumulationResult.sRrspWithdrawal;
      pRrifWithdrawal = decumulationResult.pRrifWithdrawal;
      sRrifWithdrawal = decumulationResult.sRrifWithdrawal;
      pTfsaWithdrawal = decumulationResult.pTfsaWithdrawal;
      sTfsaWithdrawal = decumulationResult.sTfsaWithdrawal;
      pNonRegWithdrawal = decumulationResult.pNonRegWithdrawal;
      sNonRegWithdrawal = decumulationResult.sNonRegWithdrawal;
      rrifMinimumWithdrawal = decumulationResult.rrifMinimumWithdrawal;
      isRrifMandatory = decumulationResult.isRrifMandatory;
      isRrifMinMet = decumulationResult.isRrifMinMet;
      customAfterDecum = balances.customAccountsState.map((a) => a.balance);
      customAfterRetBuffer = [...customAfterDecum];

      // Sub-Routine 4C: Retirement Taxes, T1032 Splitting & Cashflow Gap
      const taxCashflowResult = calculateRetirementTaxesAndCashflow(
        age,
        spouseAge,
        i,
        pensions,
        {
          pRrspWithdrawal: pRrspWithdrawal + pRrifWithdrawal,
          sRrspWithdrawal: sRrspWithdrawal + sRrifWithdrawal,
          pTfsaWithdrawal,
          sTfsaWithdrawal,
          pNonRegWithdrawal,
          sNonRegWithdrawal
        },
        totalOutflows,
        province,
        isCouple,
        spouse,
        inflationFactor,
        yearFraction
      );

      pTaxable = taxCashflowResult.pTaxable;
      sTaxable = taxCashflowResult.sTaxable;
      pOasClawback = taxCashflowResult.pOasClawback;
      sOasClawback = taxCashflowResult.sOasClawback;
      pNetOas = taxCashflowResult.pNetOas;
      sNetOas = taxCashflowResult.sNetOas;
      pTaxPaid = taxCashflowResult.pTaxPaid;
      sTaxPaid = taxCashflowResult.sTaxPaid;

      let retLifeEventTaxDelta = 0;
      if (lifeEventsResult.taxableInflowNominal > 0) {
        const taxWithEvent = calculateProratedCanadianTax(
          pTaxable + lifeEventsResult.taxableInflowNominal,
          province,
          age,
          0,
          yearFraction
        ).totalTax;
        retLifeEventTaxDelta = Math.max(0, taxWithEvent - pTaxPaid);
        pTaxable += lifeEventsResult.taxableInflowNominal;
        pTaxPaid += retLifeEventTaxDelta;
      }

      const netRetirementLifeEventCash =
        lifeEventsResult.taxFreeInflowNominal +
        Math.max(0, lifeEventsResult.taxableInflowNominal - retLifeEventTaxDelta);
      const spouseWorkingAfterTax = !isSpouseRetired ? Math.max(0, contributionResult.sYearIncome - contributionResult.sTaxPaid) : 0;
      const netAvailableForOutflows = Math.max(
        0,
        taxCashflowResult.netSpendableCashflow + spouseWorkingAfterTax + netRetirementLifeEventCash
      );
      cashflowGap = Math.max(0, totalOutflows - netAvailableForOutflows);

      // If retirement cashflow still has a shortfall after primary drawdown strategy,
      // cascade through user-selected buffer accounts to cover the gap before declaring shortfall
      if (cashflowGap > 1) {
        retDeficitDraw = fundLiquidCashDeficit(
          cashflowGap,
          balances,
          isCouple,
          province,
          age,
          pTaxable,
          bufferOrder,
          sTaxable,
          spouseAge,
          yearFraction
        );

        pNonRegWithdrawal += retDeficitDraw.pNonRegWithdrawn;
        sNonRegWithdrawal += retDeficitDraw.sNonRegWithdrawn;
        pTfsaWithdrawal += retDeficitDraw.pTfsaWithdrawn;
        sTfsaWithdrawal += retDeficitDraw.sTfsaWithdrawn;

        if (isPrimaryRrif) {
          pRrifWithdrawal += retDeficitDraw.pRrspWithdrawn;
        } else {
          pRrspWithdrawal += retDeficitDraw.pRrspWithdrawn;
        }
        if (isSpouseRrif) {
          sRrifWithdrawal += retDeficitDraw.sRrspWithdrawn;
        } else {
          sRrspWithdrawal += retDeficitDraw.sRrspWithdrawn;
        }

        if (retDeficitDraw.pRrspWithdrawn > 0) {
          pTaxable += retDeficitDraw.pRrspWithdrawn;
          pTaxPaid += retDeficitDraw.pRrspTax;
        }
        if (isCouple && retDeficitDraw.sRrspWithdrawn > 0) {
          sTaxable += retDeficitDraw.sRrspWithdrawn;
          sTaxPaid += retDeficitDraw.sRrspTax;
        }

        cashflowGap = retDeficitDraw.remainingGap;
        if (retDeficitDraw.totalFunded > 100 || retDeficitDraw.remainingGap > 100) {
          yearNotes.push(...formatCashflowBufferDrawNotes(age, retDeficitDraw, true, bufferOrder));
        }
        customAfterRetBuffer = balances.customAccountsState.map((a) => a.balance);
      }

      lifetimeOasReceived += pNetOas + sNetOas;
      yearNotes.push(...taxCashflowResult.notes);

      // Reinvest unspent surplus after-tax cashflow (e.g., from early RRSP meltdown or high pensions)
      // into TFSA up to annual limit, then Non-Registered accounts
      if (netAvailableForOutflows > totalOutflows) {
        const surplus = netAvailableForOutflows - totalOutflows;
        surplusReinvestedThisYear = surplus;
        surplusSavedThisYear += surplus;
        const tfsaAnnualLimit = 7000 * inflationFactor * yearFraction;
        const pTfsaReinvest = Math.min(surplus * (isCouple ? 0.5 : 1.0), tfsaAnnualLimit);
        const sTfsaReinvest = isCouple && spouse ? Math.min(surplus * 0.5, tfsaAnnualLimit) : 0;
        balances.pTfsa += pTfsaReinvest;
        balances.sTfsa += sTfsaReinvest;
        contributionResult.pTfsaContrib += pTfsaReinvest;
        contributionResult.sTfsaContrib += sTfsaReinvest;
        pRetSurplusTfsaIn = pTfsaReinvest;
        sRetSurplusTfsaIn = sTfsaReinvest;

        const remSurplus = Math.max(0, surplus - (pTfsaReinvest + sTfsaReinvest));
        if (remSurplus > 0) {
          const preCustomSurplus = balances.customAccountsState.map((a) => a.balance);
          if (isCouple && spouse) {
            balances.pNonReg += remSurplus / 2;
            balances.sNonReg += remSurplus / 2;
            contributionResult.pNonRegContrib += remSurplus / 2;
            contributionResult.sNonRegContrib += remSurplus / 2;
            pRetSurplusNonRegIn = remSurplus / 2;
            sRetSurplusNonRegIn = remSurplus / 2;
            creditPrimaryCustomNonReg(remSurplus / 2);
          } else {
            balances.pNonReg += remSurplus;
            contributionResult.pNonRegContrib += remSurplus;
            pRetSurplusNonRegIn = remSurplus;
            creditPrimaryCustomNonReg(remSurplus);
          }
          customRetSurplusContrib = balances.customAccountsState.map((a, idx) =>
            Math.max(0, a.balance - preCustomSurplus[idx])
          );
        }
        if (drawdownStrategy === 'rrsp_meltdown' && surplus > 500) {
          yearNotes.push(`Reinvested $${Math.round(surplus).toLocaleString()} after-tax RRSP meltdown surplus ($${Math.round(pTfsaReinvest + sTfsaReinvest).toLocaleString()} to TFSA, $${Math.round(remSurplus).toLocaleString()} to Non-Reg).`);
        }
      }
    } else if (
      yearFraction > 0 &&
      inputs.drawdownStrategy === 'rrsp_meltdown' &&
      age >= (inputs.meltdownStartAge ?? inputs.retirementAge) &&
      age < 72 &&
      (balances.pRrsp > 0 || (isCouple && spouse && balances.sRrsp > 0))
    ) {
      // Pre-Retirement Strategic RRSP Meltdown (active at meltdownStartAge e.g. Age 55 before planned retirement)
      const meltdownTarget = inputs.meltdownTargetStrategy ?? 'bracket1';
      const yearsRemaining = Math.max(1, 72 - age);
      const sYearsRemaining = isCouple && spouse && spouseAge !== undefined ? Math.max(1, 72 - spouseAge) : yearsRemaining;

      let pTargetCeiling = 57375 * inflationFactor * yearFraction;
      let sTargetCeiling = 57375 * inflationFactor * yearFraction;
      if (meltdownTarget === 'bracket1') {
        pTargetCeiling = 57375 * inflationFactor * yearFraction;
        sTargetCeiling = 57375 * inflationFactor * yearFraction;
      } else if (meltdownTarget === 'oas_threshold') {
        pTargetCeiling = 93208 * inflationFactor * yearFraction;
        sTargetCeiling = 93208 * inflationFactor * yearFraction;
      } else {
        pTargetCeiling = Math.max(25000 * inflationFactor, balances.pRrsp / yearsRemaining) * yearFraction;
        sTargetCeiling = Math.max(25000 * inflationFactor, (isCouple && spouse ? balances.sRrsp : 0) / sYearsRemaining) * yearFraction;
      }

      // Primary RRSP Meltdown Draw (additive to any cashflow deficit buffer draw)
      let pMeltdownDraw = 0;
      if (balances.pRrsp > 0) {
        const pEarned = contributionResult.pYearIncome;
        const pRoom = meltdownTarget === 'even_meltdown' ? pTargetCeiling : Math.max(0, pTargetCeiling - pEarned);
        const pMinSlice = (balances.pRrsp / yearsRemaining) * yearFraction;
        const pTargetDraw = Math.max(pRoom, pMinSlice);
        pMeltdownDraw = Math.min(balances.pRrsp, pTargetDraw);
        balances.pRrsp -= pMeltdownDraw;
        pRrspWithdrawal += pMeltdownDraw;
      }

      // Spouse RRSP Meltdown Draw
      let sMeltdownDraw = 0;
      if (isCouple && spouse && spouseAge !== undefined && spouseAge < 72 && balances.sRrsp > 0) {
        const sEarned = contributionResult.sYearIncome;
        const sRoom = meltdownTarget === 'even_meltdown' ? sTargetCeiling : Math.max(0, sTargetCeiling - sEarned);
        const sMinSlice = (balances.sRrsp / sYearsRemaining) * yearFraction;
        const sTargetDraw = Math.max(sRoom, sMinSlice);
        sMeltdownDraw = Math.min(balances.sRrsp, sTargetDraw);
        balances.sRrsp -= sMeltdownDraw;
        sRrspWithdrawal += sMeltdownDraw;
      }

      // Recalculate Canadian Taxes on Total Taxable (existing taxable + meltdown RRSP withdrawal)
      const pNewTaxable = pTaxable + pMeltdownDraw;
      const pNewTax = calculateProratedCanadianTax(pNewTaxable, province, age, 0, yearFraction).totalTax;
      const additionalPTax = Math.max(0, pNewTax - pTaxPaid);
      pTaxable = pNewTaxable;
      pTaxPaid = pNewTax;

      let additionalSTax = 0;
      if (isCouple && spouse && spouseAge !== undefined) {
        const sNewTaxable = sTaxable + sMeltdownDraw;
        const sNewTax = calculateProratedCanadianTax(sNewTaxable, province, spouseAge, 0, yearFraction).totalTax;
        additionalSTax = Math.max(0, sNewTax - sTaxPaid);
        sTaxable = sNewTaxable;
        sTaxPaid = sNewTax;
      }

      // Net after-tax proceeds from RRSP meltdown withdrawal
      const pNetProceeds = Math.max(0, pMeltdownDraw - additionalPTax);
      const sNetProceeds = Math.max(0, sMeltdownDraw - additionalSTax);
      const totalNetSurplus = pNetProceeds + sNetProceeds;

      // Reinvest into TFSA (up to available room) and Non-Registered account
      const tfsaAnnualLimit = 7000 * inflationFactor * yearFraction;
      const pTfsaRoom = Math.max(0, tfsaAnnualLimit - contributionResult.pTfsaContrib);
      const pTfsaReinvest = Math.min(pNetProceeds, pTfsaRoom);
      balances.pTfsa += pTfsaReinvest;
      const pNonRegReinvest = pNetProceeds - pTfsaReinvest;
      const preCustomMeltdown = balances.customAccountsState.map((a) => a.balance);
      balances.pNonReg += pNonRegReinvest;
      creditPrimaryCustomNonReg(pNonRegReinvest);
      customMeltdownReinvestIn = balances.customAccountsState.map((a, idx) =>
        Math.max(0, a.balance - preCustomMeltdown[idx])
      );

      let sTfsaReinvest = 0;
      let sNonRegReinvest = 0;
      if (isCouple && spouse) {
        const sTfsaRoom = Math.max(0, tfsaAnnualLimit - contributionResult.sTfsaContrib);
        sTfsaReinvest = Math.min(sNetProceeds, sTfsaRoom);
        balances.sTfsa += sTfsaReinvest;
        sNonRegReinvest = sNetProceeds - sTfsaReinvest;
        balances.sNonReg += sNonRegReinvest;
      }

      pMeltdownDrawAmt = pMeltdownDraw;
      sMeltdownDrawAmt = sMeltdownDraw;
      pMeltdownTfsaIn = pTfsaReinvest;
      sMeltdownTfsaIn = sTfsaReinvest;
      pMeltdownNonRegIn = pNonRegReinvest;
      sMeltdownNonRegIn = sNonRegReinvest;

      surplusReinvestedThisYear = totalNetSurplus;

      const totalWithdrawal = pMeltdownDraw + sMeltdownDraw;
      const totalTaxPaidOnDraw = additionalPTax + additionalSTax;
      const totalNonRegAdded = pNonRegReinvest + sNonRegReinvest;
      const totalTfsaAdded = pTfsaReinvest + sTfsaReinvest;

      if (totalWithdrawal > 1) {
        yearNotes.push(
          `Strategic RRSP Meltdown (Age ${age}): Withdrew $${Math.round(totalWithdrawal).toLocaleString()} from RRSP ($${Math.round(totalTaxPaidOnDraw).toLocaleString()} tax paid). Reinvested after-tax net $${Math.round(totalNetSurplus).toLocaleString()} directly into Non-Registered ($${Math.round(totalNonRegAdded).toLocaleString()})${totalTfsaAdded > 0 ? ` and TFSA ($${Math.round(totalTfsaAdded).toLocaleString()})` : ''} to continue compounding.`
        );
      }
    }

    const totalTaxPaid = pTaxPaid + sTaxPaid;
    lifetimeTaxesPaid += totalTaxPaid;
    if (isRetired) {
      sumEffectiveTaxInRetirement += (pTaxable + sTaxable > 0 ? totalTaxPaid / (pTaxable + sTaxable) : 0);
    }

    const currentLiquidPortfolio = balances.pRrsp + balances.pTfsa + balances.pFhsa + balances.pNonReg +
      balances.sRrsp + balances.sTfsa + balances.sFhsa + balances.sNonReg;
    const currentTotalNetWorth = currentLiquidPortfolio + housingResult.userRealEstateShare - debtResult.totalRemainingBalance;

    if (currentTotalNetWorth > peakNetWorth) {
      peakNetWorth = currentTotalNetWorth;
      peakNetWorthAge = age;
    }

    if (age === retirementAge - 1 || (currentAge === retirementAge && i === 0)) {
      netWorthAtRetirement = currentTotalNetWorth;
      liquidNetWorthAtRetirement = currentLiquidPortfolio;
      homeEquityAtRetirement = housingResult.userRealEstateShare;
      debtAtRetirement = debtResult.totalRemainingBalance;
    }

    const activeDeficitDraw = isRetired ? retDeficitDraw : preRetDeficitDraw;
    const deficitBufferNonReg = activeDeficitDraw?.nonRegWithdrawn ?? 0;
    const deficitBufferTfsa = activeDeficitDraw?.tfsaWithdrawn ?? 0;
    const deficitBufferRrsp = activeDeficitDraw?.rrspWithdrawn ?? 0;
    const deficitBufferRrspTax = activeDeficitDraw?.rrspWithdrawalTax ?? 0;
    const deficitBufferDrawTotal = deficitBufferNonReg + deficitBufferTfsa + deficitBufferRrsp;
    const isEarlyDepletionYear = Boolean(!isRetired && deficitBufferDrawTotal > 1);

    if (isEarlyDepletionYear) {
      if (earlyDepletionStartAge === null) {
        earlyDepletionStartAge = age;
        earlyDepletionStartYear = yearNumber;
      }
      earlyDepletionYearsCount++;
      totalEarlyDepletionDrawn += deficitBufferDrawTotal;
      earlyDepletionNonRegTotal += deficitBufferNonReg;
      earlyDepletionTfsaTotal += deficitBufferTfsa;
      earlyDepletionRrspTotal += deficitBufferRrsp;
    }

    if (cashflowGap > 100) {
      if (firstUnfundedCashflowAge === null) {
        firstUnfundedCashflowAge = age;
      }
      unfundedCashflowYearsCount++;
      totalUnfundedCashflowGap += cashflowGap;
      if (isRetired) {
        retirementShortfallYearsCount++;
      }
    }

    // Liquid solvency check: retirement depletion triggers when liquid reserves fail to cover retirement expenses
    // (unsold home equity cannot fund annual living outflows without selling)
    if (
      isRetired &&
      depletionAge === null &&
      (cashflowGap > 100 || (currentLiquidPortfolio <= 0 && currentTotalNetWorth <= 0 && age > retirementAge))
    ) {
      depletionAge = age;
      if (cashflowGap > 100) {
        yearNotes.push(
          `🚨 Age ${age}: Liquid accounts depleted — $${Math.round(cashflowGap).toLocaleString()} retirement cash flow shortfall begins${housingResult.userRealEstateShare > 0 ? ' (unsold home equity is illiquid)' : ''}.`
        );
      } else {
        yearNotes.push(`Age ${age}: Household portfolio and assets depleted. Shortfall starts.`);
      }
    }

    if (age === 71 && (balances.pRrsp > 0 || (isCouple && spouse && balances.sRrsp > 0))) {
      yearNotes.push(`Age 71: Mandatory CRA RRSP to RRIF conversion by Dec 31.`);
    }
    if (age >= 72 && rrifMinimumWithdrawal > 0) {
      yearNotes.push(`Age ${age}: Statutory CRA RRIF minimum withdrawal guideline ($${Math.round(rrifMinimumWithdrawal).toLocaleString()}) active.`);
    }

    const yearTotalWithdrawals =
      pRrspWithdrawal +
      sRrspWithdrawal +
      pRrifWithdrawal +
      sRrifWithdrawal +
      pTfsaWithdrawal +
      sTfsaWithdrawal +
      pNonRegWithdrawal +
      sNonRegWithdrawal;
    const totalYearContributions =
      contributionResult.pRrspContrib +
      contributionResult.sRrspContrib +
      contributionResult.pTfsaContrib +
      contributionResult.sTfsaContrib +
      contributionResult.pFhsaContrib +
      contributionResult.sFhsaContrib +
      contributionResult.pNonRegContrib +
      contributionResult.sNonRegContrib;

    const ledgerInflow =
      contributionResult.pYearIncome +
      contributionResult.sYearIncome +
      pensions.pCppIncome +
      pensions.sCppIncome +
      pNetOas +
      sNetOas +
      yearTotalWithdrawals +
      lifeEventsResult.totalInflowNominal;

    // Consistent ledger surplus: Inflows - Total Outflows (Living + Rent/Mortgage + Debts + Life Events) - CRA Income Tax
    const unifiedNetCashSurplus = ledgerInflow - totalOutflows - totalTaxPaid;

    const isMeltdownActiveThisPlan = drawdownStrategy === 'rrsp_meltdown';
    const meltdownStartAge = inputs.meltdownStartAge ?? inputs.retirementAge;
    const isRrspMeltdownStartMilestone = Boolean(isMeltdownActiveThisPlan && age === meltdownStartAge);
    const isRrspMeltdownActive = Boolean(isMeltdownActiveThisPlan && age >= meltdownStartAge && age < 72 && (pRrspWithdrawal + sRrspWithdrawal > 0));
    const rrspMeltdownDrawdown = isRrspMeltdownActive ? Math.round(pRrspWithdrawal + sRrspWithdrawal) : 0;

    // Build penny-exact annual roll-forward ledgers for every tracked account
    const buildRollforward = (
      startingBalance: number,
      contributions: number,
      transfersIn: number,
      withdrawals: number,
      interestEarned: number,
      closingBalance: number,
      extras?: Partial<AccountAnnualRollforward>
    ): AccountAnnualRollforward => ({
      startingBalance,
      contributions,
      transfersIn,
      withdrawals,
      interestEarned,
      closingBalance,
      ...(extras || {})
    });

    const sumRollforward = (a: AccountAnnualRollforward, b: AccountAnnualRollforward): AccountAnnualRollforward => ({
      startingBalance: a.startingBalance + b.startingBalance,
      contributions: a.contributions + b.contributions,
      transfersIn: a.transfersIn + b.transfersIn,
      withdrawals: a.withdrawals + b.withdrawals,
      interestEarned: a.interestEarned + b.interestEarned,
      closingBalance: a.closingBalance + b.closingBalance,
      employerMatch: (a.employerMatch || 0) + (b.employerMatch || 0) || undefined,
      bufferDraw: (a.bufferDraw || 0) + (b.bufferDraw || 0) || undefined,
      housingDraw: (a.housingDraw || 0) + (b.housingDraw || 0) || undefined,
      meltdownDraw: (a.meltdownDraw || 0) + (b.meltdownDraw || 0) || undefined,
      meltdownReinvestIn: (a.meltdownReinvestIn || 0) + (b.meltdownReinvestIn || 0) || undefined,
      fhsaRolloverIn: (a.fhsaRolloverIn || 0) + (b.fhsaRolloverIn || 0) || undefined,
      fhsaRolloverOut: (a.fhsaRolloverOut || 0) + (b.fhsaRolloverOut || 0) || undefined,
      homeSaleIn: (a.homeSaleIn || 0) + (b.homeSaleIn || 0) || undefined,
      retirementSurplusIn: (a.retirementSurplusIn || 0) + (b.retirementSurplusIn || 0) || undefined
    });

    const pRrspHousingDraw = Math.max(0, startBal.pRrsp - afterHousingBal.pRrsp);
    const pRrspFhsaIn = Math.max(0, afterContribFnBal.pRrsp - afterHousingBal.pRrsp);
    const pRrspBufferDraw = (preRetDeficitDraw?.pRrspWithdrawn ?? 0) + (retDeficitDraw?.pRrspWithdrawn ?? 0);
    const pRrspTotalWdr = pRrspHousingDraw + pRrspWithdrawal + pRrifWithdrawal;
    const primaryRrspRoll = buildRollforward(
      startBal.pRrsp,
      contributionResult.pRrspContrib,
      pRrspFhsaIn,
      pRrspTotalWdr,
      investmentResult.pRrspGrowth,
      balances.pRrsp,
      {
        employerMatch: contributionResult.pEmployerMatch || undefined,
        bufferDraw: pRrspBufferDraw || undefined,
        housingDraw: pRrspHousingDraw || undefined,
        meltdownDraw: pMeltdownDrawAmt || undefined,
        fhsaRolloverIn: pRrspFhsaIn || undefined
      }
    );

    const pTfsaHousingDraw = Math.max(0, startBal.pTfsa - afterHousingBal.pTfsa);
    const pTfsaBufferDraw = (preRetDeficitDraw?.pTfsaWithdrawn ?? 0) + (retDeficitDraw?.pTfsaWithdrawn ?? 0);
    const primaryTfsaRoll = buildRollforward(
      startBal.pTfsa,
      contributionResult.pTfsaContrib,
      pMeltdownTfsaIn,
      pTfsaHousingDraw + pTfsaWithdrawal,
      investmentResult.pTfsaGrowth,
      balances.pTfsa,
      {
        bufferDraw: pTfsaBufferDraw || undefined,
        housingDraw: pTfsaHousingDraw || undefined,
        meltdownReinvestIn: pMeltdownTfsaIn || undefined,
        retirementSurplusIn: pRetSurplusTfsaIn || undefined
      }
    );

    const pFhsaHousingDraw = Math.max(0, startBal.pFhsa - afterHousingBal.pFhsa);
    const pFhsaRolloverOut = Math.max(0, afterHousingBal.pFhsa - afterContribFnBal.pFhsa);
    const primaryFhsaRoll = buildRollforward(
      startBal.pFhsa,
      contributionResult.pFhsaContrib,
      0,
      pFhsaHousingDraw + pFhsaRolloverOut,
      investmentResult.pFhsaGrowth,
      balances.pFhsa,
      {
        housingDraw: pFhsaHousingDraw || undefined,
        fhsaRolloverOut: pFhsaRolloverOut || undefined
      }
    );

    const pNonRegHomeSaleIn = Math.max(0, afterHousingBal.pNonReg - startBal.pNonReg);
    const pNonRegHousingDraw = Math.max(0, startBal.pNonReg - afterHousingBal.pNonReg);
    const pNonRegBufferDraw = (preRetDeficitDraw?.pNonRegWithdrawn ?? 0) + (retDeficitDraw?.pNonRegWithdrawn ?? 0);
    const pNonRegContribActual = hasCustomNonReg
      ? customPreRetContribs.reduce((s, c) => s + c, 0) + customRetSurplusContrib.reduce((s, c) => s + c, 0)
      : contributionResult.pNonRegContrib;
    const primaryNonRegRoll = buildRollforward(
      startBal.pNonReg,
      pNonRegContribActual,
      pNonRegHomeSaleIn + pMeltdownNonRegIn,
      pNonRegHousingDraw + pNonRegWithdrawal,
      investmentResult.pNonRegGrowth,
      balances.pNonReg,
      {
        bufferDraw: pNonRegBufferDraw || undefined,
        housingDraw: pNonRegHousingDraw || undefined,
        homeSaleIn: pNonRegHomeSaleIn || undefined,
        meltdownReinvestIn: pMeltdownNonRegIn || undefined,
        retirementSurplusIn: pRetSurplusNonRegIn || undefined
      }
    );

    const sRrspHousingDraw = Math.max(0, startBal.sRrsp - afterHousingBal.sRrsp);
    const sRrspFhsaIn = Math.max(0, afterContribFnBal.sRrsp - afterHousingBal.sRrsp);
    const sRrspBufferDraw = (preRetDeficitDraw?.sRrspWithdrawn ?? 0) + (retDeficitDraw?.sRrspWithdrawn ?? 0);
    const spouseRrspRoll = buildRollforward(
      startBal.sRrsp,
      contributionResult.sRrspContrib,
      sRrspFhsaIn,
      sRrspHousingDraw + sRrspWithdrawal + sRrifWithdrawal,
      investmentResult.sRrspGrowth,
      balances.sRrsp,
      {
        employerMatch: contributionResult.sEmployerMatch || undefined,
        bufferDraw: sRrspBufferDraw || undefined,
        housingDraw: sRrspHousingDraw || undefined,
        meltdownDraw: sMeltdownDrawAmt || undefined,
        fhsaRolloverIn: sRrspFhsaIn || undefined
      }
    );

    const sTfsaHousingDraw = Math.max(0, startBal.sTfsa - afterHousingBal.sTfsa);
    const sTfsaBufferDraw = (preRetDeficitDraw?.sTfsaWithdrawn ?? 0) + (retDeficitDraw?.sTfsaWithdrawn ?? 0);
    const spouseTfsaRoll = buildRollforward(
      startBal.sTfsa,
      contributionResult.sTfsaContrib,
      sMeltdownTfsaIn,
      sTfsaHousingDraw + sTfsaWithdrawal,
      investmentResult.sTfsaGrowth,
      balances.sTfsa,
      {
        bufferDraw: sTfsaBufferDraw || undefined,
        housingDraw: sTfsaHousingDraw || undefined,
        meltdownReinvestIn: sMeltdownTfsaIn || undefined,
        retirementSurplusIn: sRetSurplusTfsaIn || undefined
      }
    );

    const sFhsaHousingDraw = Math.max(0, startBal.sFhsa - afterHousingBal.sFhsa);
    const sFhsaRolloverOut = Math.max(0, afterHousingBal.sFhsa - afterContribFnBal.sFhsa);
    const spouseFhsaRoll = buildRollforward(
      startBal.sFhsa,
      contributionResult.sFhsaContrib,
      0,
      sFhsaHousingDraw + sFhsaRolloverOut,
      investmentResult.sFhsaGrowth,
      balances.sFhsa,
      {
        housingDraw: sFhsaHousingDraw || undefined,
        fhsaRolloverOut: sFhsaRolloverOut || undefined
      }
    );

    const sNonRegHomeSaleIn = Math.max(0, afterHousingBal.sNonReg - startBal.sNonReg);
    const sNonRegHousingDraw = Math.max(0, startBal.sNonReg - afterHousingBal.sNonReg);
    const sNonRegBufferDraw = (preRetDeficitDraw?.sNonRegWithdrawn ?? 0) + (retDeficitDraw?.sNonRegWithdrawn ?? 0);
    const spouseNonRegRoll = buildRollforward(
      startBal.sNonReg,
      contributionResult.sNonRegContrib,
      sNonRegHomeSaleIn + sMeltdownNonRegIn,
      sNonRegHousingDraw + sNonRegWithdrawal,
      investmentResult.sNonRegGrowth,
      balances.sNonReg,
      {
        bufferDraw: sNonRegBufferDraw || undefined,
        housingDraw: sNonRegHousingDraw || undefined,
        homeSaleIn: sNonRegHomeSaleIn || undefined,
        meltdownReinvestIn: sMeltdownNonRegIn || undefined,
        retirementSurplusIn: sRetSurplusNonRegIn || undefined
      }
    );

    const customNonRegLedgers: CustomNonRegAccountRollforward[] | undefined = hasCustomNonReg
      ? balances.customAccountsState.map((acc, idx) => {
          const cStart = startBal.custom[idx] ?? 0;
          const cAfterHousing = afterHousingBal.custom[idx] ?? cStart;
          const cAfterContribFn = afterContribFnBal.custom[idx] ?? cAfterHousing;
          const cAfterPreRetBuf = afterPreRetBufferBal.custom[idx] ?? cAfterContribFn;
          const cAfterReturns = afterReturnsCustom[idx] ?? cAfterPreRetBuf;
          const cAfterDecum = customAfterDecum[idx] ?? cAfterReturns;
          const cAfterRetBuf = customAfterRetBuffer[idx] ?? cAfterDecum;

          const cHomeSaleIn = Math.max(0, cAfterHousing - cStart);
          const cHousingDraw = Math.max(0, cStart - cAfterHousing);
          const cPreBufDraw = Math.max(0, cAfterContribFn - cAfterPreRetBuf);
          const cDecumDraw = Math.max(0, cAfterReturns - cAfterDecum);
          const cRetBufDraw = Math.max(0, cAfterDecum - cAfterRetBuf);
          const cContrib = (customPreRetContribs[idx] || 0) + (customRetSurplusContrib[idx] || 0);
          const cMeltdownIn = customMeltdownReinvestIn[idx] || 0;
          const cTransfersIn = cHomeSaleIn + cMeltdownIn;
          const cWithdrawals = cHousingDraw + cPreBufDraw + cDecumDraw + cRetBufDraw;
          const cInterest = customInterestEarned[idx] || 0;

          return {
            id: acc.id,
            name: acc.name,
            category: acc.category as NonRegAccountCategory,
            expectedReturn: acc.expectedReturn,
            gicCloseYear: acc.gicCloseYear,
            startingBalance: cStart,
            contributions: cContrib,
            transfersIn: cTransfersIn,
            withdrawals: cWithdrawals,
            interestEarned: cInterest,
            closingBalance: acc.balance,
            bufferDraw: (cPreBufDraw + cRetBufDraw) || undefined,
            housingDraw: cHousingDraw || undefined,
            homeSaleIn: cHomeSaleIn || undefined,
            meltdownReinvestIn: cMeltdownIn || undefined,
            retirementSurplusIn: customRetSurplusContrib[idx] || undefined
          };
        })
      : undefined;

    const accountLedgers: YearAccountLedgers = {
      rrsp: isCouple ? sumRollforward(primaryRrspRoll, spouseRrspRoll) : primaryRrspRoll,
      tfsa: isCouple ? sumRollforward(primaryTfsaRoll, spouseTfsaRoll) : primaryTfsaRoll,
      fhsa: isCouple ? sumRollforward(primaryFhsaRoll, spouseFhsaRoll) : primaryFhsaRoll,
      nonReg: isCouple ? sumRollforward(primaryNonRegRoll, spouseNonRegRoll) : primaryNonRegRoll,
      primary: {
        rrsp: primaryRrspRoll,
        tfsa: primaryTfsaRoll,
        fhsa: primaryFhsaRoll,
        nonReg: primaryNonRegRoll
      },
      ...(isCouple && spouse
        ? {
            spouse: {
              rrsp: spouseRrspRoll,
              tfsa: spouseTfsaRoll,
              fhsa: spouseFhsaRoll,
              nonReg: spouseNonRegRoll
            }
          }
        : {}),
      ...(customNonRegLedgers ? { customNonReg: customNonRegLedgers } : {})
    };

    yearlyResults.push({
      age,
      year: yearNumber,
      calendarYear: baseCalendarYear + i,
      yearFraction,
      daysRemainingInYear: i === 0 ? firstYearProration.daysRemaining : firstYearProration.daysInYear,
      isPartialYear,
      isRetired,
      employmentIncome: Math.round(contributionResult.pYearIncome + contributionResult.sYearIncome),
      cppIncome: Math.round(pensions.pCppIncome + pensions.sCppIncome),
      oasGrossIncome: Math.round(pensions.pGrossOas + pensions.sGrossOas),
      oasClawback: Math.round(pOasClawback + sOasClawback),
      oasNetIncome: Math.round(pNetOas + sNetOas),
      rrspBalance: age < 72 ? Math.round(balances.pRrsp + balances.sRrsp) : 0,
      rrifBalance: age >= 72 ? Math.round(balances.pRrsp + balances.sRrsp) : 0,
      tfsaBalance: Math.round(balances.pTfsa + balances.sTfsa),
      fhsaBalance: Math.round(balances.pFhsa + balances.sFhsa),
      nonRegBalance: Math.round(balances.pNonReg + balances.sNonReg),
      totalNetWorth: Math.round(currentTotalNetWorth),
      homeValue: Math.round(housingResult.yearHomeValue),
      remainingMortgage: Math.round(housingResult.remainingMortgage),
      homeEquity: Math.round(housingResult.yearHomeEquity),
      realEstateShare: Math.round(housingResult.userRealEstateShare),
      homeSoldThisYear: housingResult.homeSoldThisYear,
      homeSaleProceeds: Math.round(housingResult.homeSaleProceeds),
      isHomePurchasedThisYear: housingResult.isHomePurchasedThisYear,
      downPaymentPaidThisYear: Math.round(housingResult.downPaymentPaidThisYear),
      totalClosingCostsPaidThisYear: Math.round(housingResult.totalClosingCostsPaidThisYear),
      totalCashNeededToBuyPaidThisYear: Math.round(housingResult.totalCashNeededToBuyPaidThisYear),
      legalFeesPaidThisYear: Math.round(housingResult.legalFeesPaidThisYear),
      inspectionPaidThisYear: Math.round(housingResult.inspectionPaidThisYear),
      otherClosingPaidThisYear: Math.round(housingResult.otherClosingPaidThisYear),
      taxOnMortgageInsurancePaidThisYear: Math.round(housingResult.taxOnMortgageInsurancePaidThisYear),
      housingStatus: housingResult.housingStatus,
      landTransferTaxPaidThisYear: Math.round(housingResult.landTransferTaxPaidThisYear),
      propertyTaxPaidThisYear: Math.round(housingResult.propertyTaxPaidThisYear),
      condoFeesPaidThisYear: Math.round(housingResult.condoFeesPaidThisYear),
      totalHousingCostsThisYear: Math.round(housingResult.yearHousingCost),
      activePropertyCount: housingResult.activePropertyCount,
      rentalIncomeThisYear: rentalIncomeNominal,
      remainingDebt: debtResult.totalRemainingBalance,
      debtPayment: debtResult.totalAnnualPayment,
      debtPrincipalPaid: debtResult.totalPrincipalPaid,
      debtInterestPaid: debtResult.totalInterestPaid,
      rrspContribution: Math.round(contributionResult.pRrspContrib + contributionResult.sRrspContrib),
      tfsaContribution: Math.round(contributionResult.pTfsaContrib + contributionResult.sTfsaContrib),
      fhsaContribution: Math.round(contributionResult.pFhsaContrib + contributionResult.sFhsaContrib),
      nonRegContribution: Math.round(contributionResult.pNonRegContrib + contributionResult.sNonRegContrib),
      employerMatchContribution: Math.round(contributionResult.pEmployerMatch + contributionResult.sEmployerMatch),
      outOfPocketContributions: Math.round(
        contributionResult.pEmployeeRrsp +
        contributionResult.sEmployeeRrsp +
        contributionResult.pTfsaContrib +
        contributionResult.sTfsaContrib +
        contributionResult.pFhsaContrib +
        contributionResult.sFhsaContrib +
        contributionResult.pNonRegContrib +
        contributionResult.sNonRegContrib
      ),
      rrspWithdrawal: Math.round(pRrspWithdrawal + sRrspWithdrawal),
      rrifWithdrawal: Math.round(pRrifWithdrawal + sRrifWithdrawal),
      isRrifMinMet,
      tfsaWithdrawal: Math.round(pTfsaWithdrawal + sTfsaWithdrawal),
      nonRegWithdrawal: Math.round(pNonRegWithdrawal + sNonRegWithdrawal),
      fhsaWithdrawalOrTransfer: Math.round(housingResult.yearFhsaWithdrawalOrTransfer + contributionResult.yearFhsaWithdrawalOrTransfer),
      totalWithdrawals: Math.round(yearTotalWithdrawals),
      totalInvestmentGrowth: Math.round(investmentResult.totalGrowth),
      targetSpendingNominal: Math.round(targetSpendingNominal),
      livingExpensesNominal: Math.round(livingExpensesNominal),
      rentOrMortgagePayment: Math.round(rentOrMortgagePayment),
      housingCostType,
      discretionaryScaleFactor: contributionResult.discretionaryScaleFactor,
      surplusSaved: Math.round(surplusSavedThisYear),
      totalGrossIncome: Math.round(ledgerInflow),
      taxableIncome: Math.round(pTaxable + sTaxable),
      totalTaxPaid: Math.round(totalTaxPaid),
      effectiveTaxRate: (pTaxable + sTaxable > 0 ? totalTaxPaid / (pTaxable + sTaxable) : 0),
      marginalTaxRate: calculateProratedCanadianTax(pTaxable, province, age, 0, yearFraction).marginalRate,
      netSpendableCashflow: Math.round(unifiedNetCashSurplus),
      cashflowGap: Math.round(cashflowGap),
      isRrifMandatory,
      rrifMinimumWithdrawal: Math.round(rrifMinimumWithdrawal),
      fhsaRolledOver: contributionResult.fhsaRolledOver,
      notes: yearNotes,
      isCouple,
      spouseAge,
      isSpouseRetired,
      spouseEmploymentIncome: Math.round(contributionResult.sYearIncome),
      spouseCppIncome: Math.round(pensions.sCppIncome),
      spouseOasNetIncome: Math.round(sNetOas),
      spouseTaxPaid: Math.round(sTaxPaid),
      isRrspMeltdownStartMilestone,
      isRrspMeltdownActive,
      rrspMeltdownDrawdown,
      rrspMeltdownSurplusReinvested: Math.round(surplusReinvestedThisYear),
      lifeEventInflow: Math.round(lifeEventsResult.totalInflowNominal),
      lifeEventOutflow: Math.round(lifeEventsResult.outflowNominal),
      lifeEventIncomeImpact: totalIncomeLostThisYear > 0 ? -Math.round(totalIncomeLostThisYear) : 0,
      lifeEventNames: lifeEventsResult.eventNames.length > 0 ? lifeEventsResult.eventNames : undefined,
      deficitBufferDrawTotal: Math.round(deficitBufferDrawTotal),
      deficitBufferNonReg: Math.round(deficitBufferNonReg),
      deficitBufferTfsa: Math.round(deficitBufferTfsa),
      deficitBufferRrsp: Math.round(deficitBufferRrsp),
      deficitBufferRrspTax: Math.round(deficitBufferRrspTax),
      isEarlyDepletionYear,
      accountLedgers
    });
  }

  const finalYear = yearlyResults[yearlyResults.length - 1];
  const netWorthAtLifeExpectancy = finalYear ? finalYear.totalNetWorth : 0;

  const totalYearsInRetirement = Math.max(1, lifeExpectancy - retirementAge + 1);
  const yearsFunded = Math.max(0, totalYearsInRetirement - retirementShortfallYearsCount);
  const isFullyFunded = depletionAge === null && unfundedCashflowYearsCount === 0 && netWorthAtLifeExpectancy >= 0;

  let readinessScore = Math.min(100, Math.max(0, Math.round((yearsFunded / totalYearsInRetirement) * 100)));
  if (unfundedCashflowYearsCount > 0 && readinessScore >= 100) {
    // Pre-retirement unfunded cashflow shortfall prevents a false 100% readiness score
    const preRetPenalty = Math.min(40, Math.max(5, unfundedCashflowYearsCount * 5));
    readinessScore = Math.max(0, 100 - preRetPenalty);
  }

  const firstCashflowIssueAge =
    earlyDepletionStartAge !== null && firstUnfundedCashflowAge !== null
      ? Math.min(earlyDepletionStartAge, firstUnfundedCashflowAge)
      : earlyDepletionStartAge ?? firstUnfundedCashflowAge;

  const additionalCurrentCount = housingParams.additionalProperties.filter((p) => p.timing === 'current').length;
  const additionalFutureCount = housingParams.additionalProperties.filter((p) => p.timing === 'future').length;
  const primaryCurrentCount = housingParams.ownsHome && !housingParams.isFuturePurchase ? 1 : 0;
  const primaryFutureCount = housingParams.ownsHome && housingParams.isFuturePurchase ? 1 : 0;
  const currentPropertiesCount = primaryCurrentCount + additionalCurrentCount;
  const futurePropertiesCount = primaryFutureCount + additionalFutureCount;
  const totalPropertiesCount = currentPropertiesCount + futurePropertiesCount;
  const hasPaidOffProperty = Boolean(
    (primaryCurrentCount > 0 && housingParams.isPaidOff) ||
    housingParams.additionalProperties.some((p) => p.isPaidOff)
  );
  const additionalPropertyPurchaseAges = housingParams.additionalProperties
    .filter((p) => p.timing === 'future')
    .map((p) => p.purchaseAge);

  // 5. Evaluate Strategic Simulation Milestones via Analyzer Sub-Routine
  const milestoneResults = evaluateSimulationMilestones(
    yearlyResults,
    inputs,
    simulationOptions,
    stressTest,
    peakNetWorthAge,
    {
      ownsHome: housingParams.ownsHome || totalPropertiesCount > 0,
      isFuturePurchase: housingParams.isFuturePurchase,
      futurePurchaseAge: housingParams.futurePurchaseAge,
      nominalPurchasePrice: housingParams.nominalPurchasePrice,
      totalDownPaymentFunded: housingState.totalDownPaymentFunded,
      initialMortgagePrincipal: housingParams.initialMortgagePrincipal,
      futureActualLoanPrincipal: housingState.futureActualLoanPrincipal,
      additionalInitialMortgagePrincipal: housingParams.additionalProperties
        .filter((p) => p.timing === 'current')
        .reduce((sum, p) => sum + p.initialMortgagePrincipal, 0),
      additionalFuturePurchases: housingParams.additionalProperties
        .filter((p) => p.timing === 'future')
        .map((p, idx) => {
          const stIdx = housingParams.additionalProperties.indexOf(p);
          return {
            id: p.id,
            name: p.name,
            age: p.purchaseAge,
            nominalPrice: p.nominalPurchasePrice,
            downPayment: housingState.additionalStates[stIdx]?.totalDownPaymentFunded || p.targetFutureDownPayment,
            isPaidOff: p.isPaidOff
          };
        })
    },
    runRetirementSimulation
  );

  const summary: SimulationSummary = {
    portfolioDepletionAge: depletionAge,
    yearsFunded,
    totalYearsInRetirement,
    isFullyFunded,
    readinessScore,
    netWorthAtRetirement: Math.round(netWorthAtRetirement),
    netWorthAtLifeExpectancy: Math.round(netWorthAtLifeExpectancy),
    peakNetWorth: Math.round(peakNetWorth),
    peakNetWorthAge,
    ownsHome: housingParams.ownsHome || totalPropertiesCount > 0,
    isFutureHomeBuyer: housingParams.isFuturePurchase,
    futurePurchaseAge: housingParams.isFuturePurchase ? housingParams.futurePurchaseAge : null,
    futurePurchaseYear: housingParams.isFuturePurchase ? housingParams.futurePurchaseYear : null,
    homeEquityAtRetirement: Math.round(homeEquityAtRetirement),
    homeSoldAge: housingState.homeSoldAge,
    homeNetProceedsAtSale: Math.round(housingState.homeNetProceedsAtSale),
    liquidNetWorthAtRetirement: Math.round(liquidNetWorthAtRetirement),
    totalPropertiesCount,
    currentPropertiesCount,
    futurePropertiesCount,
    hasPaidOffProperty,
    additionalPropertyPurchaseAges,
    lifetimeEmploymentIncome: Math.round(contributionState.lifetimeEmploymentIncome),
    lifetimeCppReceived: Math.round(lifetimeCppReceived),
    lifetimeOasReceived: Math.round(lifetimeOasReceived),
    lifetimeTaxesPaid: Math.round(lifetimeTaxesPaid),
    lifetimeInvestmentGrowth: Math.round(lifetimeInvestmentGrowth),
    averageAnnualRetirementSpendNominal: totalRetirementYears > 0 ? Math.round(sumAnnualRetirementSpend / totalRetirementYears) : 0,
    averageEffectiveTaxInRetirement: totalRetirementYears > 0 ? sumEffectiveTaxInRetirement / totalRetirementYears : 0,
    retirementAge,
    firstRrifMandatoryYear: 72,
    cppStartAge: inputs.cppStartAge,
    oasStartAge: inputs.oasStartAge,
    crossoverAge: milestoneResults.crossoverAge,
    crossoverYear: milestoneResults.crossoverYear,
    crossoverInvestmentGrowth: Math.round(milestoneResults.crossoverInvestmentGrowth),
    crossoverLivingExpenses: Math.round(milestoneResults.crossoverLivingExpenses),
    coastFireAge: milestoneResults.coastFireAge,
    coastFireYear: milestoneResults.coastFireYear,
    coastFireNetWorth: Math.round(milestoneResults.coastFireNetWorth),
    millionaireAge: milestoneResults.millionaireAge,
    millionaireYear: milestoneResults.millionaireYear,
    mortgagePayoffAge: milestoneResults.mortgagePayoffAge,
    mortgagePayoffYear: milestoneResults.mortgagePayoffYear,
    debtPayoffAge: milestoneResults.debtPayoffAge,
    debtPayoffYear: milestoneResults.debtPayoffYear,
    totalInitialDebt: Math.round(totalInitialDebt),
    debtAtRetirement: Math.round(debtAtRetirement),
    totalDebtInterestPaid: Math.round(lifetimeDebtInterest),
    debtInterestSaved: inputs.debtStrategy?.acceleratePayoff
      ? (calculateEarlyPayoffComparison(effectiveDebts, currentAge, retirementAge, inputs.debtStrategy)?.interestSaved || 0)
      : 0,
    isCouple,
    spouseRetirementAge: isCouple && spouse ? spouse.retirementAge : undefined,
    isMeltdownActive: inputs.drawdownStrategy === 'rrsp_meltdown',
    meltdownStartAge: inputs.drawdownStrategy === 'rrsp_meltdown' ? (inputs.meltdownStartAge ?? inputs.retirementAge) : undefined,
    meltdownTargetStrategy: inputs.meltdownTargetStrategy ?? 'bracket1',
    lifeEventsCount: (inputs.lifeEvents || []).filter((e) => e.enabled).length,
    totalLifeEventInflows: Math.round(totalLifeEventInflows),
    totalLifeEventOutflows: Math.round(totalLifeEventOutflows),
    earlyDepletionStartAge,
    earlyDepletionStartYear,
    earlyDepletionYearsCount,
    totalEarlyDepletionDrawn: Math.round(totalEarlyDepletionDrawn),
    earlyDepletionByAccount: {
      nonReg: Math.round(earlyDepletionNonRegTotal),
      tfsa: Math.round(earlyDepletionTfsaTotal),
      rrsp: Math.round(earlyDepletionRrspTotal)
    },
    firstCashflowIssueAge,
    firstUnfundedCashflowAge,
    unfundedCashflowYearsCount,
    totalUnfundedCashflowGap: Math.round(totalUnfundedCashflowGap)
  };

  return { yearlyResults, summary };
}

export interface SavingsPulseResult {
  currentMonthlySavings: number;
  requiredMonthlySavings: number;
  monthlyGap: number;
  status: 'surplus' | 'on_track' | 'underfunded' | 'critical';
  currentSavingsRate: number;
  requiredSavingsRate: number;
  projectedNestEggAtRetire: number;
  targetNestEggNeeded: number;
  recommendedAction: string;
  rrspTaxSavingsMonthly: number;
  workingYearsRemaining: number;
  monthlyBreakdown: {
    rrsp: number;
    tfsa: number;
    fhsa: number;
    nonReg: number;
  };
}

export function calculateSavingsPulse(
  inputs: RetirementInputs,
  currentSummary: SimulationSummary
): SavingsPulseResult {
  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const spouse = inputs.spouse;

  const isBlankCanvas = (
    (inputs.currentAnnualIncome || 0) === 0 &&
    (inputs.targetRetirementSpendingToday || 0) === 0 &&
    (inputs.rrspBalance || 0) === 0 &&
    (inputs.tfsaBalance || 0) === 0 &&
    (inputs.nonRegBalance || 0) === 0 &&
    (inputs.fhsaBalance || 0) === 0 &&
    (!isCouple || (((spouse?.annualIncome || 0) === 0) && ((spouse?.rrspBalance || 0) === 0)))
  );

  if (isBlankCanvas) {
    return {
      currentMonthlySavings: 0,
      requiredMonthlySavings: 0,
      monthlyGap: 0,
      status: 'underfunded',
      currentSavingsRate: 0,
      requiredSavingsRate: 0,
      projectedNestEggAtRetire: 0,
      targetNestEggNeeded: 0,
      recommendedAction: 'Enter your household profile, accounts, and spending target in Profile & Inputs to generate your retirement roadmap.',
      rrspTaxSavingsMonthly: 0,
      workingYearsRemaining: Math.max(1, inputs.retirementAge - inputs.currentAge),
      monthlyBreakdown: { rrsp: 0, tfsa: 0, fhsa: 0, nonReg: 0 }
    };
  }

  const workingYears = Math.max(1, inputs.retirementAge - inputs.currentAge);

  const pEmployerMatch = calculateEmployerRrspMatch(inputs.currentAnnualIncome, inputs.rrspAnnualContribution, inputs.employerMatch);
  const sEmployerMatch = isCouple && spouse?.employerMatch?.enabled
    ? calculateEmployerRrspMatch(spouse.annualIncome, spouse.rrspAnnualContribution, spouse.employerMatch)
    : 0;

  const primaryAnnualSavings = 
    inputs.rrspAnnualContribution + 
    pEmployerMatch +
    inputs.tfsaAnnualContribution + 
    inputs.fhsaAnnualContribution + 
    inputs.nonRegAnnualContribution;

  const spouseAnnualSavings = isCouple && spouse
    ? (spouse.rrspAnnualContribution + sEmployerMatch + spouse.tfsaAnnualContribution + spouse.fhsaAnnualContribution + spouse.nonRegAnnualContribution)
    : 0;

  const currentAnnualSavings = primaryAnnualSavings + spouseAnnualSavings;
  const currentMonthlySavings = Math.round(currentAnnualSavings / 12);

  const totalHouseholdIncome = inputs.currentAnnualIncome + (isCouple && spouse ? spouse.annualIncome : 0);
  const currentSavingsRate = totalHouseholdIncome > 0
    ? (currentAnnualSavings / totalHouseholdIncome) * 100
    : 0;

  const monthlyBreakdown = {
    rrsp: Math.round((inputs.rrspAnnualContribution + pEmployerMatch + (isCouple && spouse ? (spouse.rrspAnnualContribution + sEmployerMatch) : 0)) / 12),
    tfsa: Math.round((inputs.tfsaAnnualContribution + (isCouple && spouse ? spouse.tfsaAnnualContribution : 0)) / 12),
    fhsa: Math.round((inputs.fhsaAnnualContribution + (isCouple && spouse ? spouse.fhsaAnnualContribution : 0)) / 12),
    nonReg: Math.round((inputs.nonRegAnnualContribution + (isCouple && spouse ? spouse.nonRegAnnualContribution : 0)) / 12)
  };

  let requiredMonthlySavings = currentMonthlySavings;
  let targetNestEggNeeded = currentSummary.netWorthAtRetirement;

  if (currentSummary.isFullyFunded) {
    let low = 0.0;
    let high = 1.0;
    let minScale = 1.0;

    for (let iter = 0; iter < 12; iter++) {
      const mid = (low + high) / 2;
      const testInputs: RetirementInputs = {
        ...inputs,
        rrspAnnualContribution: inputs.rrspAnnualContribution * mid,
        tfsaAnnualContribution: inputs.tfsaAnnualContribution * mid,
        fhsaAnnualContribution: inputs.fhsaAnnualContribution * mid,
        nonRegAnnualContribution: inputs.nonRegAnnualContribution * mid,
        spouse: isCouple && spouse ? {
          ...spouse,
          rrspAnnualContribution: spouse.rrspAnnualContribution * mid,
          tfsaAnnualContribution: spouse.tfsaAnnualContribution * mid,
          fhsaAnnualContribution: spouse.fhsaAnnualContribution * mid,
          nonRegAnnualContribution: spouse.nonRegAnnualContribution * mid
        } : undefined
      };

      const testRes = fastSimulateEndNetWorth(testInputs, undefined, undefined, { disableAutoSurplusSweep: true });
      if (testRes.isFullyFunded && testRes.netWorthAtLifeExpectancy >= 0) {
        minScale = mid;
        high = mid;
        targetNestEggNeeded = testRes.netWorthAtRetirement;
      } else {
        low = mid;
      }
    }

    requiredMonthlySavings = Math.round((currentAnnualSavings * minScale) / 12);
  } else {
    let low = 0;
    let high = Math.max(180000, totalHouseholdIncome * 1.5);
    let bestDelta = high;

    for (let iter = 0; iter < 16; iter++) {
      const mid = (low + high) / 2;
      const addRrsp = Math.min(mid, Math.max(0, 32490 - inputs.rrspAnnualContribution));
      const addNonReg = mid - addRrsp;

      const testInputs: RetirementInputs = {
        ...inputs,
        rrspAnnualContribution: inputs.rrspAnnualContribution + addRrsp,
        nonRegAnnualContribution: inputs.nonRegAnnualContribution + addNonReg
      };

      const testRes = fastSimulateEndNetWorth(testInputs, undefined, undefined, { disableAutoSurplusSweep: true });
      if (testRes.isFullyFunded && testRes.netWorthAtLifeExpectancy >= 0) {
        bestDelta = mid;
        targetNestEggNeeded = testRes.netWorthAtRetirement;
        high = mid;
      } else {
        low = mid;
      }
    }

    requiredMonthlySavings = Math.round((currentAnnualSavings + bestDelta) / 12);
  }

  const monthlyGap = requiredMonthlySavings - currentMonthlySavings;
  const requiredSavingsRate = totalHouseholdIncome > 0
    ? ((requiredMonthlySavings * 12) / totalHouseholdIncome) * 100
    : 0;

  let status: 'surplus' | 'on_track' | 'underfunded' | 'critical' = 'on_track';
  if (monthlyGap < -50) {
    status = 'surplus';
  } else if (Math.abs(monthlyGap) <= 50) {
    status = 'on_track';
  } else if (monthlyGap > 0 && currentSummary.yearsFunded >= currentSummary.totalYearsInRetirement * 0.75) {
    status = 'underfunded';
  } else {
    status = 'critical';
  }

  const approxMarginalRate = totalHouseholdIncome > 140000 ? 0.43 : totalHouseholdIncome > 70000 ? 0.31 : 0.20;
  const rrspTaxSavingsMonthly = monthlyGap > 0 ? Math.round(monthlyGap * approxMarginalRate) : 0;

  let recommendedAction = '';
  if (status === 'surplus') {
    const surplusAmt = Math.abs(monthlyGap);
    recommendedAction = `Your ${isCouple ? 'household has' : 'you have'} a $${surplusAmt.toLocaleString()}/mo safety buffer! You could retire earlier, increase lifestyle spending, or build generational wealth.`;
  } else if (status === 'on_track') {
    recommendedAction = `Pacing reliably. Continue your scheduled contributions across ${isCouple ? 'both partners’ ' : ''}registered and non-registered accounts.`;
  } else {
    recommendedAction = `Bridge the $${monthlyGap.toLocaleString()}/mo gap by maximizing ${isCouple ? 'both TFSA and RRSP rooms' : 'RRSP and TFSA contributions'}.`;
  }

  return {
    currentMonthlySavings,
    requiredMonthlySavings,
    monthlyGap,
    status,
    currentSavingsRate: Math.round(currentSavingsRate * 10) / 10,
    requiredSavingsRate: Math.round(requiredSavingsRate * 10) / 10,
    projectedNestEggAtRetire: currentSummary.netWorthAtRetirement,
    targetNestEggNeeded: Math.round(targetNestEggNeeded),
    recommendedAction,
    rrspTaxSavingsMonthly,
    workingYearsRemaining: workingYears,
    monthlyBreakdown
  };
}
