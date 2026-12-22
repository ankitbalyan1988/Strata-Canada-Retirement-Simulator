import {
  DrawdownStrategyType,
  RetirementInputs,
  SimulationSummary,
  YearSimulationResult
} from '../types/retirement';
import { runRetirementSimulation } from './simulator';

export type MeltdownTargetMode = 'bracket1' | 'oas_threshold' | 'even_meltdown';

export interface MeltdownStrategyCandidate {
  id: string;
  label: string;
  shortTag: string;
  drawdownStrategy: DrawdownStrategyType;
  meltdownTargetStrategy?: MeltdownTargetMode;
  meltdownStartAge?: number;
  lifetimeTaxesPaid: number;
  totalOasClawback: number;
  oasClawbackYears: number;
  totalCraLeakage: number; // lifetimeTaxesPaid + totalOasClawback
  averageEffectiveTaxInRetirement: number;
  peakMarginalRateInRetirement: number;
  netWorthAtRetirement: number;
  netWorthAtLifeExpectancy: number;
  rrspAtAge71: number;
  readinessScore: number;
  isFullyFunded: boolean;
  // Deltas relative to standard tax_efficient baseline
  taxSavedVsBaseline: number;
  oasClawbackSavedVsBaseline: number;
  totalLeakageSavedVsBaseline: number;
  endingNetWorthDeltaVsBaseline: number;
  rationale: string;
}

export interface MeltdownOptimizationResult {
  baseline: MeltdownStrategyCandidate;
  recommended: MeltdownStrategyCandidate;
  candidates: MeltdownStrategyCandidate[];
  hasMeaningfulOptimization: boolean;
  evaluatedCount: number;
  baselineSummary: SimulationSummary;
  headlineSummary: string;
}

const MELTDOWN_TARGET_LABELS: Record<MeltdownTargetMode, { name: string; ceilingNote: string }> = {
  bracket1: {
    name: 'Bracket 1 Ceiling',
    ceilingNote: 'fills the lowest federal tax bracket (~$57k indexed) before Age 71'
  },
  oas_threshold: {
    name: 'OAS Clawback Shield',
    ceilingNote: 'draws RRSP up to the OAS recovery threshold (~$93k indexed) to prevent 15% clawback'
  },
  even_meltdown: {
    name: 'Even Pre-71 Meltdown',
    ceilingNote: 'smooths RRSP draws evenly across your pre-RRIF window to avoid age-72 tax spikes'
  }
};

function evaluateCandidate(
  baseInputs: RetirementInputs,
  spec: {
    id: string;
    label: string;
    shortTag: string;
    drawdownStrategy: DrawdownStrategyType;
    meltdownTargetStrategy?: MeltdownTargetMode;
    meltdownStartAge?: number;
  }
): {
  candidate: Omit<
    MeltdownStrategyCandidate,
    'taxSavedVsBaseline' | 'oasClawbackSavedVsBaseline' | 'totalLeakageSavedVsBaseline' | 'endingNetWorthDeltaVsBaseline' | 'rationale'
  >;
  summary: SimulationSummary;
  yearlyResults: YearSimulationResult[];
} {
  const testInputs: RetirementInputs = {
    ...baseInputs,
    drawdownStrategy: spec.drawdownStrategy,
    meltdownTargetStrategy: spec.meltdownTargetStrategy ?? baseInputs.meltdownTargetStrategy,
    meltdownStartAge: spec.meltdownStartAge ?? baseInputs.meltdownStartAge
  };

  const sim = runRetirementSimulation(testInputs);
  const { yearlyResults, summary } = sim;

  let totalOasClawback = 0;
  let oasClawbackYears = 0;
  let peakMarginalRateInRetirement = 0;
  let rrspAtAge71 = 0;

  for (const row of yearlyResults) {
    const clawback = row.oasClawback || 0;
    totalOasClawback += clawback;
    if (clawback > 1) {
      oasClawbackYears += 1;
    }
    if (row.isRetired && row.marginalTaxRate > peakMarginalRateInRetirement) {
      peakMarginalRateInRetirement = row.marginalTaxRate;
    }
    if (row.age === 71) {
      rrspAtAge71 = Math.round(row.rrspBalance || 0);
    }
  }

  const lifetimeTaxesPaid = Math.round(summary.lifetimeTaxesPaid || 0);
  const roundedClawback = Math.round(totalOasClawback);

  return {
    candidate: {
      id: spec.id,
      label: spec.label,
      shortTag: spec.shortTag,
      drawdownStrategy: spec.drawdownStrategy,
      meltdownTargetStrategy: spec.meltdownTargetStrategy,
      meltdownStartAge: spec.meltdownStartAge,
      lifetimeTaxesPaid,
      totalOasClawback: roundedClawback,
      oasClawbackYears,
      totalCraLeakage: lifetimeTaxesPaid + roundedClawback,
      averageEffectiveTaxInRetirement: summary.averageEffectiveTaxInRetirement || 0,
      peakMarginalRateInRetirement,
      netWorthAtRetirement: Math.round(summary.netWorthAtRetirement || 0),
      netWorthAtLifeExpectancy: Math.round(summary.netWorthAtLifeExpectancy || 0),
      rrspAtAge71,
      readinessScore: summary.readinessScore || 0,
      isFullyFunded: Boolean(summary.isFullyFunded)
    },
    summary,
    yearlyResults
  };
}

function buildRationale(
  candidate: MeltdownStrategyCandidate,
  baseline: MeltdownStrategyCandidate
): string {
  if (candidate.id === baseline.id) {
    return 'Preserves TFSA compounding while drawing Non-Registered first, then RRSP/RRIF, without voluntary early RRSP withdrawals.';
  }
  if (candidate.drawdownStrategy === 'minimize_overall_tax') {
    return 'Smooths taxable income across retirement brackets to minimize cumulative federal and provincial income taxes.';
  }
  const modeInfo = candidate.meltdownTargetStrategy
    ? MELTDOWN_TARGET_LABELS[candidate.meltdownTargetStrategy]
    : MELTDOWN_TARGET_LABELS.bracket1;
  const parts: string[] = [];
  parts.push(`Starts at Age ${candidate.meltdownStartAge} and ${modeInfo.ceilingNote}.`);
  if (candidate.oasClawbackSavedVsBaseline >= 500) {
    parts.push(
      `Eliminates $${candidate.oasClawbackSavedVsBaseline.toLocaleString()} in OAS recovery clawback.`
    );
  }
  if (candidate.taxSavedVsBaseline >= 1000) {
    parts.push(`Cuts lifetime income tax by $${candidate.taxSavedVsBaseline.toLocaleString()}.`);
  }
  return parts.join(' ');
}

/**
 * Evaluates baseline tax-efficient drawdown vs. automated RRSP meltdown & OAS clawback
 * strategies across tailored start-age windows and CRA bracket ceilings.
 */
export function optimizeRrspMeltdownAndOas(inputs: RetirementInputs): MeltdownOptimizationResult {
  const baselineEval = evaluateCandidate(inputs, {
    id: 'baseline_tax_efficient',
    label: 'Standard Tax-Efficient Waterfall',
    shortTag: 'Baseline',
    drawdownStrategy: 'tax_efficient'
  });

  const baseRaw = baselineEval.candidate;
  const baseline: MeltdownStrategyCandidate = {
    ...baseRaw,
    taxSavedVsBaseline: 0,
    oasClawbackSavedVsBaseline: 0,
    totalLeakageSavedVsBaseline: 0,
    endingNetWorthDeltaVsBaseline: 0,
    rationale: ''
  };
  baseline.rationale = buildRationale(baseline, baseline);

  const isCouple = inputs.maritalStatus === 'married' && Boolean(inputs.spouse);
  const totalRrspNow = (inputs.rrspBalance || 0) + (isCouple ? inputs.spouse?.rrspBalance || 0 : 0);
  const totalRrspContrib =
    (inputs.rrspAnnualContribution || 0) + (isCouple ? inputs.spouse?.rrspAnnualContribution || 0 : 0);
  const hasRrspActivity = totalRrspNow > 0 || totalRrspContrib > 0;
  const currentAge = inputs.currentAge || 35;
  const retirementAge = inputs.retirementAge || 65;

  // If no RRSP exposure or already at/past mandatory RRIF conversion (Age 71), return baseline cleanly
  if (!hasRrspActivity || currentAge >= 70) {
    return {
      baseline,
      recommended: baseline,
      candidates: [baseline],
      hasMeaningfulOptimization: false,
      evaluatedCount: 1,
      baselineSummary: baselineEval.summary,
      headlineSummary:
        currentAge >= 70
          ? 'Mandatory RRIF conversion starts at Age 71+, so standard tax-efficient ordering is already optimal.'
          : 'Add an RRSP balance or annual RRSP contribution to unlock automated RRSP meltdown and OAS clawback optimization.'
    };
  }

  // Build deduplicated candidate meltdown start ages tailored to the household's timeline
  const rawStartAges = [
    retirementAge,
    Math.min(retirementAge, 65),
    Math.min(retirementAge, 60),
    retirementAge >= 60 ? retirementAge - 5 : retirementAge
  ];

  const candidateStartAges = Array.from(
    new Set(
      rawStartAges
        .map((age) => Math.round(age))
        .filter((age) => age > currentAge && age >= 50 && age <= 70)
    )
  )
    .sort((a, b) => a - b)
    .slice(0, 4);

  if (candidateStartAges.length === 0 && retirementAge < 71) {
    candidateStartAges.push(Math.max(currentAge + 1, Math.min(70, retirementAge)));
  }

  const allEvaluated: MeltdownStrategyCandidate[] = [baseline];

  // Evaluate general tax-minimization benchmark
  const minTaxEval = evaluateCandidate(inputs, {
    id: 'minimize_overall_tax',
    label: 'Lifetime Bracket Equalization',
    shortTag: 'Bracket Equalizer',
    drawdownStrategy: 'minimize_overall_tax'
  });
  const minTaxCandidate: MeltdownStrategyCandidate = {
    ...minTaxEval.candidate,
    taxSavedVsBaseline: baseline.lifetimeTaxesPaid - minTaxEval.candidate.lifetimeTaxesPaid,
    oasClawbackSavedVsBaseline: baseline.totalOasClawback - minTaxEval.candidate.totalOasClawback,
    totalLeakageSavedVsBaseline: baseline.totalCraLeakage - minTaxEval.candidate.totalCraLeakage,
    endingNetWorthDeltaVsBaseline:
      minTaxEval.candidate.netWorthAtLifeExpectancy - baseline.netWorthAtLifeExpectancy,
    rationale: ''
  };
  minTaxCandidate.rationale = buildRationale(minTaxCandidate, baseline);
  allEvaluated.push(minTaxCandidate);

  // Sweep RRSP Meltdown across start ages x 3 CRA target modes
  const modes: MeltdownTargetMode[] = ['bracket1', 'oas_threshold', 'even_meltdown'];
  for (const startAge of candidateStartAges) {
    for (const mode of modes) {
      const modeLabel = MELTDOWN_TARGET_LABELS[mode].name;
      const evalRes = evaluateCandidate(inputs, {
        id: `meltdown_${mode}_${startAge}`,
        label: `RRSP Meltdown · ${modeLabel} (Age ${startAge})`,
        shortTag: `Age ${startAge} · ${modeLabel}`,
        drawdownStrategy: 'rrsp_meltdown',
        meltdownTargetStrategy: mode,
        meltdownStartAge: startAge
      });

      const cand: MeltdownStrategyCandidate = {
        ...evalRes.candidate,
        taxSavedVsBaseline: baseline.lifetimeTaxesPaid - evalRes.candidate.lifetimeTaxesPaid,
        oasClawbackSavedVsBaseline: baseline.totalOasClawback - evalRes.candidate.totalOasClawback,
        totalLeakageSavedVsBaseline: baseline.totalCraLeakage - evalRes.candidate.totalCraLeakage,
        endingNetWorthDeltaVsBaseline:
          evalRes.candidate.netWorthAtLifeExpectancy - baseline.netWorthAtLifeExpectancy,
        rationale: ''
      };
      cand.rationale = buildRationale(cand, baseline);
      allEvaluated.push(cand);
    }
  }

  // Score candidates: never sacrifice plan solvency; reward CRA tax + OAS clawback savings + ending wealth
  const scoreCandidate = (c: MeltdownStrategyCandidate): number => {
    const solvencyPenalty =
      (baseline.isFullyFunded && !c.isFullyFunded ? -10_000_000 : 0) +
      Math.min(0, c.readinessScore - baseline.readinessScore) * 100_000;
    const leakageScore = c.totalLeakageSavedVsBaseline * 1.0 + c.oasClawbackSavedVsBaseline * 0.35;
    const wealthScore = c.endingNetWorthDeltaVsBaseline * 0.4;
    return solvencyPenalty + leakageScore + wealthScore;
  };

  const ranked = [...allEvaluated].sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
  const best = ranked[0];

  const hasMeaningfulOptimization =
    best.id !== baseline.id &&
    (best.totalLeakageSavedVsBaseline >= 1500 ||
      best.oasClawbackSavedVsBaseline >= 500 ||
      best.endingNetWorthDeltaVsBaseline >= 5000);

  const recommended = hasMeaningfulOptimization ? best : baseline;

  // Pick top 4 distinct comparison options: always include Recommended + Baseline + up to 2 best distinct alternatives
  const picked: MeltdownStrategyCandidate[] = [recommended];
  if (recommended.id !== baseline.id) {
    picked.push(baseline);
  }
  const seenModes = new Set<string>([
    `${recommended.drawdownStrategy}:${recommended.meltdownTargetStrategy || ''}`,
    `${baseline.drawdownStrategy}:${baseline.meltdownTargetStrategy || ''}`
  ]);

  for (const cand of ranked) {
    if (picked.length >= 4) break;
    if (picked.some((p) => p.id === cand.id)) continue;
    const modeKey = `${cand.drawdownStrategy}:${cand.meltdownTargetStrategy || ''}`;
    if (!seenModes.has(modeKey)) {
      picked.push(cand);
      seenModes.add(modeKey);
    }
  }

  let headlineSummary: string;
  if (hasMeaningfulOptimization) {
    const savingsText =
      recommended.totalLeakageSavedVsBaseline > 0
        ? `saves ~$${recommended.totalLeakageSavedVsBaseline.toLocaleString()} in lifetime CRA tax & OAS clawback`
        : `improves projected ending estate by +$${recommended.endingNetWorthDeltaVsBaseline.toLocaleString()}`;
    headlineSummary = `${recommended.label} ${savingsText} compared to standard drawdown.`;
  } else {
    headlineSummary =
      'Your projected retirement income already stays in low CRA tax brackets — Standard Tax-Efficient ordering is optimal.';
  }

  return {
    baseline,
    recommended,
    candidates: picked,
    hasMeaningfulOptimization,
    evaluatedCount: allEvaluated.length,
    baselineSummary: baselineEval.summary,
    headlineSummary
  };
}
