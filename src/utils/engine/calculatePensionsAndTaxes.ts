import { CanadianProvince, RetirementInputs, SpouseInputs } from '../../types/retirement';
import { calculateProratedCanadianTax, calculateOasGrossBenefit, calculateProratedOasClawback } from '../canadianTax';
import { calculatePersonCppAnnualBenefit } from '../cppCalculator';

export interface GovernmentPensionsResult {
  pCppIncome: number;
  sCppIncome: number;
  pGrossOas: number;
  sGrossOas: number;
}

export interface DecumulationWithdrawals {
  pRrspWithdrawal: number;
  sRrspWithdrawal: number;
  pTfsaWithdrawal: number;
  sTfsaWithdrawal: number;
  pNonRegWithdrawal: number;
  sNonRegWithdrawal: number;
}

export interface RetirementTaxesAndCashflowResult {
  pTaxable: number;
  sTaxable: number;
  pOasClawback: number;
  sOasClawback: number;
  pNetOas: number;
  sNetOas: number;
  pTaxPaid: number;
  sTaxPaid: number;
  totalTaxPaid: number;
  netSpendableCashflow: number;
  cashflowGap: number;
  pMarginalRate: number;
  notes: string[];
}

/**
 * Evaluates CPP and gross OAS benefits for primary and spouse based on start ages,
 * estimation method (Percentage vs Service Canada SOC), early retirement / career shock adjustments,
 * and inflation.
 */
export function calculateGovernmentPensionsForYear(
  age: number,
  spouseAge: number | undefined,
  inputs: RetirementInputs,
  isCouple: boolean,
  spouse: SpouseInputs | undefined,
  inflationFactor: number,
  yearFraction: number = 1
): GovernmentPensionsResult {
  if (yearFraction <= 0) {
    return { pCppIncome: 0, sCppIncome: 0, pGrossOas: 0, sGrossOas: 0 };
  }
  let pCppIncome = 0;
  let sCppIncome = 0;
  let pGrossOas = 0;
  let sGrossOas = 0;

  if (age >= inputs.cppStartAge) {
    pCppIncome = calculatePersonCppAnnualBenefit(
      age,
      {
        currentAge: inputs.currentAge,
        retirementAge: inputs.retirementAge,
        annualIncome: inputs.currentAnnualIncome,
        cppStartAge: inputs.cppStartAge,
        cppEstimatedPercentOfMax: inputs.cppEstimatedPercentOfMax,
        cppCalculationMethod: inputs.cppCalculationMethod,
        cppServiceCanadaEstimateAt65: inputs.cppServiceCanadaEstimateAt65,
        careerDisruption: inputs.careerDisruption
      },
      inflationFactor
    ).annualBenefit;
  }
  if (age >= inputs.oasStartAge) {
    pGrossOas = calculateOasGrossBenefit(age, inputs.oasStartAge, inputs.oasEligibleYearsInCanada, inflationFactor);
  }

  if (isCouple && spouse && spouseAge !== undefined) {
    if (spouseAge >= spouse.cppStartAge) {
      sCppIncome = calculatePersonCppAnnualBenefit(
        spouseAge,
        {
          currentAge: spouse.currentAge,
          retirementAge: spouse.retirementAge,
          annualIncome: spouse.annualIncome,
          cppStartAge: spouse.cppStartAge,
          cppEstimatedPercentOfMax: spouse.cppEstimatedPercentOfMax,
          cppCalculationMethod: spouse.cppCalculationMethod,
          cppServiceCanadaEstimateAt65: spouse.cppServiceCanadaEstimateAt65,
          careerDisruption: spouse.careerDisruption
        },
        inflationFactor
      ).annualBenefit;
    }
    if (spouseAge >= spouse.oasStartAge) {
      sGrossOas = calculateOasGrossBenefit(spouseAge, spouse.oasStartAge, spouse.oasEligibleYearsInCanada, inflationFactor);
    }
  }

  return {
    pCppIncome: pCppIncome * yearFraction,
    sCppIncome: sCppIncome * yearFraction,
    pGrossOas: pGrossOas * yearFraction,
    sGrossOas: sGrossOas * yearFraction
  };
}

/**
 * Calculates CRA Form T1032 pension income splitting, OAS clawback thresholds,
 * federal/provincial income taxes, net spendable cashflow, and decumulation shortfall.
 */
export function calculateRetirementTaxesAndCashflow(
  age: number,
  spouseAge: number | undefined,
  yearIndex: number,
  pensions: GovernmentPensionsResult,
  withdrawals: DecumulationWithdrawals,
  targetSpendingNominal: number,
  province: CanadianProvince,
  isCouple: boolean,
  spouse: SpouseInputs | undefined,
  inflationFactor: number,
  yearFraction: number = 1
): RetirementTaxesAndCashflowResult {
  const notes: string[] = [];

  // Pension Income Splitting (CRA Form T1032): Couples 65+ can split up to 50% of eligible pension/RRIF income
  let pRrspTaxable = withdrawals.pRrspWithdrawal;
  let sRrspTaxable = withdrawals.sRrspWithdrawal;

  if (isCouple && spouse && spouse.pensionIncomeSplitting && (age >= 65 || (spouseAge !== undefined && spouseAge >= 65))) {
    const totalRrspTaxable = withdrawals.pRrspWithdrawal + withdrawals.sRrspWithdrawal;
    pRrspTaxable = totalRrspTaxable / 2;
    sRrspTaxable = totalRrspTaxable / 2;
    if (yearIndex % 5 === 0 && age >= 65) {
      notes.push(`Age ${age}: Canadian Pension Income Splitting active (up to 50% RRIF equalized to lower marginal tax).`);
    }
  }

  const pTaxable = pensions.pCppIncome + pensions.pGrossOas + pRrspTaxable + (withdrawals.pNonRegWithdrawal * 0.25);
  const pOasClawback = calculateProratedOasClawback(pensions.pGrossOas, pTaxable, inflationFactor, yearFraction);
  const pNetOas = Math.max(0, pensions.pGrossOas - pOasClawback);

  const pTaxRes = calculateProratedCanadianTax(pTaxable, province, age, age >= 65 ? pRrspTaxable : 0, yearFraction);
  const pTaxPaid = pTaxRes.totalTax + pOasClawback;

  let sTaxable = 0;
  let sOasClawback = 0;
  let sNetOas = 0;
  let sTaxPaid = 0;
  let sIncomeTaxOnly = 0;

  if (isCouple && spouse && spouseAge !== undefined) {
    sTaxable = pensions.sCppIncome + pensions.sGrossOas + sRrspTaxable + (withdrawals.sNonRegWithdrawal * 0.25);
    sOasClawback = calculateProratedOasClawback(pensions.sGrossOas, sTaxable, inflationFactor, yearFraction);
    sNetOas = Math.max(0, pensions.sGrossOas - sOasClawback);

    const sTaxRes = calculateProratedCanadianTax(sTaxable, province, spouseAge, spouseAge >= 65 ? sRrspTaxable : 0, yearFraction);
    sIncomeTaxOnly = sTaxRes.totalTax;
    sTaxPaid = sTaxRes.totalTax + sOasClawback;
  }

  if (pOasClawback > 0 || sOasClawback > 0) {
    notes.push(
      `Age ${age}: OAS clawback triggered (${pOasClawback > 0 ? `Primary: $${Math.round(pOasClawback)}` : ''}${
        sOasClawback > 0 ? ` Spouse: $${Math.round(sOasClawback)}` : ''
      }).`
    );
  }

  const totalTaxPaid = pTaxPaid + sTaxPaid;
  const totalInflow =
    pensions.pCppIncome +
    pNetOas +
    pensions.sCppIncome +
    sNetOas +
    withdrawals.pRrspWithdrawal +
    withdrawals.sRrspWithdrawal +
    withdrawals.pTfsaWithdrawal +
    withdrawals.sTfsaWithdrawal +
    withdrawals.pNonRegWithdrawal +
    withdrawals.sNonRegWithdrawal;

  const combinedTax = pTaxRes.totalTax + sIncomeTaxOnly;
  const netSpendableCashflow = totalInflow - combinedTax;
  let cashflowGap = 0;
  if (netSpendableCashflow < targetSpendingNominal) {
    cashflowGap = targetSpendingNominal - netSpendableCashflow;
  }

  return {
    pTaxable,
    sTaxable,
    pOasClawback,
    sOasClawback,
    pNetOas,
    sNetOas,
    pTaxPaid,
    sTaxPaid,
    totalTaxPaid,
    netSpendableCashflow,
    cashflowGap,
    pMarginalRate: pTaxRes.marginalRate,
    notes
  };
}
