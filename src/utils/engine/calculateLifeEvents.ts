import {
  CashflowBufferAccount,
  LifeEvent,
  LifeEventCategory,
  LifeEventKind,
  RetirementInputs
} from '../../types/retirement';
import { calculateProratedCanadianTax, TFSA_ANNUAL_LIMIT } from '../canadianTax';
import { ContributionBalances } from './calculateContributions';

export const DEFAULT_CASHFLOW_BUFFER_ORDER: CashflowBufferAccount[] = ['nonReg', 'tfsa', 'rrsp'];

export function resolveCashflowBufferOrder(order?: CashflowBufferAccount[]): CashflowBufferAccount[] {
  if (order === undefined) {
    return [...DEFAULT_CASHFLOW_BUFFER_ORDER];
  }
  const seen = new Set<CashflowBufferAccount>();
  const valid: CashflowBufferAccount[] = [];
  for (const item of order) {
    if ((item === 'nonReg' || item === 'tfsa' || item === 'rrsp') && !seen.has(item)) {
      seen.add(item);
      valid.push(item);
    }
  }
  return valid;
}

export function getBufferAccountLabel(account: CashflowBufferAccount): string {
  switch (account) {
    case 'nonReg':
      return 'Non-Registered';
    case 'tfsa':
      return 'TFSA';
    case 'rrsp':
      return 'RRSP';
  }
}

export interface LifeEventPreset {
  id: string;
  name: string;
  category: LifeEventCategory;
  kind: LifeEventKind;
  defaultAgeOffset: number;
  durationYears: number;
  amount: number;
  inflationAdjusted: boolean;
  isTaxable?: boolean;
  incomeReductionPercent?: number;
  replacementIncome?: number;
  affectsPerson?: 'primary' | 'spouse' | 'both';
  tagline: string;
  description: string;
}

export const LIFE_EVENT_PRESETS: LifeEventPreset[] = [
  {
    id: 'preset_inheritance',
    name: 'Expected Inheritance',
    category: 'inheritance',
    kind: 'inflow',
    defaultAgeOffset: 15,
    durationYears: 1,
    amount: 150000,
    inflationAdjusted: false,
    isTaxable: false,
    tagline: '+$150k • Tax-Free (CRA)',
    description: 'Tax-free Canadian estate inheritance deposited into TFSA room and non-registered savings.'
  },
  {
    id: 'preset_education_resp',
    name: 'RESP / University Funding',
    category: 'education_resp',
    kind: 'outflow',
    defaultAgeOffset: 10,
    durationYears: 4,
    amount: 20000,
    inflationAdjusted: true,
    tagline: '-$20k/yr × 4 yrs',
    description: 'Four-year post-secondary tuition & residence funding shock beyond regular monthly budgets.'
  },
  {
    id: 'preset_home_renovation',
    name: 'Home Renovation',
    category: 'home_renovation',
    kind: 'outflow',
    defaultAgeOffset: 5,
    durationYears: 1,
    amount: 40000,
    inflationAdjusted: true,
    tagline: '-$40k • One-Time',
    description: 'Major kitchen, roof, or structural upgrade funded from cash flow or liquid reserves.'
  },
  {
    id: 'preset_vehicle_purchase',
    name: 'Vehicle Purchase',
    category: 'vehicle_purchase',
    kind: 'outflow',
    defaultAgeOffset: 4,
    durationYears: 1,
    amount: 45000,
    inflationAdjusted: true,
    tagline: '-$45k • Cash Purchase',
    description: 'Outright cash purchase or major down payment for a replacement family vehicle.'
  },
  {
    id: 'preset_sabbatical_travel',
    name: 'Sabbatical / Travel Year',
    category: 'sabbatical_travel',
    kind: 'income_shock',
    defaultAgeOffset: 6,
    durationYears: 1,
    amount: 15000,
    inflationAdjusted: true,
    incomeReductionPercent: 100,
    replacementIncome: 0,
    affectsPerson: 'primary',
    tagline: '100% Income Pause + $15k Travel',
    description: 'One-year unpaid career sabbatical with an additional travel & living experience budget.'
  },
  {
    id: 'preset_temporary_layoff',
    name: 'Temporary Layoff Period',
    category: 'temporary_layoff',
    kind: 'income_shock',
    defaultAgeOffset: 3,
    durationYears: 1,
    amount: 0,
    inflationAdjusted: true,
    incomeReductionPercent: 50,
    replacementIncome: 14000,
    affectsPerson: 'primary',
    tagline: '6-Mo Layoff (-50% Pay) + EI Offset',
    description: 'Models a 6-month temporary layoff with Employment Insurance / severance taxable replacement.'
  }
];

export interface ActiveLifeEventDetail {
  event: LifeEvent;
  yearOffset: number;
  inflowNominal: number;
  taxableInflowNominal: number;
  taxFreeInflowNominal: number;
  outflowNominal: number;
  incomeReductionPercent: number;
  replacementIncomeNominal: number;
}

export interface YearLifeEventsEvaluation {
  hasEvents: boolean;
  pIncomeMultiplier: number;
  sIncomeMultiplier: number;
  taxFreeInflowNominal: number;
  taxableInflowNominal: number;
  totalInflowNominal: number;
  outflowNominal: number;
  activeEvents: ActiveLifeEventDetail[];
  eventNames: string[];
}

/**
 * Evaluates all enabled discrete life events and cash flow shocks active at a specific age.
 */
export function evaluateLifeEventsForYear(
  age: number,
  inflationFactor: number,
  inputs: RetirementInputs,
  isCouple: boolean
): YearLifeEventsEvaluation {
  const events = inputs.lifeEvents;
  if (!events || events.length === 0) {
    return {
      hasEvents: false,
      pIncomeMultiplier: 1,
      sIncomeMultiplier: 1,
      taxFreeInflowNominal: 0,
      taxableInflowNominal: 0,
      totalInflowNominal: 0,
      outflowNominal: 0,
      activeEvents: [],
      eventNames: []
    };
  }

  let pIncomeMultiplier = 1;
  let sIncomeMultiplier = 1;
  let taxFreeInflowNominal = 0;
  let taxableInflowNominal = 0;
  let outflowNominal = 0;
  const activeEvents: ActiveLifeEventDetail[] = [];
  const eventNames: string[] = [];

  for (const ev of events) {
    if (!ev.enabled) continue;
    const duration = Math.max(1, Math.round(ev.durationYears || 1));
    const startAge = Math.round(ev.startAge);
    if (age < startAge || age >= startAge + duration) continue;

    const scale = ev.inflationAdjusted ? inflationFactor : 1;
    const baseAmt = Math.max(0, Number(ev.amount) || 0) * scale;
    let evInflow = 0;
    let evTaxableInflow = 0;
    let evTaxFreeInflow = 0;
    let evOutflow = 0;
    let evReductionPct = 0;
    let evReplacementNominal = 0;

    if (ev.kind === 'inflow') {
      evInflow = baseAmt;
      if (ev.isTaxable) {
        evTaxableInflow = baseAmt;
        taxableInflowNominal += baseAmt;
      } else {
        evTaxFreeInflow = baseAmt;
        taxFreeInflowNominal += baseAmt;
      }
    } else if (ev.kind === 'outflow') {
      evOutflow = baseAmt;
      outflowNominal += baseAmt;
    } else if (ev.kind === 'income_shock') {
      evReductionPct = Math.min(100, Math.max(0, Number(ev.incomeReductionPercent) || 0));
      const factor = 1 - evReductionPct / 100;
      const target = ev.affectsPerson || 'primary';
      if (target === 'primary' || target === 'both') {
        pIncomeMultiplier = Math.min(pIncomeMultiplier, factor);
      }
      if (isCouple && (target === 'spouse' || target === 'both')) {
        sIncomeMultiplier = Math.min(sIncomeMultiplier, factor);
      }
      if (baseAmt > 0) {
        evOutflow = baseAmt;
        outflowNominal += baseAmt;
      }
      const repl = Math.max(0, Number(ev.replacementIncome) || 0) * scale;
      if (repl > 0) {
        evReplacementNominal = repl;
        evInflow = repl;
        evTaxableInflow = repl;
        taxableInflowNominal += repl;
      }
    }

    activeEvents.push({
      event: ev,
      yearOffset: age - startAge + 1,
      inflowNominal: evInflow,
      taxableInflowNominal: evTaxableInflow,
      taxFreeInflowNominal: evTaxFreeInflow,
      outflowNominal: evOutflow,
      incomeReductionPercent: evReductionPct,
      replacementIncomeNominal: evReplacementNominal
    });
    eventNames.push(ev.name);
  }

  return {
    hasEvents: activeEvents.length > 0,
    pIncomeMultiplier,
    sIncomeMultiplier,
    taxFreeInflowNominal,
    taxableInflowNominal,
    totalInflowNominal: taxFreeInflowNominal + taxableInflowNominal,
    outflowNominal,
    activeEvents,
    eventNames
  };
}

export interface LiquidDeficitDrawResult {
  nonRegWithdrawn: number;
  tfsaWithdrawn: number;
  rrspWithdrawn: number;
  pNonRegWithdrawn: number;
  sNonRegWithdrawn: number;
  pTfsaWithdrawn: number;
  sTfsaWithdrawn: number;
  pRrspWithdrawn: number;
  sRrspWithdrawn: number;
  rrspWithdrawalTax: number;
  pRrspTax: number;
  sRrspTax: number;
  totalFunded: number;
  remainingGap: number;
  accountsUsed: CashflowBufferAccount[];
}

/**
 * Funds a cash flow deficit at any stage of life by cascading through the user's
 * selected buffer accounts in priority order (default: Non-Registered -> TFSA -> RRSP).
 */
export function fundLiquidCashDeficit(
  deficitAmount: number,
  balances: ContributionBalances,
  isCouple: boolean,
  province: RetirementInputs['province'],
  age: number,
  existingPrimaryTaxable: number,
  bufferOrder?: CashflowBufferAccount[],
  existingSpouseTaxable: number = 0,
  spouseAge?: number,
  yearFraction: number = 1
): LiquidDeficitDrawResult {
  if (deficitAmount <= 1) {
    return {
      nonRegWithdrawn: 0,
      tfsaWithdrawn: 0,
      rrspWithdrawn: 0,
      pNonRegWithdrawn: 0,
      sNonRegWithdrawn: 0,
      pTfsaWithdrawn: 0,
      sTfsaWithdrawn: 0,
      pRrspWithdrawn: 0,
      sRrspWithdrawn: 0,
      rrspWithdrawalTax: 0,
      pRrspTax: 0,
      sRrspTax: 0,
      totalFunded: 0,
      remainingGap: 0,
      accountsUsed: []
    };
  }

  const activeOrder = resolveCashflowBufferOrder(bufferOrder);
  let needed = deficitAmount;
  let pNonRegWithdrawn = 0;
  let sNonRegWithdrawn = 0;
  let pTfsaWithdrawn = 0;
  let sTfsaWithdrawn = 0;
  let pRrspWithdrawn = 0;
  let sRrspWithdrawn = 0;
  let pRrspTax = 0;
  let sRrspTax = 0;
  const accountsUsed: CashflowBufferAccount[] = [];

  for (const account of activeOrder) {
    if (needed <= 1) break;

    if (account === 'nonReg') {
      const totalNonReg = Math.max(0, balances.pNonReg) + (isCouple ? Math.max(0, balances.sNonReg) : 0);
      if (totalNonReg > 0) {
        const draw = Math.min(needed, totalNonReg);
        const pRatio = balances.pNonReg > 0 ? balances.pNonReg / totalNonReg : 0;
        const pDraw = Math.min(balances.pNonReg, draw * pRatio);
        const sDraw = isCouple ? Math.min(balances.sNonReg, Math.max(0, draw - pDraw)) : 0;
        const actualDraw = pDraw + sDraw;

        if (balances.customAccountsState && balances.customAccountsState.length > 0 && balances.pNonReg > 0 && pDraw > 0) {
          const customScale = Math.max(0, 1 - pDraw / balances.pNonReg);
          balances.customAccountsState.forEach((acc) => {
            acc.balance = Math.max(0, acc.balance * customScale);
          });
        }

        balances.pNonReg = Math.max(0, balances.pNonReg - pDraw);
        balances.sNonReg = Math.max(0, balances.sNonReg - sDraw);
        pNonRegWithdrawn += pDraw;
        sNonRegWithdrawn += sDraw;
        needed = Math.max(0, needed - actualDraw);
        if (actualDraw > 0) accountsUsed.push('nonReg');
      }
    } else if (account === 'tfsa') {
      const totalTfsa = Math.max(0, balances.pTfsa) + (isCouple ? Math.max(0, balances.sTfsa) : 0);
      if (totalTfsa > 0) {
        const draw = Math.min(needed, totalTfsa);
        const pRatio = balances.pTfsa > 0 ? balances.pTfsa / totalTfsa : 0;
        const pDraw = Math.min(balances.pTfsa, draw * pRatio);
        const sDraw = isCouple ? Math.min(balances.sTfsa, Math.max(0, draw - pDraw)) : 0;
        const actualDraw = pDraw + sDraw;

        balances.pTfsa = Math.max(0, balances.pTfsa - pDraw);
        balances.sTfsa = Math.max(0, balances.sTfsa - sDraw);
        pTfsaWithdrawn += pDraw;
        sTfsaWithdrawn += sDraw;
        needed = Math.max(0, needed - actualDraw);
        if (actualDraw > 0) accountsUsed.push('tfsa');
      }
    } else if (account === 'rrsp') {
      const totalRrsp = Math.max(0, balances.pRrsp) + (isCouple ? Math.max(0, balances.sRrsp) : 0);
      if (totalRrsp > 0) {
        const pBaseTaxObj = calculateProratedCanadianTax(existingPrimaryTaxable, province, age, 0, yearFraction);
        const sAgeVal = spouseAge ?? age;
        const sBaseTaxObj = isCouple ? calculateProratedCanadianTax(existingSpouseTaxable, province, sAgeVal, 0, yearFraction) : { totalTax: 0, marginalRate: 0 };

        // Iterative 3-pass gross-up solver so net after-tax RRSP proceeds match `needed` accurately across CRA tax brackets
        const pRatio = balances.pRrsp > 0 ? balances.pRrsp / totalRrsp : 0;
        const blendedMarginal = Math.min(
          0.535,
          Math.max(0.15, (pBaseTaxObj.marginalRate || 0.3) * pRatio + (sBaseTaxObj.marginalRate || 0.25) * (1 - pRatio))
        );
        let grossGuess = Math.min(totalRrsp, needed / Math.max(0.45, 1 - blendedMarginal));

        for (let iter = 0; iter < 3; iter++) {
          const pTry = Math.min(balances.pRrsp, grossGuess * pRatio);
          const sTry = isCouple ? Math.min(balances.sRrsp, Math.max(0, grossGuess - pTry)) : 0;
          const pTaxDelta = Math.max(
            0,
            calculateProratedCanadianTax(existingPrimaryTaxable + pTry, province, age, 0, yearFraction).totalTax - pBaseTaxObj.totalTax
          );
          const sTaxDelta = isCouple && sTry > 0
            ? Math.max(0, calculateProratedCanadianTax(existingSpouseTaxable + sTry, province, sAgeVal, 0, yearFraction).totalTax - sBaseTaxObj.totalTax)
            : 0;
          const netProceeds = Math.max(0, pTry + sTry - pTaxDelta - sTaxDelta);
          const diff = needed - netProceeds;
          if (Math.abs(diff) <= 5 || grossGuess >= totalRrsp - 1) break;
          const effRate = grossGuess > 0 ? (pTaxDelta + sTaxDelta) / grossGuess : blendedMarginal;
          grossGuess = Math.min(totalRrsp, Math.max(0, grossGuess + diff / Math.max(0.42, 1 - effRate)));
        }

        const pDraw = Math.min(balances.pRrsp, grossGuess * pRatio);
        const sDraw = isCouple ? Math.min(balances.sRrsp, Math.max(0, grossGuess - pDraw)) : 0;
        const actualGross = pDraw + sDraw;

        balances.pRrsp = Math.max(0, balances.pRrsp - pDraw);
        balances.sRrsp = Math.max(0, balances.sRrsp - sDraw);

        const pTaxAdded = pDraw > 0
          ? Math.max(0, calculateProratedCanadianTax(existingPrimaryTaxable + pDraw, province, age, 0, yearFraction).totalTax - pBaseTaxObj.totalTax)
          : 0;
        const sTaxAdded = isCouple && sDraw > 0
          ? Math.max(0, calculateProratedCanadianTax(existingSpouseTaxable + sDraw, province, sAgeVal, 0, yearFraction).totalTax - sBaseTaxObj.totalTax)
          : 0;

        const netFromRrsp = Math.max(0, actualGross - pTaxAdded - sTaxAdded);
        pRrspWithdrawn += pDraw;
        sRrspWithdrawn += sDraw;
        pRrspTax += pTaxAdded;
        sRrspTax += sTaxAdded;
        needed = Math.max(0, needed - netFromRrsp);
        if (actualGross > 0) accountsUsed.push('rrsp');
      }
    }
  }

  const nonRegWithdrawn = pNonRegWithdrawn + sNonRegWithdrawn;
  const tfsaWithdrawn = pTfsaWithdrawn + sTfsaWithdrawn;
  const rrspWithdrawn = pRrspWithdrawn + sRrspWithdrawn;
  const rrspWithdrawalTax = pRrspTax + sRrspTax;

  return {
    nonRegWithdrawn,
    tfsaWithdrawn,
    rrspWithdrawn,
    pNonRegWithdrawn,
    sNonRegWithdrawn,
    pTfsaWithdrawn,
    sTfsaWithdrawn,
    pRrspWithdrawn,
    sRrspWithdrawn,
    rrspWithdrawalTax,
    pRrspTax,
    sRrspTax,
    totalFunded: Math.max(0, deficitAmount - needed),
    remainingGap: needed,
    accountsUsed
  };
}

/**
 * Generates concise audit notes when buffer accounts are depleted to cover a cash flow shortfall.
 */
export function formatCashflowBufferDrawNotes(
  age: number,
  deficitDraw: LiquidDeficitDrawResult,
  isRetired: boolean,
  bufferOrder?: CashflowBufferAccount[]
): string[] {
  const notes: string[] = [];
  const sources: string[] = [];
  if (deficitDraw.nonRegWithdrawn > 1) {
    sources.push(`Non-Reg $${Math.round(deficitDraw.nonRegWithdrawn).toLocaleString()}`);
  }
  if (deficitDraw.tfsaWithdrawn > 1) {
    sources.push(`TFSA $${Math.round(deficitDraw.tfsaWithdrawn).toLocaleString()}`);
  }
  if (deficitDraw.rrspWithdrawn > 1) {
    sources.push(
      `${age >= 72 ? 'RRIF' : 'RRSP'} $${Math.round(deficitDraw.rrspWithdrawn).toLocaleString()}${
        deficitDraw.rrspWithdrawalTax > 1
          ? ` (+$${Math.round(deficitDraw.rrspWithdrawalTax).toLocaleString()} CRA tax)`
          : ''
      }`
    );
  }

  if (sources.length > 0) {
    const phaseLabel = isRetired ? 'Retirement Shortfall Buffer Draw' : 'Early Account Depletion (Cash Flow Deficit)';
    notes.push(
      `⚠️ ${phaseLabel} (Age ${age}): Depleted ${sources.join(' → ')} to fund $${Math.round(deficitDraw.totalFunded).toLocaleString()} cash flow shortfall.`
    );
  }

  if (deficitDraw.remainingGap > 100) {
    const activeOrder = resolveCashflowBufferOrder(bufferOrder);
    const bufferDesc = activeOrder.length > 0
      ? activeOrder.map(getBufferAccountLabel).join(' → ')
      : 'no buffer accounts selected';
    notes.push(
      `🚨 Unfunded Cash Flow Shortfall (Age ${age}): $${Math.round(deficitDraw.remainingGap).toLocaleString()} remains unpaid after exhausting selected buffers (${bufferDesc}).`
    );
  }

  return notes;
}

/**
 * Deposits a lump-sum windfall (e.g., tax-free inheritance) into available TFSA room first,
 * then into Non-Registered savings (and syncs custom non-reg accounts if present).
 */
export function depositWindfallToAccounts(
  netWindfallAmount: number,
  balances: ContributionBalances,
  isCouple: boolean,
  inflationFactor: number,
  alreadyContributedTfsaPrimary: number,
  alreadyContributedTfsaSpouse: number
): { tfsaAddedPrimary: number; tfsaAddedSpouse: number; nonRegAddedPrimary: number; nonRegAddedSpouse: number } {
  if (netWindfallAmount <= 1) {
    return { tfsaAddedPrimary: 0, tfsaAddedSpouse: 0, nonRegAddedPrimary: 0, nonRegAddedSpouse: 0 };
  }

  let pool = netWindfallAmount;
  const tfsaAnnualLimit = TFSA_ANNUAL_LIMIT * inflationFactor;

  const pTfsaRoom = Math.max(0, tfsaAnnualLimit - alreadyContributedTfsaPrimary);
  const tfsaAddedPrimary = Math.min(pool, pTfsaRoom);
  balances.pTfsa += tfsaAddedPrimary;
  pool -= tfsaAddedPrimary;

  let tfsaAddedSpouse = 0;
  if (isCouple && pool > 1) {
    const sTfsaRoom = Math.max(0, tfsaAnnualLimit - alreadyContributedTfsaSpouse);
    tfsaAddedSpouse = Math.min(pool, sTfsaRoom);
    balances.sTfsa += tfsaAddedSpouse;
    pool -= tfsaAddedSpouse;
  }

  let nonRegAddedPrimary = 0;
  let nonRegAddedSpouse = 0;
  if (pool > 0) {
    const hasCustomNonReg = Boolean(balances.customAccountsState && balances.customAccountsState.length > 0);
    if (isCouple && !hasCustomNonReg) {
      nonRegAddedPrimary = pool / 2;
      nonRegAddedSpouse = pool / 2;
      balances.pNonReg += nonRegAddedPrimary;
      balances.sNonReg += nonRegAddedSpouse;
    } else {
      nonRegAddedPrimary = pool;
      balances.pNonReg += pool;
      if (hasCustomNonReg) {
        const perAcc = pool / balances.customAccountsState.length;
        balances.customAccountsState.forEach((acc) => {
          acc.balance += perAcc;
        });
      }
    }
  }

  return { tfsaAddedPrimary, tfsaAddedSpouse, nonRegAddedPrimary, nonRegAddedSpouse };
}

/**
 * Generates human-readable audit notes for active discrete life events in a simulation year.
 */
export function formatLifeEventYearNotes(
  age: number,
  evalResult: YearLifeEventsEvaluation,
  incomeLostNominal: number,
  deficitDraw?: LiquidDeficitDrawResult
): string[] {
  const notes: string[] = [];
  for (const item of evalResult.activeEvents) {
    const ev = item.event;
    const durationTag =
      ev.durationYears > 1 ? ` (Yr ${item.yearOffset}/${ev.durationYears})` : '';

    if (ev.kind === 'inflow') {
      const taxLabel = ev.isTaxable ? 'taxable' : '100% tax-free';
      notes.push(
        `💰 Life Event: ${ev.name}${durationTag} (+$${Math.round(item.inflowNominal).toLocaleString()} ${taxLabel} windfall deposited into savings).`
      );
    } else if (ev.kind === 'outflow') {
      notes.push(
        `🧾 Life Event: ${ev.name}${durationTag} (-$${Math.round(item.outflowNominal).toLocaleString()} discrete cash outflow).`
      );
    } else if (ev.kind === 'income_shock') {
      const parts: string[] = [];
      if (item.incomeReductionPercent > 0) {
        parts.push(
          `-${item.incomeReductionPercent}% income${
            incomeLostNominal > 0 ? ` (-$${Math.round(incomeLostNominal).toLocaleString()})` : ''
          }`
        );
      }
      if (item.replacementIncomeNominal > 0) {
        parts.push(`+$${Math.round(item.replacementIncomeNominal).toLocaleString()} EI/severance offset`);
      }
      if (item.outflowNominal > 0) {
        parts.push(`-$${Math.round(item.outflowNominal).toLocaleString()} extra cost`);
      }
      notes.push(
        `⏸️ Life Event: ${ev.name}${durationTag} at Age ${age} (${parts.join(', ') || 'income pause'}).`
      );
    }
  }

  if (deficitDraw && deficitDraw.totalFunded > 100) {
    const sources: string[] = [];
    if (deficitDraw.nonRegWithdrawn > 0) {
      sources.push(`Non-Reg $${Math.round(deficitDraw.nonRegWithdrawn).toLocaleString()}`);
    }
    if (deficitDraw.tfsaWithdrawn > 0) {
      sources.push(`TFSA $${Math.round(deficitDraw.tfsaWithdrawn).toLocaleString()}`);
    }
    if (deficitDraw.rrspWithdrawn > 0) {
      sources.push(
        `RRSP $${Math.round(deficitDraw.rrspWithdrawn).toLocaleString()} (+$${Math.round(deficitDraw.rrspWithdrawalTax).toLocaleString()} tax)`
      );
    }
    notes.push(
      `🏦 Cash Shock Funded from Reserves (Age ${age}): Drew ${sources.join(' + ')} to cover temporary cash flow shortfall.`
    );
  }

  return notes;
}
