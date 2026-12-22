import React, { startTransition } from 'react';
import { 
  Calendar, 
  Hourglass, 
  CheckCircle2, 
  AlertTriangle, 
  DollarSign, 
  Award, 
  ChevronLeft, 
  ChevronRight, 
  TrendingUp, 
  ChevronDown, 
  ChevronUp 
} from 'lucide-react';
import { RetirementInputs, SimulationSummary } from '../types/retirement';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import { DEFAULT_TAX_YEAR_CONFIG } from '../utils/canadianTax';
import { AnimatedNumber } from './AnimatedNumber';
import { KpiFormulaTooltip } from './KpiFormulaTooltip';

const formatMillions = (val: number) => {
  if (Math.abs(val) >= 1000000) return `$${(val / 1000000).toFixed(2)}M`;
  return `$${Math.round(val / 1000)}k`;
};

const formatWholeDollar = (val: number) => `$${Math.round(val).toLocaleString()}`;
const formatCareerYears = (val: number) => {
  const rounded = Math.round(val);
  return `${rounded} ${rounded === 1 ? 'Year' : 'Years'}`;
};
const formatRetirementYears = (val: number) => `${Math.round(val)} Years`;

export interface HeroRetirementSliderProps {
  inputs?: RetirementInputs;
  summary?: SimulationSummary;
  onChangeRetirementAge?: (age: number) => void;
}

export const HeroRetirementSlider: React.FC<HeroRetirementSliderProps> = (props) => {
  // Targeted Zustand slice subscriptions
  const storeCurrentAge = useSimulationStore((state) => state.inputs.currentAge);
  const storeRetirementAge = useSimulationStore((state) => state.inputs.retirementAge);
  const storeLifeExpectancy = useSimulationStore((state) => state.inputs.lifeExpectancy);
  const storeMaritalStatus = useSimulationStore((state) => state.inputs.maritalStatus);
  const storeSpouse = useSimulationStore(useShallow((state) => state.inputs.spouse));
  const storeTargetSpending = useSimulationStore((state) => state.inputs.targetRetirementSpendingToday);
  const storeInflationRate = useSimulationStore((state) => state.inputs.inflationRate);
  const storeProvince = useSimulationStore((state) => state.inputs.province);
  const storeSummary = useSimulationStore(useShallow((state) => state.summary));
  const applyRetirementAge = useSimulationStore((state) => state.applyRetirementAge);

  const currentAge = props.inputs?.currentAge ?? storeCurrentAge;
  const retirementAge = props.inputs?.retirementAge ?? storeRetirementAge;
  const lifeExpectancy = props.inputs?.lifeExpectancy ?? storeLifeExpectancy;
  const maritalStatus = props.inputs?.maritalStatus ?? storeMaritalStatus;
  const spouse = props.inputs?.spouse ?? storeSpouse;
  const targetSpending = props.inputs?.targetRetirementSpendingToday ?? storeTargetSpending;
  const inflationRate = props.inputs?.inflationRate ?? storeInflationRate ?? 2.1;
  const inflationPct = (inflationRate > 1 ? inflationRate : inflationRate * 100).toFixed(1);
  const province = props.inputs?.province ?? storeProvince ?? 'ON';
  const provName = DEFAULT_TAX_YEAR_CONFIG.provincial[province]?.name || 'Ontario';
  const summary = props.summary ?? storeSummary;
  const onChangeRetirementAge = props.onChangeRetirementAge ?? applyRetirementAge;

  const handleRetirementAgeChange = (age: number) => {
    startTransition(() => {
      onChangeRetirementAge(age);
    });
  };

  const isCollapsed = useSimulationStore((state) => Boolean(state.collapsedSections.retirementAgeSimulator));
  const toggleSectionCollapse = useSimulationStore((state) => state.toggleSectionCollapse);
  const isExpanded = !isCollapsed;

  const yearsToRetire = Math.max(0, retirementAge - currentAge);
  const yearsInRetirement = Math.max(0, lifeExpectancy - retirementAge);

  const landmarks = [
    { age: 55, label: 'Early (55)', note: 'Coast / FIRE' },
    { age: 60, label: 'CPP Min (60)', note: '-36% CPP' },
    { age: 65, label: 'Standard (65)', note: 'Full OAS & CPP' },
    { age: 70, label: 'Max CPP (70)', note: '+42% CPP' }
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xs relative transition-colors">
      <div className="flex flex-col gap-5">
        
        {/* Top headline & status row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Target Retirement Age Simulator
              </span>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                maritalStatus === 'married'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80'
              }`}>
                {maritalStatus === 'married'
                  ? `Couple Plan (Spouse: ${spouse?.name || 'Spouse'} @ ${spouse?.retirementAge || '63'})`
                  : 'Individual Plan (Solo)'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-1">
              What Happens If You Retire at Age{' '}
              <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
                {retirementAge}
              </span>
              ?
            </h2>
          </div>

          {/* Funded Status Pill & Collapse/Expand Button */}
          <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
            {summary.isFullyFunded ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-semibold shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>100% Fully Funded to Age {lifeExpectancy}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold shadow-xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Depletes at Age {summary.portfolioDepletionAge} ({summary.yearsFunded} yrs funded)</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => toggleSectionCollapse('retirementAgeSimulator')}
              className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:hover:bg-slate-700 transition border border-slate-200/80 dark:border-slate-700/80 font-medium cursor-pointer"
              title={isExpanded ? 'Collapse Target Retirement Age Simulator' : 'Expand Target Retirement Age Simulator'}
              aria-expanded={isExpanded}
            >
              <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Simulator Body */}
        {isExpanded && (
          <>
            {/* The Slider Control */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 sm:p-5 border border-slate-200/70 dark:border-slate-700/80 flex flex-col gap-3">
              
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Interactive Retirement Age:</span>
                
                {/* Quick +/- stepper buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRetirementAgeChange(Math.max(currentAge + 1, retirementAge - 1))}
                    disabled={retirementAge <= currentAge + 1}
                    className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 transition shadow-xs cursor-pointer"
                    title="Retire 1 year earlier"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="text-sm font-bold text-slate-900 dark:text-slate-50 px-2 min-w-[3rem] text-center font-mono">
                    {retirementAge} yrs
                  </span>

                  <button
                    type="button"
                    onClick={() => handleRetirementAgeChange(Math.min(75, retirementAge + 1))}
                    disabled={retirementAge >= 75}
                    className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 transition shadow-xs cursor-pointer"
                    title="Retire 1 year later"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Range Slider Track */}
              <div className="relative pt-1 pb-2">
                <input
                  type="range" inputMode="none"
                  min={Math.max(45, currentAge)}
                  max={75}
                  step={1}
                  value={retirementAge}
                  onChange={(e) => handleRetirementAgeChange(Number(e.target.value))}
                  aria-label="Target Retirement Age"
                  className="w-full h-2 rounded-lg cursor-pointer bg-slate-200 dark:bg-slate-700 accent-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />

                {/* Quick Landmark Buttons */}
                <div className="grid grid-cols-4 gap-2 mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/80">
                  {landmarks.map((lm) => {
                    const isActive = lm.age === retirementAge;
                    const isPast = lm.age < currentAge;
                    return (
                      <button
                        key={lm.age}
                        type="button"
                        disabled={isPast}
                        onClick={() => handleRetirementAgeChange(lm.age)}
                        className={`py-2 px-2 rounded-xl text-center transition flex flex-col items-center justify-center cursor-pointer ${
                          isActive
                            ? 'bg-emerald-600 text-white font-bold ring-2 ring-emerald-500/40 shadow-xs'
                            : isPast
                            ? 'opacity-30 cursor-not-allowed bg-slate-100 dark:bg-slate-800/40 text-slate-400'
                            : 'bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80'
                        }`}
                      >
                        <span className="text-xs font-semibold">{lm.label}</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">{lm.note}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Instant Impact Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              
              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/80 rounded-xl p-3.5 flex flex-col">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                    <Hourglass className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span className="truncate">Career Remaining</span>
                  </span>
                  <KpiFormulaTooltip
                    badge="Accumulation Window"
                    title="Remaining Working & Contribution Years"
                    accent="slate"
                    explanation="Number of compounding and earning years remaining before employment income stops and retirement decumulation begins."
                    formula="Career Remaining = max(0, Target Retirement Age − Current Age)"
                    liveBreakdown={[
                      { label: 'Current Age', value: `Age ${currentAge}` },
                      { label: 'Retire Target', value: `Age ${retirementAge}` },
                      { label: 'Active Window', value: `${yearsToRetire} yrs` },
                      { label: 'Tax Jurisdiction', value: provName }
                    ]}
                    taxAssumptions={[
                      `Each working year generates 18% new RRSP room (up to $${DEFAULT_TAX_YEAR_CONFIG.registeredCaps.rrspMaxRoomBase.toLocaleString()}/yr) and CPP/CPP2 pensionable credits.`,
                      'Employment earnings are taxed under progressive federal + provincial brackets with CPP/EI payroll deductions.',
                      'Retiring before Age 65 defers access to CRA pension income splitting and the $2,000 Pension Income Credit (for RRIF income).'
                    ]}
                    citation="Accumulation Horizon Model"
                  />
                </div>
                <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 mt-1 font-mono">
                  <AnimatedNumber value={yearsToRetire} format={formatCareerYears} />
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Accumulates till age {retirementAge}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/80 rounded-xl p-3.5 flex flex-col">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Nest Egg at Retirement</span>
                  </span>
                  <KpiFormulaTooltip
                    badge="Compounding Output"
                    title="Projected Nest Egg at Selected Age"
                    accent="emerald"
                    explanation="Total nominal liquid portfolio plus net real estate equity at the end of your accumulation phase for the selected retirement age."
                    formula="Nest Egg(Age Ret) = Σ(RRSP + TFSA + FHSA + Non-Reg) + Net Home Equity − Liabilities"
                    liveBreakdown={[
                      { label: 'At Retirement', value: formatMillions(summary.netWorthAtRetirement) },
                      { label: `Peak (Age ${summary.peakNetWorthAge})`, value: formatMillions(summary.peakNetWorth) },
                      { label: 'Compounding Yrs', value: `${yearsToRetire} yrs` },
                      { label: 'Inflation Rate', value: `${inflationPct}% / yr` }
                    ]}
                    taxAssumptions={[
                      'Each extra year of work adds another year of contributions, tax-deferred compounding, and one fewer year of portfolio withdrawals.',
                      'Registered accounts (RRSP/TFSA/FHSA) compound free of annual tax drag; Non-Registered accounts incur annual tax drag.',
                      'Principal residence equity grows 100% tax-free under Canada’s Principal Residence Exemption.'
                    ]}
                    citation="Interactive Retirement Age Engine"
                  />
                </div>
                <span className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
                  <AnimatedNumber value={summary.netWorthAtRetirement} format={formatMillions} />
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Peak: <AnimatedNumber value={summary.peakNetWorth} format={formatMillions} /> (Age {summary.peakNetWorthAge})
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/80 rounded-xl p-3.5 flex flex-col">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                    <TrendingUp className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span className="truncate">Monthly Target (Inflation-Adj)</span>
                  </span>
                  <KpiFormulaTooltip
                    badge="Purchasing Power"
                    title="Inflation-Adjusted Monthly Retirement Target"
                    accent="indigo"
                    explanation="Average nominal after-tax monthly spending required during your retirement years to preserve your target lifestyle after cumulative CPI inflation."
                    formula="Annual Target(t) = Spending Today × (1 + CPI)^t  |  Monthly Avg = Mean(Annual Target in Ret.) ÷ 12"
                    liveBreakdown={[
                      { label: "Today's $/mo", value: `${formatWholeDollar(targetSpending / 12)}/mo` },
                      { label: 'Indexed Avg', value: `${formatWholeDollar(summary.averageAnnualRetirementSpendNominal / 12)}/mo` },
                      { label: 'CPI Assumption', value: `${inflationPct}% / yr` },
                      { label: 'Years to Retire', value: `${yearsToRetire} yrs` }
                    ]}
                    taxAssumptions={[
                      'Expressed in net after-tax dollars—gross portfolio withdrawals are higher when drawing taxable RRSP/RRIF funds.',
                      `CRA federal and ${provName} tax brackets, Basic Personal Amounts, and OAS thresholds are indexed at the same ${(inflationRate * 100).toFixed(1)}% CPI rate.`,
                      'Delaying retirement shifts your retirement window further out, raising nominal inflation-adjusted dollars needed per month.'
                    ]}
                    citation="CPI Indexed Spending & Bracket Model"
                  />
                </div>
                <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 mt-1 font-mono">
                  <AnimatedNumber value={summary.averageAnnualRetirementSpendNominal / 12} format={formatWholeDollar} /> /mo
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Today's $: <AnimatedNumber value={targetSpending / 12} format={formatWholeDollar} /> /mo
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/80 rounded-xl p-3.5 flex flex-col">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                    <Award className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span className="truncate">Retirement Horizon</span>
                  </span>
                  <KpiFormulaTooltip
                    badge="Decumulation Span"
                    title="Modeled Retirement Longevity Horizon"
                    accent="blue"
                    explanation="Total number of years your portfolio and government pensions must sustain your inflation-adjusted living expenses."
                    formula="Retirement Horizon = max(0, Life Expectancy − Target Retirement Age)"
                    liveBreakdown={[
                      { label: 'Retire Age', value: `Age ${retirementAge}` },
                      { label: 'Life Expectancy', value: `Age ${lifeExpectancy}` },
                      { label: 'Decumulation', value: `${yearsInRetirement} yrs` },
                      { label: 'Funded Status', value: summary.isFullyFunded ? '100% Funded' : `${summary.yearsFunded} yrs funded` }
                    ]}
                    taxAssumptions={[
                      'CPP timing adjusts lifetime benefit from −36% at Age 60 to +42% at Age 70 (fully taxable, CPI-indexed).',
                      'OAS starts between Age 65 and 70 (+36% max deferral) with an automatic +10% statutory boost at Age 75+.',
                      'RRSP converts to RRIF at Age 71; any remaining RRIF balance at death triggers terminal deemed disposition tax unless rolled to a surviving spouse.'
                    ]}
                    citation="CPP / OAS / RRIF Lifecycle Rules"
                  />
                </div>
                <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 mt-1 font-mono">
                  <AnimatedNumber value={yearsInRetirement} format={formatRetirementYears} />
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Up to age {lifeExpectancy} life expectancy
                </span>
              </div>

            </div>
          </>
        )}

      </div>
    </div>
  );
};
