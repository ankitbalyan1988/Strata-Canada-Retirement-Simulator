import React, { useState, useMemo, useEffect, useCallback, useRef, useDeferredValue } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  Users,
  User,
  Heart,
  ShieldCheck,
  Sparkles,
  MapPin,
  Save,
  RotateCcw
} from 'lucide-react';
import {
  CanadianProvince,
  MaritalStatus,
  RetirementInputs
} from '../types/retirement';
import {
  useSimulationStore,
  markOnboardingCompleted,
  InputTab
} from '../store/useSimulationStore';
import { DEFAULT_SPOUSE_INPUTS } from '../utils/presets';
import { PROVINCIAL_BRACKETS } from '../utils/canadianTax';
import { getDebtQualifierFlags, getEffectiveDebts } from '../utils/debtCalculator';
import {
  getActiveAdditionalProperties,
  calculateRemainingMortgageBalance
} from '../utils/mortgage';
import { normalizeDobFields } from '../utils/dateOfBirth';
import { runRetirementSimulation } from '../utils/simulator';
import {
  optimizeRrspMeltdownAndOas,
  MeltdownStrategyCandidate
} from '../utils/meltdownOptimizer';
import { AppIcon } from './AppIcon';
import { PrimaryProfileTab } from './InputTabs/PrimaryProfileTab';
import { LivingExpensesTab } from './InputTabs/LivingExpensesTab';
import { LifeEventsTab } from './InputTabs/LifeEventsTab';
import { PrimaryAccountsTab } from './InputTabs/PrimaryAccountsTab';
import { DebtsTab } from './InputTabs/DebtsTab';
import { RealEstateTab } from './InputTabs/RealEstateTab';
import { SpouseProfileTab } from './InputTabs/SpouseProfileTab';
import { PensionsTab } from './InputTabs/PensionsTab';
import { ReturnsInflationTab } from './InputTabs/ReturnsInflationTab';
import { DrawdownStrategyTab } from './InputTabs/DrawdownStrategyTab';
import { ExpatRelocationTab } from './InputTabs/ExpatRelocationTab';

type WizardStepId = InputTab | 'optimizer';

interface WizardStepMeta {
  id: WizardStepId;
  shortTitle: string;
  title: string;
  subtitle: string;
}

const formatCur = (val: number): string => {
  if (!Number.isFinite(val)) return '$0';
  if (Math.abs(val) >= 1_000_000) {
    return `$${(val / 1_000_000).toFixed(2)}M`;
  }
  return `$${Math.round(val).toLocaleString()}`;
};

const formatExactDollar = (val: number): string => {
  if (!Number.isFinite(val)) return '$0';
  return `$${Math.round(val).toLocaleString()}`;
};

export const GuidedOnboardingWizard: React.FC = () => {
  const storeInputs = useSimulationStore((state) => state.inputs);
  const activePresetId = useSimulationStore((state) => state.activePresetId);
  const setInputs = useSimulationStore((state) => state.setInputs);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const setActiveDashboardTab = useSimulationStore((state) => state.setActiveDashboardTab);
  const setIsOnboardingWizardOpen = useSimulationStore((state) => state.setIsOnboardingWizardOpen);
  const showToast = useSimulationStore((state) => state.showToast);

  const [draft, setDraft] = useState<RetirementInputs>(() => normalizeDobFields(storeInputs));
  const [activeStepId, setActiveStepId] = useState<WizardStepId>('personal');
  const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepId>>(() => new Set(['personal']));
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [hasEditedDraft, setHasEditedDraft] = useState<boolean>(false);

  const contentScrollRef = useRef<HTMLDivElement>(null);
  const isFreshBlankCanvas = activePresetId === 'blank';

  // Lock body scroll & support Escape key while full-screen modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markOnboardingCompleted();
        setIsOnboardingWizardOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setIsOnboardingWizardOpen]);

  // Unified draft state updater compatible with all 11 InputTab components
  const handleDraftChange = useCallback(
    (updater: React.SetStateAction<RetirementInputs>) => {
      setHasEditedDraft(true);
      setDraft((prev) => {
        const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
        if (!nextRaw || typeof nextRaw !== 'object') return prev;
        if (
          nextRaw.dateOfBirth !== prev.dateOfBirth ||
          nextRaw.spouse?.dateOfBirth !== prev.spouse?.dateOfBirth
        ) {
          return normalizeDobFields(nextRaw);
        }
        return nextRaw;
      });
    },
    []
  );

  // Derive the exact same conditional tab visibility as InputPanel.tsx
  const qualifiers = useMemo(() => {
    const dFlags = getDebtQualifierFlags(draft);
    const activeAdditional = getActiveAdditionalProperties(draft);
    const housingStatus: 'own' | 'rent' =
      draft.housingStatus ??
      (draft.realEstate?.ownsHome && draft.realEstate?.purchaseType !== 'future'
        ? 'own'
        : draft.realEstate?.purchaseType === 'future'
        ? 'rent'
        : draft.realEstate?.ownsHome === false
        ? 'rent'
        : 'own');
    const planFutureHome: boolean =
      draft.planFutureHomePurchase ??
      Boolean(draft.realEstate?.ownsHome && draft.realEstate?.purchaseType === 'future');
    const showRealEstateSection =
      housingStatus === 'own' || (housingStatus === 'rent' && planFutureHome) || activeAdditional.length > 0;
    const planExpatExit: boolean = draft.planExpatExit ?? Boolean(draft.expat?.planToEmigrate);
    const isMarried = draft.maritalStatus === 'married';

    return {
      hasDebts: dFlags.hasDebtModule,
      isFutureOnlyDebtMode: dFlags.isFutureOnlyDebtMode,
      housingStatus,
      additionalPropertiesCount: activeAdditional.length,
      showRealEstateSection,
      planExpatExit,
      isMarried
    };
  }, [draft]);

  // Build ordered wizard steps mirroring every visible tab in InputPanel + final Optimizer step
  const visibleSteps = useMemo<WizardStepMeta[]>(() => {
    const steps: Array<WizardStepMeta & { show: boolean }> = [
      {
        id: 'personal',
        shortTitle: 'Primary Profile',
        title: 'Primary Profile & Planning Scope',
        subtitle: 'Set your name, birth date, retirement timeline, employment income, and enable housing, debt, or expat modules.',
        show: true
      },
      {
        id: 'expenses',
        shortTitle: 'Living Expenses',
        title: 'Living Expenses & Retirement Budget',
        subtitle: 'Itemize monthly living costs in today’s dollars and fine-tune your target annual retirement spending.',
        show: true
      },
      {
        id: 'events',
        shortTitle: 'Life Events',
        title: 'Life Events & Cash-Flow Shocks',
        subtitle: 'Model one-time or recurring events such as inheritances, RESP tuition, renovations, sabbaticals, or layoffs.',
        show: true
      },
      {
        id: 'accounts',
        shortTitle: 'Primary Accounts',
        title: 'Canadian Investment Accounts',
        subtitle: 'Configure RRSP, TFSA, FHSA, employer RRSP matching, Non-Registered holdings, and contribution priority waterfall.',
        show: true
      },
      {
        id: 'debts',
        shortTitle: qualifiers.isFutureOnlyDebtMode ? 'Future Debts' : 'Debts & Loans',
        title: qualifiers.isFutureOnlyDebtMode ? 'Future Debts & Loans' : 'Consumer & Fixed-Term Debts',
        subtitle: 'Track current or planned non-mortgage loans, APRs, and Avalanche vs. Snowball payoff priority.',
        show: qualifiers.hasDebts
      },
      {
        id: 'realestate',
        shortTitle:
          qualifiers.housingStatus === 'rent' && qualifiers.additionalPropertiesCount === 0
            ? 'Future Home'
            : 'Real Estate',
        title:
          qualifiers.housingStatus === 'rent' && qualifiers.additionalPropertiesCount === 0
            ? 'Planned Future Home Purchase'
            : 'Primary Home & Investment Real Estate',
        subtitle: 'Model your primary residence, mortgage terms, future downsizing or purchase, and any additional properties.',
        show: qualifiers.showRealEstateSection
      },
      {
        id: 'spouse',
        shortTitle: 'Spouse Profile',
        title: 'Spouse / Common-Law Partner Profile',
        subtitle: 'Enter your partner’s birth date, income, registered & taxable accounts, CPP/OAS, and pension income splitting.',
        show: qualifiers.isMarried
      },
      {
        id: 'pensions',
        shortTitle: 'CPP & OAS',
        title: 'CPP, OAS & Workplace Pensions',
        subtitle: 'Tune CPP/OAS claiming ages, Service Canada estimates, years in Canada, and defined-benefit workplace pensions.',
        show: true
      },
      {
        id: 'market',
        shortTitle: 'Returns & CPI',
        title: 'Expected Returns & Inflation',
        subtitle: 'Customize per-account investment return rates, inflation assumptions, and non-registered tax drag.',
        show: true
      },
      {
        id: 'strategy',
        shortTitle: 'Drawdown',
        title: 'Withdrawal & Cash-Flow Buffer Strategy',
        subtitle: 'Set your retirement drawdown sequence and emergency cash-flow deficit buffer account order.',
        show: true
      },
      {
        id: 'expat',
        shortTitle: 'Expat Relocation',
        title: 'Canadian Expat & Emigration Planning',
        subtitle: 'Configure destination country, emigration age, deemed departure tax, and cross-border withholding rules.',
        show: qualifiers.planExpatExit
      },
      {
        id: 'optimizer',
        shortTitle: 'Tax Optimizer',
        title: 'Automated RRSP Meltdown & OAS Clawback Optimizer',
        subtitle: 'We evaluated your complete Canadian household plan across multiple meltdown windows and CRA bracket ceilings to minimize lifetime tax and OAS clawback.',
        show: true
      }
    ];

    return steps
      .filter((s) => s.show)
      .map(({ id, shortTitle, title, subtitle }) => ({ id, shortTitle, title, subtitle }));
  }, [qualifiers]);

  // If the current step becomes hidden (e.g. toggling off Married or Debts), fall back cleanly
  useEffect(() => {
    if (!visibleSteps.some((s) => s.id === activeStepId)) {
      setActiveStepId('personal');
    }
  }, [visibleSteps, activeStepId]);

  const activeStepIndex = Math.max(
    0,
    visibleSteps.findIndex((s) => s.id === activeStepId)
  );
  const activeStepMeta = visibleSteps[activeStepIndex] ?? visibleSteps[0];
  const prevStep = activeStepIndex > 0 ? visibleSteps[activeStepIndex - 1] : null;
  const nextStep =
    activeStepIndex < visibleSteps.length - 1 ? visibleSteps[activeStepIndex + 1] : null;
  const isFinalOptimizerStep = activeStepId === 'optimizer';

  const navigateToStep = useCallback((stepId: WizardStepId) => {
    setActiveStepId(stepId);
    setVisitedSteps((prev) => {
      if (prev.has(stepId)) return prev;
      const next = new Set(prev);
      next.add(stepId);
      return next;
    });
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Bridge for inline jump links inside InputTabs (e.g., PrimaryProfileTab -> 'debts' / 'realestate' / 'expat')
  const handleNavigateInputTab = useCallback(
    (tab: InputTab) => {
      navigateToStep(tab);
    },
    [navigateToStep]
  );

  // Marital status segmented control (mirrors InputPanel header)
  const handleMaritalStatusChange = useCallback((status: MaritalStatus) => {
    setHasEditedDraft(true);
    setDraft((prev) => {
      if (status === 'married') {
        return normalizeDobFields({
          ...prev,
          maritalStatus: 'married',
          spouse: prev.spouse || { ...DEFAULT_SPOUSE_INPUTS }
        });
      }
      return {
        ...prev,
        maritalStatus: status,
        spouse: undefined
      };
    });
  }, []);

  // Province selector handler
  const handleProvinceChange = useCallback((province: CanadianProvince) => {
    setHasEditedDraft(true);
    setDraft((prev) => ({
      ...prev,
      province
    }));
  }, []);

  // Run the Automated RRSP Meltdown & OAS Clawback Optimizer ONLY on the final step
  const optimizationResult = useMemo(() => {
    if (activeStepId !== 'optimizer') return null;
    return optimizeRrspMeltdownAndOas(draft);
  }, [activeStepId, draft]);

  // Auto-select recommended candidate when entering the optimizer step or when draft changes
  useEffect(() => {
    if (!optimizationResult) return;
    setSelectedCandidateId((prev) => {
      if (prev && optimizationResult.candidates.some((c) => c.id === prev)) {
        return prev;
      }
      return optimizationResult.recommended.id;
    });
  }, [optimizationResult]);

  const selectedCandidate: MeltdownStrategyCandidate | null = useMemo(() => {
    if (!optimizationResult) return null;
    return (
      optimizationResult.candidates.find((c) => c.id === selectedCandidateId) ||
      optimizationResult.recommended
    );
  }, [optimizationResult, selectedCandidateId]);

  const deferredDraft = useDeferredValue(draft);

  // Live Household Snapshot Rail metrics — synced with simulation engine (zero double-counting & right-sized contributions)
  const snapshotMetrics = useMemo(() => {
    const sp = deferredDraft.maritalStatus === 'married' ? deferredDraft.spouse : undefined;
    const householdIncome = (deferredDraft.currentAnnualIncome || 0) + (sp?.annualIncome || 0);

    // Match simulator.ts exactly: when custom Non-Registered accounts exist, they replace generic nonRegBalance
    const hasCustomNonReg = Boolean(
      deferredDraft.nonRegCustomAccounts && deferredDraft.nonRegCustomAccounts.length > 0
    );
    const primaryNonRegBalance = hasCustomNonReg
      ? deferredDraft.nonRegCustomAccounts!.reduce((acc, a) => acc + Math.max(0, a.balance || 0), 0)
      : Math.max(0, deferredDraft.nonRegBalance || 0);

    const liquidPortfolio =
      Math.max(0, deferredDraft.rrspBalance || 0) +
      Math.max(0, deferredDraft.tfsaBalance || 0) +
      Math.max(0, deferredDraft.fhsaBalance || 0) +
      primaryNonRegBalance +
      (sp
        ? Math.max(0, sp.rrspBalance || 0) +
          Math.max(0, sp.tfsaBalance || 0) +
          Math.max(0, sp.fhsaBalance || 0) +
          Math.max(0, sp.nonRegBalance || 0)
        : 0);

    const currentYear = new Date().getFullYear();

    // Run full-year (Jan 1) simulation to compute exact annualized right-sized Year 1 contributions
    // after CRA statutory caps, employer match limits, cash-flow affordability, and Dynamic Waterfall rules
    const fullYearSim = runRetirementSimulation(deferredDraft, undefined, {
      referenceDate: new Date(currentYear, 0, 1)
    });
    const firstYearRow = fullYearSim.yearlyResults[0];
    const rightSizedAnnualContributions = firstYearRow
      ? Math.max(
          0,
          (firstYearRow.rrspContribution || 0) +
            (firstYearRow.tfsaContribution || 0) +
            (firstYearRow.fhsaContribution || 0) +
            (firstYearRow.nonRegContribution || 0)
        )
      : 0;
    const rightSizedEmployerMatch = firstYearRow?.employerMatchContribution || 0;
    const rightSizedOutOfPocket = firstYearRow?.outOfPocketContributions || 0;

    // Run standard simulation (matching dashboard's current-date proration) for Est. Nest Egg & Readiness parity
    const liveSim = runRetirementSimulation(deferredDraft);

    const re = deferredDraft.realEstate;
    let primaryEquity = 0;
    if (re?.ownsHome && re.purchaseType !== 'future') {
      const share = (re.ownershipSharePercent ?? 100) / 100;
      const marketVal = re.currentMarketValue || re.costOfHome || 0;
      const initialLoan = Math.max(0, (re.costOfHome || 0) - (re.downPayment || 0));
      const elapsedMonths = Math.max(0, (currentYear - (re.mortgageStartYear || currentYear)) * 12);
      const remainingMortgage = re.isPaidOff
        ? 0
        : calculateRemainingMortgageBalance(
            initialLoan,
            re.mortgageInterestRate ?? 4.79,
            re.mortgageTermYears ?? 25,
            elapsedMonths
          );
      primaryEquity = Math.max(0, (marketVal - remainingMortgage) * share);
    }

    const additionalProps = getActiveAdditionalProperties(deferredDraft);
    const additionalEquity = additionalProps.reduce((sum, prop) => {
      if (prop.timing !== 'current') return sum;
      const share = (prop.ownershipSharePercent ?? 100) / 100;
      const marketVal = prop.currentMarketValue || prop.costOfHome || 0;
      const initialLoan = Math.max(0, (prop.costOfHome || 0) - (prop.downPayment || 0));
      const elapsedMonths = Math.max(0, (currentYear - (prop.mortgageStartYear || currentYear)) * 12);
      const remainingMortgage = prop.isPaidOff
        ? 0
        : calculateRemainingMortgageBalance(
            initialLoan,
            prop.mortgageInterestRate ?? 4.79,
            prop.mortgageTermYears ?? 25,
            elapsedMonths
          );
      return sum + Math.max(0, (marketVal - remainingMortgage) * share);
    }, 0);

    const effectiveDebts = getEffectiveDebts(deferredDraft);
    const totalDebtBalance = effectiveDebts.reduce((sum, d) => sum + (d.initialBalance || 0), 0);

    return {
      householdIncome,
      liquidPortfolio,
      annualContributions: rightSizedAnnualContributions,
      employerMatchContribution: rightSizedEmployerMatch,
      outOfPocketContributions: rightSizedOutOfPocket,
      netRealEstateEquity: primaryEquity + additionalEquity,
      totalDebtBalance,
      activeDebtCount: effectiveDebts.length,
      lifeEventsCount: (deferredDraft.lifeEvents || []).length,
      projectedNestEgg: liveSim.summary.netWorthAtRetirement,
      projectedReadiness: Math.round(liveSim.summary.readinessScore)
    };
  }, [deferredDraft]);

  const handleCloseWithoutSaving = useCallback(() => {
    markOnboardingCompleted();
    setIsOnboardingWizardOpen(false);
  }, [setIsOnboardingWizardOpen]);

  const handleSaveCurrentDraftAndExit = useCallback(() => {
    const finalInputs = normalizeDobFields(draft);
    setInputs(finalInputs);
    markOnboardingCompleted();
    setIsOnboardingWizardOpen(false);
    setActiveView('dashboard');
    setActiveDashboardTab('dashboard');
    showToast(
      {
        status: 'success',
        title: 'Plan inputs updated',
        message: 'Your household profile and simulation ledger have been recalculated.',
        variant: 'subtle'
      },
      3200
    );
  }, [draft, setInputs, setIsOnboardingWizardOpen, setActiveView, setActiveDashboardTab, showToast]);

  const handleApplyOptimizedPlan = useCallback(() => {
    const mergedInputs: RetirementInputs = selectedCandidate
      ? {
          ...draft,
          drawdownStrategy: selectedCandidate.drawdownStrategy,
          meltdownTargetStrategy:
            selectedCandidate.meltdownTargetStrategy ?? draft.meltdownTargetStrategy,
          meltdownStartAge: selectedCandidate.meltdownStartAge ?? draft.meltdownStartAge
        }
      : draft;
    const finalInputs = normalizeDobFields(mergedInputs);
    setInputs(finalInputs);
    markOnboardingCompleted();
    setIsOnboardingWizardOpen(false);
    setActiveView('dashboard');
    setActiveDashboardTab('dashboard');
    showToast(
      {
        status: 'success',
        title: selectedCandidate
          ? `Applied: ${selectedCandidate.label}`
          : 'Plan setup complete',
        message:
          selectedCandidate && selectedCandidate.totalLeakageSavedVsBaseline > 0
            ? `Projected ${formatCur(selectedCandidate.totalLeakageSavedVsBaseline)} in lifetime CRA tax & OAS clawback savings.`
            : 'Your retirement plan and ledgers are ready.',
        variant: 'subtle'
      },
      4000
    );
  }, [
    selectedCandidate,
    draft,
    setInputs,
    setIsOnboardingWizardOpen,
    setActiveView,
    setActiveDashboardTab,
    showToast
  ]);

  const provInfo = PROVINCIAL_BRACKETS[draft.province] || PROVINCIAL_BRACKETS.ON;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-onboarding-wizard-title"
      className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 font-['Plus_Jakarta_Sans']"
    >
      {/* Top Bar: Brand, Context & Exit Actions */}
      <header className="shrink-0 bg-white dark:bg-[#11141A] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 py-3">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <AppIcon size="sm" alt="Strata" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-white">Strata</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {isFreshBlankCanvas
                    ? 'Fresh Canvas Setup'
                    : 'Guided Plan Setup & Tax Optimizer'}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  Step {activeStepIndex + 1} of {visibleSteps.length}
                </span>
              </div>
              <h2
                id="guided-onboarding-wizard-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
              >
                {activeStepMeta.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isFinalOptimizerStep && (
              <button
                type="button"
                onClick={handleSaveCurrentDraftAndExit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 transition cursor-pointer"
                title="Save your current changes immediately and return to the dashboard"
              >
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save &amp; Exit</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseWithoutSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer"
              title={hasEditedDraft ? 'Close wizard without applying unsaved changes' : 'Skip guided setup'}
              aria-label="Close Guided Setup Wizard"
            >
              <span className="hidden sm:inline">
                {hasEditedDraft ? 'Discard & Close' : 'Skip for now'}
              </span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Stepper Navigation Strip */}
      <nav
        aria-label="Guided setup steps"
        className="shrink-0 bg-white/90 dark:bg-[#11141A]/90 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 py-2.5 overflow-x-auto"
      >
        <div className="max-w-[1440px] mx-auto flex items-center gap-1.5 min-w-max">
          {visibleSteps.map((step, idx) => {
            const isActive = step.id === activeStepId;
            const isVisited = visitedSteps.has(step.id) && !isActive;
            const isOptimizer = step.id === 'optimizer';
            const stepNum = String(idx + 1).padStart(2, '0');

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => navigateToStep(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap border ${
                  isActive
                    ? isOptimizer
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                    : isVisited
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/50 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40'
                    : isOptimizer
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-mono font-bold ${
                    isActive
                      ? isOptimizer
                        ? 'bg-white/20 text-white'
                        : 'bg-white/20 dark:bg-slate-900/15 text-white dark:text-slate-900'
                      : isVisited
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isVisited ? <Check className="w-3 h-3" /> : stepNum}
                </span>
                <span>{step.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Scrollable Two-Column Workspace */}
      <div
        ref={contentScrollRef}
        className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6"
      >
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left / Main Input Surface (9 cols on xl) */}
          <div className="xl:col-span-9 flex flex-col gap-5 min-w-0">
            {/* Contextual Welcome / Fresh Canvas Note */}
            {isFreshBlankCanvas && activeStepId === 'personal' && (
              <div className="px-4 py-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3 text-xs text-emerald-900 dark:text-emerald-200">
                <RotateCcw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Clean Canvas Ready ($0).</span>{' '}
                  All previous plan figures have been wiped. Walk through each section below to enter your fresh household numbers, then run the automated RRSP Meltdown &amp; OAS Clawback Optimizer on the final step.
                </div>
              </div>
            )}

            {/* Global Household Planning Structure Bar (Parity with InputPanel + Province) */}
            {!isFinalOptimizerStep && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-500/20 shrink-0">
                    {qualifiers.isMarried ? <Users className="w-4 h-4" /> : <User className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Household Planning Structure
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {qualifiers.isMarried
                        ? 'Couple Retirement Plan (Dual Income, Accounts & Splitting)'
                        : 'Individual Retirement Plan (Solo)'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Marital Status Segmented Toggle */}
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200/80 dark:border-slate-700/70 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => handleMaritalStatusChange('single')}
                      className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                        !qualifiers.isMarried
                          ? 'bg-emerald-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Single / Divorced
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMaritalStatusChange('married')}
                      className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                        qualifiers.isMarried
                          ? 'bg-emerald-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span>Married / Common-Law</span>
                    </button>
                  </div>

                  {/* Province of Residence Selector */}
                  <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Province:</span>
                    <select
                      value={draft.province}
                      onChange={(e) => handleProvinceChange(e.target.value as CanadianProvince)}
                      aria-label="Province of residence"
                      className="bg-transparent font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                    >
                      {Object.entries(PROVINCIAL_BRACKETS).map(([code, p]) => (
                        <option
                          key={code}
                          value={code}
                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            {/* Active Step Surface — 100% Feature Parity with All 11 InputTabs + Final Optimizer */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
              {activeStepId === 'personal' && (
                <PrimaryProfileTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'expenses' && (
                <LivingExpensesTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'events' && (
                <LifeEventsTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'accounts' && (
                <PrimaryAccountsTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'debts' && qualifiers.hasDebts && (
                <DebtsTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'realestate' && qualifiers.showRealEstateSection && (
                <RealEstateTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'spouse' && qualifiers.isMarried && (
                <SpouseProfileTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'pensions' && (
                <PensionsTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'market' && (
                <ReturnsInflationTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'strategy' && (
                <DrawdownStrategyTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {activeStepId === 'expat' && qualifiers.planExpatExit && (
                <ExpatRelocationTab
                  externalInputs={draft}
                  externalOnChange={handleDraftChange}
                  onNavigateTab={handleNavigateInputTab}
                />
              )}

              {/* Final Step: Automated RRSP Meltdown & OAS Clawback Optimizer */}
              {activeStepId === 'optimizer' && optimizationResult && (
                <div className="flex flex-col gap-6">
                  {/* Editorial Header */}
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        <span>Automated RRSP Meltdown &amp; OAS Clawback Optimizer</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Tested {optimizationResult.evaluatedCount} Canadian withdrawal schedules across your exact {provInfo.name} tax brackets, CPP/OAS start ages, real estate, and debt profile.
                      </p>
                    </div>
                  </div>

                  {/* Executive Savings Summary Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Projected CRA Leakage Saved
                      </div>
                      <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                        {optimizationResult.recommended.totalLeakageSavedVsBaseline > 0
                          ? formatCur(optimizationResult.recommended.totalLeakageSavedVsBaseline)
                          : '$0'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Combined lifetime income tax + OAS recovery savings vs. standard drawdown
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        OAS Clawback Eliminated
                      </div>
                      <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                        {optimizationResult.recommended.oasClawbackSavedVsBaseline > 0
                          ? formatCur(optimizationResult.recommended.oasClawbackSavedVsBaseline)
                          : '$0'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Baseline clawback: {formatCur(optimizationResult.baseline.totalOasClawback)} ({optimizationResult.baseline.oasClawbackYears} yrs)
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Ending Estate Impact (Age {draft.lifeExpectancy})
                      </div>
                      <div
                        className={`text-2xl font-bold font-mono mt-1 ${
                          optimizationResult.recommended.endingNetWorthDeltaVsBaseline >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {optimizationResult.recommended.endingNetWorthDeltaVsBaseline >= 0 ? '+' : ''}
                        {formatCur(optimizationResult.recommended.endingNetWorthDeltaVsBaseline)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Projected final net worth: {formatCur(optimizationResult.recommended.netWorthAtLifeExpectancy)}
                      </div>
                    </div>
                  </div>

                  {/* Selectable Candidate Strategy List */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Select Your Retirement Drawdown Strategy
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {optimizationResult.hasMeaningfulOptimization
                          ? 'Recommended strategy improves lifetime after-tax outcome'
                          : 'Your baseline strategy is already near-optimal for this profile'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {optimizationResult.candidates.map((cand) => {
                        const isSelected = selectedCandidate?.id === cand.id;
                        const isRecommended = cand.id === optimizationResult.recommended.id;
                        const isBaseline = cand.id === optimizationResult.baseline.id;

                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => setSelectedCandidateId(cand.id)}
                            aria-pressed={isSelected}
                            className={`text-left p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
                              isSelected
                                ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 ring-1 ring-emerald-500/40'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  {isRecommended && (
                                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                      Recommended
                                    </span>
                                  )}
                                  {isRecommended && isBaseline && <span aria-hidden="true">·</span>}
                                  {isBaseline && <span>Standard Baseline</span>}
                                  {!isRecommended && !isBaseline && <span>{cand.shortTag}</span>}
                                </div>
                                <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                                  {cand.label}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                                  {cand.rationale}
                                </p>
                              </div>

                              <span
                                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                  isSelected
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 text-xs">
                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Lifetime Tax
                                </div>
                                <div className="font-mono font-bold text-slate-900 dark:text-white">
                                  {formatCur(cand.lifetimeTaxesPaid)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  OAS Clawback
                                </div>
                                <div
                                  className={`font-mono font-bold ${
                                    cand.totalOasClawback === 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {formatCur(cand.totalOasClawback)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  CRA Saved
                                </div>
                                <div
                                  className={`font-mono font-bold ${
                                    cand.totalLeakageSavedVsBaseline > 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-slate-600 dark:text-slate-400'
                                  }`}
                                >
                                  {cand.totalLeakageSavedVsBaseline > 0
                                    ? `+${formatCur(cand.totalLeakageSavedVsBaseline)}`
                                    : isBaseline
                                    ? 'Baseline'
                                    : formatCur(cand.totalLeakageSavedVsBaseline)}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Rail: Live Household Snapshot (3 cols on xl) */}
          <aside
            aria-label="Live household summary"
            className="xl:col-span-3 xl:sticky xl:top-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-5"
          >
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Live Household Snapshot
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                {draft.userName?.trim() || 'Primary Planner'}
                {qualifiers.isMarried && draft.spouse?.name
                  ? ` & ${draft.spouse.name}`
                  : qualifiers.isMarried
                  ? ' & Partner'
                  : ''}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Age {draft.currentAge} → Retiring {draft.retirementAge} · {draft.province}
              </div>
            </div>

            <dl className="flex flex-col gap-3.5 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Household Income</dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatExactDollar(snapshotMetrics.householdIncome)}/yr
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Retirement Spending</dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatExactDollar(draft.targetRetirementSpendingToday)}/yr
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Liquid Investments</dt>
                <dd className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {formatCur(snapshotMetrics.liquidPortfolio)}
                </dd>
              </div>

              <div
                className="flex items-baseline justify-between gap-2"
                title={
                  snapshotMetrics.employerMatchContribution > 0
                    ? `Right-sized to CRA limits & cash flow: ${formatExactDollar(snapshotMetrics.outOfPocketContributions)}/yr personal + ${formatExactDollar(snapshotMetrics.employerMatchContribution)}/yr employer match`
                    : 'Right-sized to CRA statutory limits & available after-tax cash flow'
                }
              >
                <dt className="text-slate-500 dark:text-slate-400">Annual Contributions</dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatExactDollar(snapshotMetrics.annualContributions)}/yr
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Net Home Equity</dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatCur(snapshotMetrics.netRealEstateEquity)}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Consumer Debts ({snapshotMetrics.activeDebtCount})
                </dt>
                <dd
                  className={`font-mono font-bold ${
                    snapshotMetrics.totalDebtBalance > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {formatCur(snapshotMetrics.totalDebtBalance)}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">CPP / OAS Timing</dt>
                <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  Age {draft.cppStartAge} / {draft.oasStartAge}
                </dd>
              </div>
            </dl>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Est. Nest Egg at {draft.retirementAge}</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {formatCur(snapshotMetrics.projectedNestEgg)}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Plan Readiness</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {snapshotMetrics.projectedReadiness}%
                </span>
              </div>
            </div>

            {!isFinalOptimizerStep && (
              <button
                type="button"
                onClick={() => navigateToStep('optimizer')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Jump to Tax Optimizer</span>
              </button>
            )}
          </aside>
        </div>
      </div>

      {/* Persistent Footer Navigation Bar */}
      <footer className="shrink-0 bg-white dark:bg-[#11141A] border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
          <div>
            {prevStep ? (
              <button
                type="button"
                onClick={() => navigateToStep(prevStep.id)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to {prevStep.shortTitle}</span>
              </button>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
                Complete parity with Profile &amp; Plan Inputs
              </span>
            )}
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>
              {activeStepIndex + 1} / {visibleSteps.length}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {nextStep ? (
              <button
                type="button"
                onClick={() => navigateToStep(nextStep.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <span>
                  {nextStep.id === 'optimizer'
                    ? 'Run RRSP Meltdown & OAS Optimizer'
                    : `Continue to ${nextStep.shortTitle}`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyOptimizedPlan}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Apply Strategy &amp; Open Dashboard</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
