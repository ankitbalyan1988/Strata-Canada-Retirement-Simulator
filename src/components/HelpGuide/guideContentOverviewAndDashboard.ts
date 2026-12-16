import {
  Compass,
  Cpu,
  Layers,
  Calculator,
  LayoutDashboard,
  Calendar,
  ArrowRightLeft,
  Wallet,
  Target,
  ShieldAlert,
  Sliders
} from 'lucide-react';
import type { GuideVerticalSection } from './types';

export const OVERVIEW_AND_DASHBOARD_SECTIONS: GuideVerticalSection[] = [
  // =========================================================================
  // VERTICAL 0: OVERVIEW & PHILOSOPHY (Help) / CORE TECHNOLOGY STACK (Tech)
  // =========================================================================
  {
    id: 'overview',
    helpLabel: 'Overview & Philosophy',
    techLabel: 'Core Technology Stack',
    subtitleHelp: 'Mission, CRA rules & math',
    subtitleTech: 'Stack, workers & store',
    icon: Compass,
    tabs: [
      {
        id: 'overview_philosophy',
        label: 'Philosophy & Stack',
        icon: Compass,
        keywords:
          'overview philosophy strata canada cra tax retirement planning react vite typescript tailwind zustand express architecture stack',
        help: {
          summary:
            'Strata Canada is an audit-grade Canadian wealth and retirement simulation engine that models every calendar year from your exact Date of Birth through life expectancy using real CRA 2025/2026 statutory rules.',
          philosophyOrPurpose:
            'Most generic retirement calculators reduce decades of Canadian financial life to a flat 4% rule and a single guessed tax rate. Strata is built on three core principles: (1) Penny-Exact Ledger Reconciliation—every dollar flowing through income, expenses, taxes, savings, and withdrawals ties to the penny across the Simulation Ledger, Cash Flow Ledger, and per-account Retirement Account Ledgers; (2) Native Canadian Tax Fidelity—all 13 provinces and territories, progressive tax brackets, Basic Personal Amounts, Age & Pension credits, OAS clawbacks, Age-71 RRIF conversion, §70(5) estate deemed disposition, and §128.1 expat departure tax; and (3) Interactive Cause-and-Effect—every slider or input change recalculates the entire multi-decade projection in real time.',
          features: [
            {
              title: 'Date-of-Birth Driven Calendar Accuracy',
              description:
                'Rather than entering a static age, you enter your Date of Birth. Strata automatically derives your current age, stamps every ledger and Excel export with the exact generation date, maps every simulation row to its real calendar year, and prorates Year 1 for the exact days remaining through December 31.'
            },
            {
              title: 'Full Lifecycle Coverage',
              description:
                'Models working-year accumulation, employer RRSP matching, discrete life events & cash-flow shocks, consumer debt paydowns, primary & investment real estate, stochastic Monte Carlo retirement age optimization, historical market stress tests, retirement decumulation, terminal estate taxation, and cross-border emigration.'
            },
            {
              title: 'Single Source of Truth Across All Views',
              description:
                'Whether you inspect the Dashboard charts, the Annual Simulation Ledger, the Cash Flow Ledger, Individual Account Ledgers, or an exported multi-tab Excel workbook, every view reads from the exact same annual simulation output.'
            },
            {
              title: 'Workspace Ergonomics & Focus Mode',
              description:
                'Collapse or expand individual cards or toggle entire pages at once via the top Collapse All / Expand All button, switch seamlessly between Light and Dark mode, or drive the entire app keyboard-only using Focus Mode and the Command Palette.'
            }
          ],
          verificationTips: [
            'Use the left sidebar of this Guide exactly like Strata’s main sidebar: pick a vertical workspace first, then step across its horizontal sub-tabs.',
            'Click "Switch to Tech Guide" in the top bar of any tab to jump directly to the underlying TypeScript functions, input parameters, and backend endpoints for that exact screen.'
          ]
        },
        tech: {
          summary:
            'Client-authoritative React 19 + TypeScript 5.8 SPA built on Vite 8 and Tailwind CSS v4, paired with ES Module Web Workers for non-blocking actuarial simulations and an Express 4.21 server for Gemini AI endpoints and AES-256 OOXML Excel encryption.',
          architectureOverview:
            'Strata keeps all deterministic financial modeling, Canadian tax math, and Monte Carlo trials strictly client-side (inside dedicated Web Workers with synchronous fallbacks) so slider adjustments feel instantaneous and sensitive personal finances never require a database round-trip. A lightweight Express backend (server.ts, mounting vite.middlewares in dev and serving dist/ in production) exposes stateless endpoints for Gemini-powered persona synthesis, ledger formula explanations, narrative briefings, Q&A, and binary Excel encryption.',
          components: [
            {
              name: 'App Shell & Routing',
              path: 'src/App.tsx',
              role: 'Hosts the collapsible Sidebar, Header, active view switcher (dashboard / inputs / estate / expat), lazy-loaded modals wrapped in ModuleLoadErrorBoundary, and the bottom-right floating dock (Theme + AI Plan Insights).'
            },
            {
              name: 'Build & Chunk Isolation',
              path: 'vite.config.ts',
              role: 'Configures Vite 8.3 + @tailwindcss/vite (v4), pre-bundles heavy export libraries via optimizeDeps.include, and splits vendor-excel, vendor-pdf, vendor-pdfjs, and vendor-motion into isolated chunks.'
            },
            {
              name: 'Chunk Resilience Layer',
              path: 'src/utils/dynamicImportWithRetry.ts',
              role: 'Provides dynamicImportWithRetry() and lazyWithRetry() with automatic backoff retries to prevent transient dynamic module fetch failures during tab switching.'
            },
            {
              name: 'Express API & Static Server',
              path: 'server.ts',
              role: 'Runs Express 4.21 on port 3000; serves Vite middleware in dev, dist/ in production, 5 Gemini AI routes, and 1 binary AES-256 Excel encryption route.'
            }
          ],
          functions: [
            {
              name: 'lazyWithRetry',
              location: 'src/utils/dynamicImportWithRetry.ts',
              inputs: 'importer: () => Promise<{ default: T }>, retries = 2',
              output: 'React.LazyExoticComponent<T> with exponential backoff retry on chunk network errors'
            },
            {
              name: 'createServer / Express App',
              location: 'server.ts',
              inputs: 'PORT (env, default 3000), GEMINI_API_KEY (env)',
              output: 'HTTP server handling /api/* routes + SPA fallback with Cache-Control protections'
            }
          ],
          invariants: [
            'Frontend stack: React 19.0.1, TypeScript 5.8 (strict), Vite 8.3.0, Tailwind CSS 4.3.3, Zustand 5.0.16, Recharts 3.11.0, Motion 12.23, @tanstack/react-virtual 3.14, Lucide React.',
            'Export & crypto stack: ExcelJS 4.4.0, officecrypto-tool 0.0.19 (ECMA-376 Agile AES-256), jsPDF 4.2.1, jspdf-autotable 5.0.9, pdfjs-dist 6.5.438.',
            'AI SDK: @google/genai 2.4.0 calling gemini-4-hydrogen (Executive Narrative & Q&A) and gemini-3.8-flash (Personas, Ledger Explainer, What-If Narrative) with server-side quota circuit breaker.'
          ]
        }
      },
      {
        id: 'overview_dataflow',
        label: 'How Inputs Drive Ledgers',
        icon: Layers,
        keywords:
          'dataflow pipeline causal chain inputs ledgers calculation order loop execution sequence worker simulator',
        help: {
          summary:
            'Every input change triggers a deterministic 9-step annual loop from your current age to life expectancy, propagating smoothly into every chart, KPI, and ledger simultaneously.',
          philosophyOrPurpose:
            'Understanding the exact order of operations inside each simulated year explains why changing one input (like raising monthly rent, adding a sabbatical, or shifting CPP from 65 to 70) ripples through your taxes, savings, account balances, and retirement readiness.',
          features: [
            {
              title: 'Step 1–3: Fixed Obligations & Life Shocks First',
              description:
                'Each year starts by computing housing cash flows (rent or mortgage amortization, property taxes, condo fees, rental income, home purchase/sale), active discrete life events (windfalls, outflows, layoffs/sabbaticals), and consumer debt payments.'
            },
            {
              title: 'Step 4–5: Working Income, Savings & Deficit Buffer Check',
              description:
                'During working years, Strata computes earned income, applies CRA tax brackets and RRSP/FHSA deductions, and checks whether after-tax cash covers living + housing + debt obligations. If cash flow is tight, planned savings are scaled down FIRST before ever withdrawing from existing accounts. Only if cash flow remains negative at $0 new contributions does the Early Account Depletion waterfall activate.'
            },
            {
              title: 'Step 6–8: Compounding, Pensions & Retirement Decumulation',
              description:
                'Balances compound using each account’s specific return rate (prorated in Year 1 for remaining days in the calendar year). In retirement years, CPP and OAS are calculated first (with OAS clawback checks), then portfolio withdrawals fill the remaining after-tax spending gap according to your chosen Drawdown Strategy while strictly enforcing CRA Age 72+ RRIF minimums.'
            },
            {
              title: 'Step 9: Per-Account Roll-Forward & Milestone Discovery',
              description:
                'Every account records Starting Balance + Contributions + Transfers In − Withdrawals + Interest Earned = Closing Balance, guaranteeing $0.00 variance across all ledgers, followed by Crossover Point, Coast FIRE, and $1M Net Worth milestone detection.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Increase Monthly Living Expenses or Add a Renovation Outflow',
              mechanism: 'Reduces net spendable cash surplus in affected working years; cuts new savings first, then taps liquid buffer accounts if still negative.',
              ledgerImpact: 'Cash Flow Ledger shows reduced Total Savings (or Early Buffer Draw); Account Ledgers reflect lower contributions/withdrawals; Retirement Net Worth declines due to lost compounding.'
            },
            {
              input: 'Change Retirement Age Slider (e.g., 65 → 60)',
              mechanism: 'Shortens contribution years by 5, extends retirement withdrawals by 5, and triggers CPP early-retirement contributory dilution.',
              ledgerImpact: 'All 7 Dashboard tabs, Monte Carlo survival probability, Coast FIRE status, and Estate terminal value update immediately.'
            },
            {
              input: 'Switch Province (e.g., ON → AB or QC)',
              mechanism: 'Swaps provincial progressive tax brackets, Basic Personal Amount, Quebec 16.5% federal abatement, Ontario Health Premium, and provincial probate/land transfer tax schedules.',
              ledgerImpact: 'Effective & marginal tax rates shift across every year in Simulation & Cash Flow Ledgers, altering net investable surplus and estate inheritance.'
            }
          ]
        },
        tech: {
          summary:
            'The simulation orchestrator runRetirementSimulation() delegates to 8 modular engine sub-routines under src/utils/engine/, executed off the main thread by simulator.worker.ts.',
          architectureOverview:
            'Whenever Zustand inputs, stressTest, or whatIfSettings change, useSimulationStore schedules a debounced asynchronous dispatch via simulationClient.ts to simulator.worker.ts (ES Module Worker). A monotonic requestId guards against stale out-of-order responses, and a 1.5-second watchdog automatically falls back to synchronous execution if a browser restricts workers.',
          components: [
            {
              name: 'Master Orchestrator',
              path: 'src/utils/simulator.ts',
              role: 'Coordinates all 8 engine modules per simulation year, builds YearSimulationResult[] and YearAccountLedgers, runs milestone evaluation, and computes SimulationSummary.'
            },
            {
              name: 'Fast Binary-Search Engine',
              path: 'src/utils/engine/fastSimulator.ts',
              role: 'Allocation-free mirror of simulator.ts used inside binary searches (Coast FIRE age, Savings Pulse gap, Earliest Sustainable Retirement Age) with $0.00 parity against the full engine.'
            },
            {
              name: 'Simulation Web Worker & Client',
              path: 'src/utils/simulator.worker.ts & src/utils/simulationClient.ts',
              role: 'Runs baseline, optimistic, and stressed simulations off the UI thread with request cancellation and synchronous fallback.'
            }
          ],
          functions: [
            {
              name: 'runRetirementSimulation',
              location: 'src/utils/simulator.ts',
              inputs: 'inputs: RetirementInputs, stressTest?: StressTestOptions, simulationOptions?: SimulationOptions',
              output: '{ yearlyResults: YearSimulationResult[], summary: SimulationSummary }'
            },
            {
              name: 'fastSimulateEndNetWorth',
              location: 'src/utils/engine/fastSimulator.ts',
              inputs: 'inputs: RetirementInputs, stopContributionsAge?: number, stressTest?: StressTestOptions, fastOptions?: FastSimulationOptions',
              output: 'FastSimulationResult { isFullyFunded, netWorthAtLifeExpectancy, netWorthAtRetirement, depletionAge }'
            },
            {
              name: 'calculateSimulationAsync',
              location: 'src/utils/simulationClient.ts',
              inputs: 'inputs: RetirementInputs, stressTest?: StressTestOptions',
              output: 'Promise<{ yearlyResults, summary }> via simulator.worker.ts with 1.5s fallback'
            },
            {
              name: 'evaluateSimulationMilestones',
              location: 'src/utils/engine/evaluateSimulationMilestones.ts',
              inputs: 'inputs, yearlyResults, stressTest?, options?: MilestoneSimulationOptions',
              output: 'Computes crossoverAge, coastFireAge, millionaireAge, mortgageFreeAge, debtFreeAge, peakWealthAge'
            }
          ],
          invariants: [
            'Exact Parity: fastSimulateEndNetWorth() shares identical Year 1 proration, tax proration, housing, debt, and decumulation subroutines with runRetirementSimulation(), guaranteeing $0.00 end-of-plan divergence.',
            'Zero Stale Races: simulationClient tracks incrementing request IDs so rapid slider drags always commit only the newest calculation.'
          ]
        }
      },
      {
        id: 'overview_models',
        label: 'Partial-Year & Core Models',
        icon: Calculator,
        keywords:
          'partial year proration compounding tax annualization models inflation cpi zustand store state autosave',
        help: {
          summary:
            'Key mathematical rules that govern every ledger: partial first-year calendar proration, annualized stub taxation, real vs. nominal CPI indexing, and continuous local auto-save.',
          philosophyOrPurpose:
            'If you generate a plan on December 15, 2026, only 16 calendar days remain in 2026—your RRSP cannot legally earn 12 months of compounding or receive a full year of payroll contributions in 16 days. Strata handles partial first years and multi-decade inflation rigorously so numbers always make real-world sense.',
          features: [
            {
              title: 'Exact Partial First-Year Proration',
              description:
                'On January 1, Year 1 uses 100% of the year (yearFraction = 1.0). On any later date (such as December 15, 16 of 365 days = 4.38%), Year 1 prorates salary, living expenses, rent/mortgage/debt payments, planned contributions, employer match, statutory annual room caps, CPP/OAS, and RRIF minimums, and compounds investments by the exact fractional exponent. On December 31 (0 days left), Year 1 acts as an exact year-end balance snapshot.'
            },
            {
              title: 'Annualized Tax Brackets for Stub Years',
              description:
                'If a $200,000 earner receives $8,767 over the final 16 days of December, applying a full annual Basic Personal Amount directly to $8,767 would falsely report $0 tax. Instead, Strata annualizes stub taxable income, computes exact federal + provincial CRA tax at the household’s real effective/marginal rate, and scales the tax dollar liability back by yearFraction.'
            },
            {
              title: 'Continuous Inflation & Wage Indexing',
              description:
                'Year 2 (the first full calendar year) compounds inflation and wage growth by only the elapsed Year 1 fraction rather than jumping an artificial full year 16 days later. Thereafter, living expenses, tax brackets, CPP/OAS maximums, and TFSA limits index smoothly each year by CPI.'
            }
          ],
          formulas: [
            {
              label: 'Partial First-Year Fraction',
              formula: 'yearFraction = daysRemaining(referenceDate → Dec 31) / daysInYear (365 or 366)',
              explanation: 'Equals 1.0 on Jan 1, 16/365 ≈ 4.3836% on Dec 15 (non-leap), and 0.0 on Dec 31.'
            },
            {
              label: 'Fractional Investment Compounding',
              formula: 'periodRate = (1 + annualRate)^yearFraction − 1',
              explanation: 'A 6.5% annual return over 16 days compounds at +0.2764% (~$622 on $225,000) instead of +6.5% ($14,625). Discrete Stress Test crash shocks remain un-prorated instantaneous drops.'
            },
            {
              label: 'Prorated Stub CRA Tax',
              formula: 'stubTax = calculateCanadianTax(stubIncome / yearFraction) × yearFraction',
              explanation: 'Preserves realistic effective and marginal tax rates during partial first years while keeping dollar tax proportional to days remaining.'
            }
          ]
        },
        tech: {
          summary:
            'Centralized Zustand 5 store (useSimulationStore.ts) with atomic useShallow subscriptions, zero-render localStorage auto-save, page-scoped section collapsibility, and calendar proration helpers.',
          architectureOverview:
            'All application state lives in src/store/useSimulationStore.ts. Components subscribe strictly to primitive fields or useShallow() slices to prevent cascading re-renders. InputPanel attaches an imperative store subscriber (1.2s debounce + 25s interval + beforeunload/visibilitychange flushes) to persist inputs to localStorage without triggering React renders.',
          components: [
            {
              name: 'Central State Store',
              path: 'src/store/useSimulationStore.ts',
              role: 'Holds inputs, yearlyResults, summary, optimisticSummary, stressSimulation, whatIfSettings, history snapshots, activeView, activeDashboardTab, activeInputTab, collapsedSections, theme, and modal flags.'
            },
            {
              name: 'Date of Birth & Proration Utility',
              path: 'src/utils/dateOfBirth.ts',
              role: 'Parses local ISO dates without UTC off-by-one shifts, derives exact age from DOB, formats ledger generation stamps, and computes FirstYearProrationInfo.'
            },
            {
              name: 'Prorated Canadian Tax Helpers',
              path: 'src/utils/canadianTax.ts',
              role: 'Provides calculateProratedCanadianTax() and calculateProratedOasClawback() used across working, retirement, life-event gross-up, and fast-simulator paths.'
            }
          ],
          storeBindings: [
            'getSectionKeysForPage(activeView, activeDashboardTab) — single source of truth synchronizing individual SectionCollapseButton controls with Header Collapse All / Expand All.',
            'saveSnapshot() / restoreSnapshot() — deep-clones immutable RetirementInputs into history[] for instant switching and side-by-side Snapshot Comparison.',
            'normalizeDobFields() — guarantees dateOfBirth and currentAge stay synchronized across presets, legacy saves, and AI personas.'
          ],
          functions: [
            {
              name: 'getFirstYearProration',
              location: 'src/utils/dateOfBirth.ts',
              inputs: 'referenceDate: Date = new Date()',
              output: 'FirstYearProrationInfo { calendarYear, daysInYear, daysRemaining, yearFraction, isPartialYear, asOfDateLabel }'
            },
            {
              name: 'calculateProratedCanadianTax',
              location: 'src/utils/canadianTax.ts',
              inputs: 'taxableIncome, province, inflationFactor, age, eligiblePensionIncome, yearFraction',
              output: 'CanadianTaxResult with prorated dollar taxes and realistic annualized effectiveRate & marginalRate'
            },
            {
              name: 'calculateProratedOasClawback',
              location: 'src/utils/canadianTax.ts',
              inputs: 'netIncome, grossOas, inflationFactor, yearFraction',
              output: 'number — annualized clawback recovery tax scaled back by yearFraction'
            }
          ]
        }
      }
    ]
  },

  // =========================================================================
  // VERTICAL 1: DASHBOARD & RESULTS (7 HORIZONTAL TABS — 1:1 MIRROR)
  // =========================================================================
  {
    id: 'dashboard',
    helpLabel: 'Dashboard & Results',
    techLabel: 'Dashboard & Results',
    subtitleHelp: '7 analytics & ledger tabs',
    subtitleTech: '7 view tabs & chart modules',
    icon: LayoutDashboard,
    appView: 'dashboard',
    tabs: [
      // 1.1 Main Dashboard
      {
        id: 'dash_main',
        label: 'Main Dashboard',
        icon: LayoutDashboard,
        keywords:
          'main dashboard timeline roadmap scorecard kpi savings rate hero retirement slider savings pulse net worth over time visualizer recharts assets liabilities charts marginal tax',
        appTarget: { view: 'dashboard', dashboardTab: 'dashboard' },
        help: {
          summary:
            'Your executive command center combining the Retirement Milestone Roadmap, KPI Scorecard, Savings Rate benchmark, live Retirement Age Slider, Savings Pulse goal pacing, and 4 interactive trajectory charts.',
          philosophyOrPurpose:
            'Designed so you can evaluate plan health in 10 seconds at the top—then drill into visual trajectories of Assets vs. Liabilities, Net Worth composition, Post-Retirement Income Streams, and Marginal Tax Brackets below.',
          features: [
            {
              title: 'Retirement Milestone Timeline & KPI Scorecard',
              description:
                'Plots major life milestones along a chronological bar (Home Purchase, Debt-Free, Mortgage-Free, $1M Net Worth, Coast FIRE, Crossover Point, Target Retirement, RRIF Conversion at 71/72) followed by headline KPIs: Nest Egg at Retirement, Monthly Spendable Retirement Income, Readiness Score, and Lifetime CRA Taxes.'
            },
            {
              title: 'Savings Rate Indicator & Hero Retirement Age Slider',
              description:
                'Benchmarks your total annual registered + non-registered savings (including employer RRSP match) against Canadian guidelines. Drag the Hero Retirement Age Slider to immediately test retiring earlier or later and watch your nest egg, funding score, and depletion age respond live.'
            },
            {
              title: 'Savings Pulse (Monthly Goal Pacing)',
              description:
                'Uses an automated binary search to compute the exact extra monthly savings needed to hit 100% funding—or how much monthly breathing room / surplus cushion you already have above full funding.'
            },
            {
              title: '4 Continuous Analytics & Trajectory Portlets',
              description:
                '(1) Net Worth Over Time Visualizer (interactive Recharts diverging balance sheet comparing Total Assets above zero against Mortgages & Consumer Liabilities below zero, with Balance Sheet vs. Account Breakdown toggles and horizon filters); (2) Net Worth Trajectory; (3) Post-Retirement Income Streams (CPP, OAS, RRSP/RRIF, TFSA, Non-Reg); and (4) Marginal vs. Effective Tax Bracket Curve.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Drag Hero Retirement Age Slider',
              mechanism: 'Updates inputs.retirementAge and re-runs the full lifecycle simulation + Savings Pulse binary search.',
              ledgerImpact: 'Shifts the retirement demarcation line across all 4 charts, adjusts CPP early-retirement dilution, and updates every post-retirement ledger row.'
            },
            {
              input: 'Toggle Optimistic vs. Stressed / What-If Overlay',
              mechanism: 'Compares baseline trajectory against modified macro or crash curves on the Net Worth chart.',
              ledgerImpact: 'Highlights exact dollar divergence at retirement and age of potential depletion.'
            }
          ],
          formulas: [
            {
              label: 'Household Savings Rate',
              formula: 'SavingsRate % = (Total Annual Portfolio Contributions + Employer Match) / Gross Household Income × 100',
              explanation: 'Excludes mortgage principal paydown by default so liquid investable savings velocity is cleanly isolated.'
            },
            {
              label: 'Crossover Point Milestone',
              formula: 'First full simulation year where Total Annual Investment Growth > Annual Living + Housing Expenses',
              explanation: 'Short partial first years (< 50% of a calendar year) are excluded so a stub period cannot emit a distorted crossover marker.'
            },
            {
              label: 'Coast FIRE Age',
              formula: 'Earliest age A such that setting all future contributions = $0 from age A onward still leaves Net Worth ≥ $0 at life expectancy',
              explanation: 'Evaluated using fastSimulateEndNetWorth() across candidate ages from currentAge to retirementAge.'
            }
          ]
        },
        tech: {
          summary:
            'Composed in MainDashboardTabContent.tsx using atomic Zustand selectors, a lazy-loaded Recharts 3 balance-sheet visualizer, and three high-FPS custom SVG trajectory charts.',
          architectureOverview:
            'MainDashboardTabContent subscribes to yearlyResults and summary via useShallow(). The heavy Recharts bundle inside NetWorthOverTimeVisualizer is lazily code-split via React.lazy/Suspense so initial dashboard hydration remains lightweight.',
          components: [
            { name: 'MainDashboardTabContent', path: 'src/components/Tabs/MainDashboardTabContent.tsx', role: 'Orchestrates all top KPI cards and the 4 dedicated chart portlets.' },
            { name: 'RetirementMilestoneTimeline & RetirementScorecard', path: 'src/components/RetirementMilestoneTimeline.tsx & RetirementScorecard.tsx', role: 'Render chronological milestone nodes and headline financial KPIs.' },
            { name: 'HeroRetirementSlider & SavingsPulse', path: 'src/components/HeroRetirementSlider.tsx & SavingsPulse.tsx', role: 'Interactive retirement age scrubber and binary-search monthly savings gap engine.' },
            { name: 'NetWorthOverTimeVisualizer', path: 'src/components/Charts/NetWorthOverTimeVisualizer.tsx', role: 'Lazy-loaded Recharts 3 diverging Assets vs. Liabilities balance sheet chart with horizon & view mode toggles.' },
            { name: 'NetWorthChart, IncomeStreamChart, MarginalTaxBracketChart', path: 'src/components/Charts/*.tsx', role: 'Custom responsive SVG visualizations for portfolio composition, stacked income sources, and progressive CRA tax curves.' }
          ],
          functions: [
            {
              name: 'calculateSavingsPulse',
              location: 'src/utils/simulator.ts',
              inputs: 'inputs: RetirementInputs, stressTest?: StressTestOptions',
              output: 'SavingsPulseMetrics { currentMonthlySavings, requiredMonthlySavings, monthlyGapOrSurplus, isOnTrack }'
            },
            {
              name: 'evaluateSimulationMilestones',
              location: 'src/utils/engine/evaluateSimulationMilestones.ts',
              inputs: 'inputs, yearlyResults, stressTest?, options?: MilestoneSimulationOptions',
              output: 'Populates crossoverAge, coastFireAge, millionaireAge, mortgageFreeAge, debtFreeAge, peakWealthAge'
            }
          ]
        }
      },

      // 1.2 Simulation Ledger
      {
        id: 'dash_ledger',
        label: 'Simulation Ledger',
        icon: Calendar,
        keywords:
          'simulation ledger milestone table annual schedule rrif break even formula explainer ask ai click cell calendar year partial year',
        appTarget: { view: 'dashboard', dashboardTab: 'ledger' },
        help: {
          summary:
            'The master year-by-year financial accounting ledger covering every calendar year from today to life expectancy, paired with click-to-inspect Actuarial Formula Explanations and the RRSP/RRIF Break-Even Withdrawal Module.',
          philosophyOrPurpose:
            'Charts show trends; ledgers prove the math. Every row shows your Age, actual Calendar Year (with a clear partial-year tag like "16d left" when generated mid-year), ending balances for RRSP, RRIF/CRA Min, TFSA, FHSA, Non-Reg, and Home Equity, Investment Returns, CPP/OAS, Withdrawals, CRA Tax Paid (toggle Effective %, Marginal %, or Both), Debt Payments, Spendable Cash, Living Target, and audit notes.',
          features: [
            {
              title: 'Interactive Milestone & Phase Filtering + Fullscreen Mode',
              description:
                'Filter the table by Milestones Only, Retirement Years, or All Years, search by age/year/note, toggle Tax Rate display (Effective % / Marginal % / Both), or expand to Fullscreen view. The header displays the exact ledger generation date.'
            },
            {
              title: 'Click-to-Inspect Actuarial Formula Explainer',
              description:
                'Click any balance, tax figure, withdrawal, or row in the ledger to open the AI / Actuarial Formula Explainer—displaying a plain-English summary, the exact CRA or compounding formula, step-by-step math using your real row numbers, and suggested follow-up questions.'
            },
            {
              title: 'RRSP / RRIF Break-Even Withdrawal Module',
              description:
                'Located directly below the ledger, this module compares deferring RRSP withdrawals until mandatory age-72 RRIF conversion versus proactive early RRSP Meltdown—calculating lifetime cumulative taxes paid, OAS clawback avoided, and net estate wealth difference.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Ledger Generation Date (Today’s Date)',
              mechanism: 'Year 1 calendar year matches current year and prorates growth, income, savings, and tax by days remaining through Dec 31.',
              ledgerImpact: 'Year 1 displays a compact "Xd left" (or "Year-end" on Dec 31) sub-label and an explicit Partial Year audit note in the Milestone Notes column.'
            },
            {
              input: 'Enable RRSP Meltdown in Drawdown Strategy',
              mechanism: 'Draws down RRSP during lower-tax gap years between retirement (or meltdown start age) and age 71 up to your chosen federal/provincial bracket ceiling, reinvesting unneeded after-tax proceeds into TFSA/Non-Reg.',
              ledgerImpact: 'Shows Meltdown withdrawal badges and Tax Arbitrage notes in the Simulation Ledger, lowering mandatory RRIF spikes after age 72.'
            }
          ],
          formulas: [
            {
              label: 'CRA Age 72+ RRIF Prescribed Minimum Rate',
              formula: 'Age < 71: 1 / (90 − Age) | Age 71: 5.28% | Age 72: 5.40% | ... | Age 95+: 20.00%',
              explanation: 'Applied to January 1 (starting) RRIF balance each year; prorated by yearFraction if Year 1 is a partial year.'
            },
            {
              label: 'Total Net Worth Formula',
              formula: 'Total Net Worth = RRSP + TFSA + FHSA + Non-Reg + Net Home & Rental Equity − Consumer Debts',
              explanation: 'Couples include both Primary and Spouse registered/non-registered balances.'
            }
          ]
        },
        tech: {
          summary:
            'Rendered by LedgerTabContent.tsx hosting MilestoneTable.tsx (with virtualization/fullscreen and /api/explain-ledger-value integration) and RrspBreakEvenModule.tsx.',
          architectureOverview:
            'MilestoneTable reads yearlyResults from useSimulationStore and attaches click handlers to numerical cells that invoke POST /api/explain-ledger-value with the exact YearSimulationResult row and planContext. RrspBreakEvenModule runs calculateRrspBreakEvenAnalysis() to simulate side-by-side baseline vs. meltdown trajectories.',
          components: [
            { name: 'LedgerTabContent', path: 'src/components/Tabs/LedgerTabContent.tsx', role: 'Stacks MilestoneTable and RrspBreakEvenModule.' },
            { name: 'MilestoneTable', path: 'src/components/MilestoneTable.tsx', role: 'Full interactive Annual Simulation Ledger with milestone jump cards, search, tax rate toggle, partial-year badges, Excel export, and cell explainer drawer.' },
            { name: 'RrspBreakEvenModule', path: 'src/components/RrspBreakEvenModule.tsx', role: 'Compares age-72 mandatory RRIF deferral against optimal pre-72 RRSP meltdown strategies.' }
          ],
          functions: [
            {
              name: 'calculateRrspBreakEvenAnalysis',
              location: 'src/utils/rrspBreakEvenCalculator.ts',
              inputs: 'inputs: RetirementInputs, baselineResults?: YearSimulationResult[]',
              output: 'RrspBreakEvenResult { baselineLifetimeTax, meltdownLifetimeTax, taxSavings, oasClawbackSaved, breakEvenAge, trajectoryComparison }'
            },
            {
              name: 'getRrifMinimumRate',
              location: 'src/utils/canadianTax.ts',
              inputs: 'age: number',
              output: 'number — statutory CRA prescribed RRIF minimum withdrawal percentage'
            },
            {
              name: 'exportMilestoneTableToExcel',
              location: 'src/utils/excelExport.ts',
              inputs: 'options: ExcelExportOptions { yearlyResults, inputs, summary, generatedDate }',
              output: 'Promise<void> — generates formula-driven Simulation Ledger .xlsx'
            }
          ],
          endpoints: [
            {
              method: 'POST',
              path: '/api/explain-ledger-value',
              payload: '{ question, selectedAge, selectedMetric, rowData, planContext }',
              behavior: 'Calls gemini-3.8-flash (15s timeout) for structured JSON { summary, formula, mathBreakdown, contextualGuidance, suggestedFollowUps }, falling back cleanly to generateRuleBasedLedgerExplanation().'
            }
          ]
        }
      },

      // 1.3 Cash Flows
      {
        id: 'dash_cashflows',
        label: 'Cash Flows',
        icon: ArrowRightLeft,
        keywords:
          'cash flows visualizer ledger inflows outflows savings contributions early account depletion buffer order negative cashflow surplus fullscreen',
        appTarget: { view: 'dashboard', dashboardTab: 'cashflows' },
        help: {
          summary:
            'Tracks every dollar entering and leaving your household each year—inflows, living/housing/debt outflows, CRA taxes, annual savings deployed into accounts, early buffer draws, and net spendable surplus.',
          philosophyOrPurpose:
            'A retirement plan fails in the cash-flow statement long before net worth hits zero. The Cash Flows tab separates earned inflows from portfolio draws and explicitly shows an Annual Savings/Contributions outflow column so you can immediately see which years deploy new savings into investments and which years pause contributions due to cash-flow pressure.',
          features: [
            {
              title: 'Interactive Cash Flow Visualizer',
              description:
                'Top-of-tab SVG visualizer with KPI cards, stream visibility toggles (Salary, Pensions, Withdrawals, Expenses, Taxes, Savings), a retirement demarcation line, and hover breakdowns for every calendar year.'
            },
            {
              title: 'Annual Cash Flow & Tax Liability Ledger (Fullscreen Capable)',
              description:
                'Audit-grade accounting table grouping columns into Timeline (Age, Calendar Year, Phase), Cash Inflows (Salary/Earned, CPP & OAS, Portfolio Draw), Cash Outflows (Living Exp., Rent/Mort., Debts, Total Outflow), CRA Taxes & Rates (Tax Paid, Effective %, Marginal %), Savings (Total Savings deployed to accounts), Net Position (Post-Tax Surplus), and Strategic Notes.'
            },
            {
              title: 'Early Account Depletion & Cash-Flow Buffer Logic',
              description:
                'Whenever working-year cash flow turns negative (for example, from high mortgage costs, a renovation, or a layoff), Strata cuts new savings FIRST—never absurdly withdrawing from your RRSP just to re-deposit into savings. Only after new contributions drop to $0 and cash flow is still negative does Strata draw from your liquid accounts in your customizable Buffer Order (default: Non-Registered → TFSA → RRSP last resort), flagging those years with an Early Buffer badge and top diagnostic banner.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Edit Cash Flow Buffer Order (e.g., Non-Reg → TFSA → RRSP)',
              mechanism: 'Changes which account absorbs pre-retirement deficits or discrete cash shocks first; if RRSP is tapped early, Strata automatically grosses up the withdrawal to cover the triggered CRA withholding/marginal income tax.',
              ledgerImpact: 'Updates Portfolio Draw (Early Buffer), CRA Tax Paid, and exact withdrawal rows in both Cash Flow Ledger and Retirement Account Ledgers.'
            },
            {
              input: 'Cash Flow Becomes Negative During Working Years',
              mechanism: 'Planned RRSP/TFSA/FHSA/Non-Reg contributions are scaled down proportionally to available post-tax cash before any existing account balance is touched.',
              ledgerImpact: 'The Total Savings column drops toward $0 to visually prove contributions paused before any Early Buffer withdrawal appears.'
            }
          ],
          formulas: [
            {
              label: 'Working-Year Cash Flow Budget Constraint',
              formula: 'AvailableCash = GrossSalary + Windfalls − CRA_Tax − LivingExp − HousingExp − DebtPayments − DiscreteOutflows',
              explanation: 'If AvailableCash < PlannedContributions, actual contributions are capped at max(0, AvailableCash). Only if AvailableCash < 0 does fundLiquidCashDeficit() withdraw from existing accounts.'
            },
            {
              label: 'RRSP Early Withdrawal Tax Gross-Up',
              formula: 'NetCashReceived = GrossRrspDraw − IncrementalTax(BaseIncome + GrossRrspDraw) + Tax(BaseIncome)',
              explanation: 'Solved iteratively so the net after-tax proceeds cover the exact cash deficit.'
            }
          ]
        },
        tech: {
          summary:
            'Built across CashFlowTabContent.tsx, CashFlowVisualizer.tsx, and CashFlowLedgerTable.tsx, backed by reconcilePreRetirementOutflowsAndSurplus() and fundLiquidCashDeficit().',
          architectureOverview:
            'CashFlowLedgerTable supports full-viewport modal expansion (h-[calc(100vh-2rem)] flex-1 min-h-0 flex layout with sticky headers and sticky cumulative totals footer) and dedicated filter tabs (All Years, Working Phase, Retirement, Key Milestones, Buffer / Shortfall).',
          components: [
            { name: 'CashFlowTabContent', path: 'src/components/Tabs/CashFlowTabContent.tsx', role: 'Renders CashFlowVisualizer above CashFlowLedgerTable.' },
            { name: 'CashFlowVisualizer', path: 'src/components/CashFlowVisualizer.tsx', role: 'Responsive SVG multi-stream cash flow chart with stream filters and hover inspection.' },
            { name: 'CashFlowLedgerTable', path: 'src/components/CashFlowLedgerTable.tsx', role: 'Full accounting ledger with Savings/Contributions column, Early Depletion diagnostic banner, inline Buffer Order editor, Fullscreen scaling, and Excel export.' }
          ],
          functions: [
            {
              name: 'reconcilePreRetirementOutflowsAndSurplus',
              location: 'src/utils/engine/calculateContributions.ts',
              inputs: 'inputs, state, housingResult, debtPayments, livingExpense, lifeEventOutflow, taxResult, yearFraction',
              output: 'Scales down planned contributions when cash-constrained and returns exact residual cash deficit or reinvestable surplus'
            },
            {
              name: 'fundLiquidCashDeficit',
              location: 'src/utils/engine/calculateLifeEvents.ts',
              inputs: 'deficitAmount, balances, bufferOrder, province, baseTaxableIncome, inflationFactor, age, yearFraction',
              output: 'LiquidDeficitDrawResult { nonRegDrawn, tfsaDrawn, rrspGrossDrawn, rrspTaxTriggered, unfundedShortfall }'
            },
            {
              name: 'populateCashFlowLedgerSheet / exportCashFlowLedgerToExcel',
              location: 'src/utils/excelExport.ts',
              inputs: 'options: CashFlowExcelExportOptions',
              output: 'Builds formula-driven Cash Flow Ledger worksheet with native SUM/IF formulas'
            }
          ]
        }
      },

      // 1.4 Retirement Accounts
      {
        id: 'dash_accounts',
        label: 'Retirement Accounts',
        icon: Wallet,
        keywords:
          'retirement accounts ledger individual account starting balance contributions transfers withdrawals interest earned closing balance tie out reconciliation penny audit',
        appTarget: { view: 'dashboard', dashboardTab: 'accounts' },
        help: {
          summary:
            'Per-account annual roll-forward ledgers for every single registered and non-registered account you track (Primary & Spouse RRSP/RRIF, TFSA, FHSA, Non-Registered, and Custom GIC/Investment accounts), verifiable to the exact penny.',
          philosophyOrPurpose:
            'Positioned right between Cash Flows and Retirement Readiness Check, this tab eliminates "black box" balance jumps. For every tracked account, you can audit every calendar year’s exact movement: Starting Balance + Contributions + Transfers In − Withdrawals + Interest Earned = Closing Balance.',
          features: [
            {
              title: 'Individual Account Selector & Summary Strip',
              description:
                'Switch between every active Primary, Spouse, and Custom Non-Registered account (including GICs with maturity tracking) to inspect its lifetime total contributions, total withdrawals, total interest earned, peak balance, and ending balance.'
            },
            {
              title: 'Exact Annual Roll-Forward Schedule',
              description:
                'Each row displays Age, Calendar Year (with partial-year sub-label on Year 1), Phase, Starting Balance, Contributions (annotated with Employer Match when applicable), Transfers In (e.g., FHSA 15-year tax-free rollover into RRSP or Meltdown reinvestment into TFSA/Non-Reg), Withdrawals (annotated with Buffer, Home Purchase, Meltdown, or Retirement Draw tags), Interest Earned, and Closing Balance.'
            },
            {
              title: '$0.00 Penny-Exact Cross-Ledger Tie-Out Audit',
              description:
                'Every account ledger verifies two strict accounting invariants on every single row: (1) Horizontal identity (Start + Contrib + TransfersIn − Withdrawals + Interest = Closing) and (2) Vertical continuity (Prior Year Closing = Next Year Starting), matching the Annual Simulation Ledger and Cash Flow Ledger to $0.00.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Add Employer RRSP Match or Custom GIC Account',
              mechanism: 'Creates/updates tracked account descriptors and records employer match + GIC maturity rollover directly in the account roll-forward.',
              ledgerImpact: 'Immediately adds the account to the selector strip and includes it as a dedicated tab in Master Excel Export.'
            },
            {
              input: 'FHSA Reaches 15-Year Participation Limit (No Home Purchased)',
              mechanism: 'Transfers 100% of FHSA closing balance tax-free into Primary RRSP.',
              ledgerImpact: 'Shows the exact outflow in FHSA Withdrawals/Transfers and matching inflow in RRSP Transfers In with $0.00 net discrepancy.'
            }
          ],
          formulas: [
            {
              label: 'Account Roll-Forward Identity (Verified Every Year)',
              formula: 'ClosingBalance(t) = StartingBalance(t) + Contributions(t) + TransfersIn(t) − Withdrawals(t) + InterestEarned(t)',
              explanation: 'Continuity invariant: StartingBalance(t) === ClosingBalance(t − 1) to within $0.00.'
            }
          ],
          verificationTips: [
            'To verify Year 1 on a mid-year generation date (e.g., Dec 15), check Starting Balance (matches your exact input), Contributions (prorated to remaining days), and Interest Earned (compounded at (1+r)^(daysLeft/365) − 1).',
            'Export all individual account tabs directly from this view or as part of the Master Export All (Excel) workbook.'
          ]
        },
        tech: {
          summary:
            'Implemented in RetirementAccountsTabContent.tsx and RetirementAccountsLedger.tsx, consuming the structured accountLedgers payload emitted on every YearSimulationResult.',
          architectureOverview:
            'During each iteration of runRetirementSimulation() in simulator.ts, exact pre-growth starting balances, contributions, employer matches, inter-account transfers, categorized withdrawals, and computed interest are captured into YearAccountLedgers (rrsp, tfsa, fhsa, nonReg, spouse*, and customNonReg[]). accountsExcelExport.ts mirrors the exact same descriptors when generating native ExcelJS tabs with live Excel roll-forward formulas.',
          components: [
            { name: 'RetirementAccountsTabContent', path: 'src/components/Tabs/RetirementAccountsTabContent.tsx', role: 'Tab wrapper mounting RetirementAccountsLedger.' },
            { name: 'RetirementAccountsLedger', path: 'src/components/RetirementAccountsLedger.tsx', role: 'Account switcher cards, per-account KPI strip, roll-forward audit table, reconciliation variance badge, fullscreen view, and Excel export trigger.' }
          ],
          functions: [
            {
              name: 'buildTrackedAccountExportDescriptors',
              location: 'src/utils/accountsExcelExport.ts',
              inputs: 'yearlyResults: YearSimulationResult[], inputs: RetirementInputs',
              output: 'TrackedAccountDescriptor[] enumerating every active primary, spouse, and custom non-registered account'
            },
            {
              name: 'appendAccountLedgerSheetsToWorkbook',
              location: 'src/utils/accountsExcelExport.ts',
              inputs: 'workbook: ExcelJS.Workbook, yearlyResults, inputs, generatedDate',
              output: 'Appends one formula-verified Excel tab per tracked account directly into the Master Workbook'
            },
            {
              name: 'exportRetirementAccountsToExcel',
              location: 'src/utils/accountsExcelExport.ts',
              inputs: 'options: { yearlyResults, inputs, generatedDate }',
              output: 'Promise<void> — exports standalone multi-sheet Retirement Accounts .xlsx'
            }
          ],
          invariants: [
            'Max roll-forward variance across all tracked accounts and all modeled years is strictly < $0.01 (verified $0.000000 in automated reconciliation checks).',
            'Partial-year Year 1 preserves StartingBalance === exact user input balance and sets Growth = 0 on Dec 31 (yearFraction = 0).'
          ]
        }
      },

      // 1.5 Retirement Readiness Check
      {
        id: 'dash_readiness',
        label: 'Retirement Readiness Check',
        icon: Target,
        keywords:
          'retirement readiness check progress gauge monte carlo stochastic simulation optimizer suggested retirement age mulberry32 box muller volatility survival probability percentile fan chart',
        appTarget: { view: 'dashboard', dashboardTab: 'readiness' },
        help: {
          summary:
            'Answers two critical questions: "How ready am I today?" (Retirement Progress & Funding Gauge) and "What retirement age gives me an 80%–95% probability of never running out of money?" (Stochastic Monte Carlo Retirement Age Optimizer).',
          philosophyOrPurpose:
            'Deterministic projections assume smooth, constant returns every year—real markets are volatile, and a bad decade right after retirement (Sequence-of-Returns Risk) can derail a plan that looks fine on average. The Readiness Check combines a deterministic funding gauge with a full multi-hundred-trial stochastic Monte Carlo engine.',
          features: [
            {
              title: 'Retirement Progress & Readiness Today',
              description:
                'Displays a circular funding progress gauge comparing your current trajectory against the required nest egg at retirement, highlighting strengths, shortfalls, and immediate readiness diagnostics.'
            },
            {
              title: 'Suggested Retirement Age (Monte Carlo Optimizer)',
              description:
                'Tests every candidate retirement age across 500+ randomized market paths and recommends the earliest age that achieves your target Confidence Level (e.g., 85%, 90%, or 95% survival through life expectancy).'
            },
            {
              title: 'Interactive Volatility, Confidence & Sandbox Sliders',
              description:
                'Adjust portfolio Volatility (Conservative 9%, Balanced 12%, Growth 15%), Confidence Target (80%–95%), Trial Count, or override Savings Rate and Target Retirement Income in the sandbox to see survival probability curves and the P10 / P25 / P50 / P75 / P90 wealth fan chart shift live.'
            }
          ],
          models: [
            {
              name: 'Stochastic Monte Carlo Simulation Model',
              summary:
                'Simulates hundreds of independent randomized market-return lifepaths for every candidate retirement age to quantify sequence-of-returns risk under Canadian tax, CPP/OAS, housing, and debt rules.',
              steps: [
                '1. Weighted Portfolio Return: Computes your household’s dollar-weighted expected pre-retirement and post-retirement nominal returns across RRSP, TFSA, FHSA, and Non-Registered accounts (accounting for non-reg yield drag).',
                '2. Reproducible Random Draws (Mulberry32 + Box-Muller): Uses a seeded Mulberry32 PRNG and Box-Muller Gaussian transform to draw annual standard normal shocks Z ~ N(0, 1) for each year of each trial—making results statistically sound yet reproducible.',
                '3. Lognormal / Volatility Return Sampling: Perturbs each year’s return by your chosen portfolio volatility (σ = 9%–15%), creating realistic bull runs, flat decades, and early-retirement crashes.',
                '4. Full Canadian Tax & Cash-Flow Loop per Trial: Each trial evaluates mortgages, consumer debts, progressive CRA taxes, CPP/OAS timing adjustments, OAS clawback, and withdrawals through life expectancy.',
                '5. Survival Probability & Percentile Fan: Success Rate = (Trials Ending with Net Worth ≥ $0) / Total Trials. Terminal and yearly wealth paths are sorted to extract P10 (stressed 10th percentile), P50 (median), and P90 (upside) real-dollar curves.'
              ]
            }
          ],
          formulas: [
            {
              label: 'Box-Muller Standard Normal Draw',
              formula: 'Z = √(−2 · ln(U₁)) · cos(2π · U₂),   where U₁, U₂ ~ Uniform(0, 1) from Mulberry32(seed)',
              explanation: 'Generates exact Gaussian return shocks per simulated year without external dependencies.'
            },
            {
              label: 'Monte Carlo Survival Probability',
              formula: 'SuccessRate(Age) = (Count of trials remaining solvent through LifeExpectancy / numTrials) × 100%',
              explanation: 'Suggested Retirement Age is the earliest candidate age where SuccessRate(Age) ≥ ConfidenceTarget.'
            }
          ]
        },
        tech: {
          summary:
            'Hosted in ReadinessCheckTabContent.tsx, pairing RetirementProgress.tsx with a lazily loaded RetirementAgeOptimizer.tsx powered by a dedicated Monte Carlo Web Worker.',
          architectureOverview:
            'Because evaluating 500 trials × 20+ candidate retirement ages × 50+ years involves hundreds of thousands of annual steps, monteCarloClient.ts dispatches jobs to monteCarlo.worker.ts (with a 3s timeout fallback) so UI sliders remain completely silky at 60fps.',
          components: [
            { name: 'ReadinessCheckTabContent', path: 'src/components/Tabs/ReadinessCheckTabContent.tsx', role: 'Renders RetirementProgress and lazy-loaded RetirementAgeOptimizer.' },
            { name: 'RetirementProgress', path: 'src/components/RetirementProgress.tsx', role: 'Deterministic readiness gauge and funding diagnostics.' },
            { name: 'RetirementAgeOptimizer', path: 'src/components/RetirementAgeOptimizer.tsx', role: 'Monte Carlo control sandbox, age-vs-probability curve, P10–P90 real-wealth fan chart, and one-click "Apply Suggested Age" action.' }
          ],
          functions: [
            {
              name: 'runMonteCarloRetirementOptimizer',
              location: 'src/utils/monteCarloOptimizer.ts',
              inputs: 'inputs: RetirementInputs, options: MonteCarloOptimizerOptions { confidenceTarget, volatilityPercent, numTrials, seed, customSavingsRatePercent?, customTargetIncomeToday? }',
              output: 'MonteCarloOptimizerResult { suggestedAge, bestAvailableAge, ageCurve: AgeMonteCarloPoint[], suggestedTrajectory: MonteCarloTrajectoryPoint[], extraMonthlySavingsEstimate, executionMs }'
            },
            {
              name: 'runMonteCarloOptimizerAsync',
              location: 'src/utils/monteCarloClient.ts',
              inputs: 'inputs: RetirementInputs, options: MonteCarloOptimizerOptions',
              output: 'Promise<MonteCarloOptimizerResult> executed via monteCarlo.worker.ts with 3s fallback'
            },
            {
              name: 'computeHouseholdSavingsSummary',
              location: 'src/utils/monteCarloOptimizer.ts',
              inputs: 'inputs: RetirementInputs',
              output: 'Derives baseline household income, annual savings, and savings rate % for sandbox overrides'
            }
          ]
        }
      },

      // 1.6 Plan Stress Test
      {
        id: 'dash_stress',
        label: 'Plan Stress Test',
        icon: ShieldAlert,
        keywords:
          'plan stress test crash 2008 gfc dot com stagflation interest rate shock cash flow contribution stress test health card scenario ledger',
        appTarget: { view: 'dashboard', dashboardTab: 'stresstest' },
        help: {
          summary:
            'Tests your plan against severe historical market crashes, stagflation, and interest-rate shocks—plus a dedicated working-year Cash Flow Contribution Stress Test to verify whether your paycheck can actually sustain your planned savings.',
          philosophyOrPurpose:
            'Unlike smooth Monte Carlo volatility, Stress Testing applies named, concrete historical crisis shocks at exact timing points (Immediate / Year 1, At Retirement, or Custom Age) so you can inspect the exact dollar drawdown and recovery path year-by-year.',
          features: [
            {
              title: 'Historical Market Crash Presets & Timing Controls',
              description:
                'Simulate severe drawdowns (such as 2008 Global Financial Crisis -38%, 2000 Dot-Com -45%, 1970s Stagflation, or custom shock percentages) triggered Immediately, Right at Retirement (worst-case sequence risk), or at any Custom Age.'
            },
            {
              title: 'Stress Test Health Card & Stressed Trajectory Overlay',
              description:
                'Summarizes survival resilience, drawdown magnitude, recovery years, and overlays the Stressed Net Worth Curve directly against your Baseline Curve.'
            },
            {
              title: 'Cash Flow Contribution Stress Test',
              description:
                'Evaluates your current take-home (in-hand) income after CRA taxes against monthly living expenses, mortgage/rent, debt payments, and planned annual RRSP/TFSA/FHSA/Non-Reg contributions—immediately flagging if your planned savings exceed your real paycheck capacity.'
            },
            {
              title: 'Stress Scenario Ledger (Included in Master Excel Export)',
              description:
                'Inspect year-by-year stressed balances, taxes, and depletion impacts in the Stress Scenario Ledger—also exported as dedicated tabs in Export All (Excel).'
            }
          ],
          formulas: [
            {
              label: 'Instantaneous Shock Rule (Un-Prorated)',
              formula: 'ShockYearReturn = −(dropPercent / 100)   [Even when Year 1 is a partial calendar year]',
              explanation: 'Normal compounding is prorated by yearFraction in Year 1, but a discrete market crash shock (e.g., -30% immediate crash) is deliberately applied as a full instantaneous drawdown so crisis stress tests are never diluted.'
            },
            {
              label: 'In-Hand Contribution Affordability Check',
              formula: 'ContributionCapacity = GrossIncome − CRA_Tax − LivingExp − HousingExp − DebtService',
              explanation: 'Compares Planned Contributions against actual net paycheck capacity to quantify surplus or funding deficit.'
            }
          ]
        },
        tech: {
          summary:
            'Orchestrated by StressTestTabContent.tsx, StressTestHealthCard.tsx, StressScenarioLedger.tsx, and CashFlowContributionStressTest.tsx, backed by stressTestHealthCalculator.ts and cashFlowStressTest.ts.',
          architectureOverview:
            'When isStressTestActive is toggled or timing/severity changes, useSimulationStore runs a parallel stressSimulation using runRetirementSimulation(inputs, stressTestOptions) and computes comparative health diagnostics via calculateStressTestHealth().',
          components: [
            { name: 'StressTestTabContent', path: 'src/components/Tabs/StressTestTabContent.tsx', role: 'Hosts StressTestHealthCard and baseline-vs-stressed NetWorthChart overlay.' },
            { name: 'StressTestHealthCard & StressScenarioLedger', path: 'src/components/StressTestHealthCard.tsx & StressScenarioLedger.tsx', role: 'Scenario preset switcher, timing selector, resilience scorecards, and detailed stressed ledger.' },
            { name: 'CashFlowContributionStressTest', path: 'src/components/CashFlowContributionStressTest.tsx', role: 'Tests current in-hand income against total outflows and planned annual contributions.' }
          ],
          functions: [
            {
              name: 'runStressScenarioSimulation',
              location: 'src/utils/stressTestHealthCalculator.ts',
              inputs: 'inputs: RetirementInputs, scenario: StressScenarioDefinition',
              output: 'Full stressed simulation output + peak-to-trough drawdown and recovery metrics'
            },
            {
              name: 'calculateStressTestHealth',
              location: 'src/utils/stressTestHealthCalculator.ts',
              inputs: 'inputs: RetirementInputs, baselineResults: YearSimulationResult[]',
              output: 'StressTestHealthReport aggregating survival across historical crash regimes'
            },
            {
              name: 'calculateInHandIncome / runCashFlowStressTest',
              location: 'src/utils/cashFlowStressTest.ts',
              inputs: 'inputs: RetirementInputs',
              output: 'CashFlowStressTestResult { netInHandIncome, totalObligations, plannedSavings, netBuffer, stressStatus }'
            },
            {
              name: 'populateStressTestLedgerSheet',
              location: 'src/utils/excelExport.ts',
              inputs: 'workbook, scenarioResults, inputs, generatedDate',
              output: 'Appends Stress Test Ledger tabs into the Master Excel Workbook'
            }
          ]
        }
      },

      // 1.7 What-If Analysis
      {
        id: 'dash_whatif',
        label: 'What-If Analysis',
        icon: Sliders,
        keywords:
          'what if sensitivity analysis delta return appreciation inflation crossover coast fire matrix narrative ai',
        appTarget: { view: 'dashboard', dashboardTab: 'whatif' },
        help: {
          summary:
            'Multi-variable macroeconomic sensitivity laboratory letting you shift Investment Returns (±2%), Real Estate Appreciation (±2%), and CPI Inflation (±2%) simultaneously to measure exact shifts in Crossover Age, Coast FIRE, Monthly Cash Flow, and Retirement Nest Egg.',
          philosophyOrPurpose:
            'A small permanent shift in long-term inflation or equity returns compounds dramatically over 30 years. Rather than overwriting your core plan assumptions, What-If Analysis lets you test macro regimes ("High Inflation Stagflation", "Lower Market Returns", "Housing Boom") side-by-side against your baseline and ask for an AI Actuarial Narrative explaining which Canadian assets stay safe and which become vulnerable.',
          features: [
            {
              title: 'Live Comparative Impact Strip',
              description:
                'Displays real-time deltas against your baseline across 4 core metrics: Crossover Age (± years), Coast FIRE Age (± years), Monthly Retirement Cash Flow (nominal & real purchasing power), and Nest Egg at Retirement.'
            },
            {
              title: 'Macro Presets, Sliders & Sensitivity Matrix',
              description:
                'Test individual or combined shifts in nominal market returns, home appreciation, and CPI inflation, plus inspect a multi-cell Sensitivity Matrix comparing outcomes across return/inflation pairs.'
            },
            {
              title: 'On-Demand AI Actuarial Narrative & Custom Scenario Q&A',
              description:
                'Generates a structured risk rating (Low / Moderate / High / Critical), Safe vs. Vulnerable Canadian asset breakdown (e.g., CPI-indexed CPP/OAS & TFSA vs. nominal fixed-income drag), and concrete Canadian remediation tactics.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Increase Inflation Delta by +1.5%',
              mechanism: 'Raises annual CPI indexing for living expenses, tax brackets, and CPP/OAS while holding nominal investment returns fixed—compressing real returns.',
              ledgerImpact: 'Delays Crossover & Coast FIRE ages and reduces real purchasing power in the Net Worth overlay.'
            }
          ]
        },
        tech: {
          summary:
            'Implemented in WhatIfTabContent.tsx and WhatIfSensitivityPanel.tsx using calculateWhatIfSimulation(), generateSensitivityMatrix(), and POST /api/what-if-narrative.',
          architectureOverview:
            'calculateWhatIfSimulation() clones RetirementInputs with additive returnDelta, appreciationDelta, and inflationDelta applied across all accounts (including custom non-reg accounts) and real estate properties, then executes runRetirementSimulation() and compares baseline vs. scenario summary metrics.',
          components: [
            { name: 'WhatIfTabContent', path: 'src/components/Tabs/WhatIfTabContent.tsx', role: 'Top comparative KPI strip, sensitivity controls host, and baseline-vs-What-If NetWorthChart overlay.' },
            { name: 'WhatIfSensitivityPanel', path: 'src/components/Charts/WhatIfSensitivityPanel.tsx', role: 'Macro delta sliders, preset buttons, 2D sensitivity matrix, and AI Actuarial Narrative panel.' }
          ],
          functions: [
            {
              name: 'calculateWhatIfSimulation',
              location: 'src/utils/whatIfCalculator.ts',
              inputs: 'inputs: RetirementInputs, settings: WhatIfSettings, baseSummary: SimulationSummary, baseYearlyResults: YearSimulationResult[]',
              output: 'WhatIfSimulationResult { crossoverImpact, coastFireImpact, retirementCashflow, retirementNetWorth, effectiveRates, whatIfYearlyResults }'
            },
            {
              name: 'generateSensitivityMatrix',
              location: 'src/utils/whatIfCalculator.ts',
              inputs: 'inputs: RetirementInputs, returnDeltas: number[], inflationDeltas: number[]',
              output: '2D grid of terminal net worth & solvency outcomes across macro combinations'
            },
            {
              name: 'fetchWhatIfNarrative',
              location: 'src/utils/whatIfNarrativeClient.ts',
              inputs: '{ scenarioName, settings, metrics, planContext, customQuestion? }',
              output: 'Promise<WhatIfNarrativeResponse> via POST /api/what-if-narrative'
            }
          ],
          endpoints: [
            {
              method: 'POST',
              path: '/api/what-if-narrative',
              payload: '{ scenarioName, settings, metrics, planContext, customQuestion? }',
              behavior: 'Calls gemini-3.8-flash (15s timeout) returning structured riskRating, assetSafetyAnalysis, milestoneImpactSummary, remediationTactics, and customAnswer; falls back to generateRuleBasedWhatIfNarrative().'
            }
          ]
        }
      }
    ]
  }
];
