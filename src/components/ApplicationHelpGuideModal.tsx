import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Code,
  Layers,
  Compass,
  Search,
  ChevronDown,
  ChevronUp,
  Landmark,
  Receipt,
  Calculator,
  Cpu,
  Database,
  FileSpreadsheet,
  TrendingUp,
  Sliders,
  Sparkles,
  HelpCircle,
  Zap,
  Keyboard,
  CalendarClock,
  Lock,
  Server,
  Palette
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { isMacPlatform } from '../utils/keyboardShortcuts';
import { AppIcon } from './AppIcon';

export interface ApplicationHelpGuideModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

type GuideTab = 'functional' | 'technical';

interface GuideSection {
  id: string;
  category: string;
  title: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  keywords?: string;
  content: React.ReactNode;
}

export const ApplicationHelpGuideModal: React.FC<ApplicationHelpGuideModalProps> = (props) => {
  const storeIsOpen = useSimulationStore((state) => state.isHelpGuideModalOpen);
  const storeSetIsOpen = useSimulationStore((state) => state.setIsHelpGuideModalOpen);

  const isOpen = props.isOpen ?? storeIsOpen;
  const onClose = props.onClose ?? (() => storeSetIsOpen(false));
  const isFocusMode = useSimulationStore((state) => state.isFocusMode);
  const toggleFocusMode = useSimulationStore((state) => state.toggleFocusMode);
  const isMac = useMemo(() => isMacPlatform(), []);

  const [activeTab, setActiveTab] = useState<GuideTab>('functional');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [isCheatSheetExpanded, setIsCheatSheetExpanded] = useState<boolean>(true);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Toggle individual section accordion
  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [id]: prev[id] === undefined ? false : !prev[id]
    }));
  };

  // Toggle all expand/collapse
  const toggleAll = (expand: boolean) => {
    const currentSections = activeTab === 'functional' ? functionalSections : technicalSections;
    const newExpanded: Record<string, boolean> = {};
    currentSections.forEach((s) => {
      newExpanded[s.id] = expand;
    });
    setExpandedSections(newExpanded);
  };

  // -------------------------------------------------------------
  // PART 1: FUNCTIONAL USER GUIDE SECTIONS
  // -------------------------------------------------------------
  const functionalSections: GuideSection[] = useMemo(() => [
    {
      id: 'f_intro',
      category: 'Overview',
      title: 'Welcome to Strata & Planning Philosophy',
      badge: 'Core Concept',
      icon: Compass,
      summary: 'Canadian-specific wealth modeling designed for holistic lifetime accumulation, life shocks, decumulation, and estate transition.',
      keywords: 'overview philosophy canada cra retirement wealth simulation lifecycle collapse expand theme',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            <strong>Strata</strong> is an audit-grade Canadian wealth and retirement simulation platform. Unlike generic calculators that apply simplistic flat withdrawal rates and single blended tax percentages, Strata computes an exact, year-by-year financial ledger indexed to CRA 2025/2026 statutory rules from your current age through life expectancy.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">1. Full Lifecycle Scope</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Models working wealth accumulation, discrete life events & cash flow shocks, debt pay-offs, primary & investment real estate, Monte Carlo readiness optimization, retirement decumulation, and terminal estate deemed disposition.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">2. Canadian Tax Engine</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Exact federal and provincial progressive tax brackets (all 13 provinces/territories), Basic Personal Amounts (BPA), age & pension income credits, spousal income splitting, and OAS clawback recovery taxes.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">3. Institutional Deliverables</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Historical stress test market crashes, cross-border expat departure taxes (CRA §128.1), password-protected multi-tab Excel workbooks, and custom-branded executive PDF decks.
              </p>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-[11.5px] text-emerald-900 dark:text-emerald-200">
            <strong>Workspace Control:</strong> Every section card across all views and dashboard tabs can be individually collapsed or expanded—or toggled together using the <strong>Collapse All / Expand All</strong> button in the top header. Switch seamlessly between Light and Dark themes anytime via the bottom-right toggle or <kbd className="px-1 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 font-mono text-[10px]">⌘J / Ctrl+J</kbd>.
          </div>
        </div>
      )
    },
    {
      id: 'f_workflow',
      category: 'Workflow',
      title: 'Navigating the 4 Primary Views & Unified Input Stepper',
      badge: 'Step-by-Step',
      icon: Layers,
      summary: 'Master the navigation hierarchy across Dashboard, guided Profile & Plan Inputs, Estate Planning, and Expat Emigration.',
      keywords: 'navigation views sidebar dashboard inputs stepper continue back autosave estate expat',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Use the collapsible left sidebar, top header controls, or Command Palette (<kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘K / Ctrl+K</kbd>) to move between the four core planning environments:
          </p>
          <ul className="space-y-2.5">
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
              <span className="p-1 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-400 font-bold shrink-0 text-[10px]">VIEW 1</span>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Dashboard & Analytics:</strong> Your executive mission control across <strong>6 dedicated sub-tabs</strong>: Main Dashboard, Simulation Ledger, Cash Flows, Retirement Readiness Check, Plan Stress Test, and What-If Analysis.
              </div>
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
              <span className="p-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 font-bold shrink-0 text-[10px]">VIEW 2</span>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Profile & Plan Inputs (Guided Multi-Step Flow):</strong> Configure up to 11 contextual input tabs—Primary Profile, Living Expenses, <strong>Life Events & Shocks</strong>, Primary Accounts, Debts & Loans, Real Estate / Future Home, Spouse Profile (when married), CPP & OAS Pensions, Returns & Inflation, Drawdown Strategy, and Expat Relocation. Every tab includes a unified bottom stepper bar (<strong>Back</strong>, clickable <strong>Step X of Y</strong> progress dots, and <strong>Continue to next section</strong> / <strong>View Plan Dashboard</strong>) plus continuous <strong>Auto-Save</strong> to browser local storage.
              </div>
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
              <span className="p-1 rounded-lg bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-400 font-bold shrink-0 text-[10px]">VIEW 3</span>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Canadian Estate Planning & Deemed Disposition:</strong> Models testamentary succession at death under CRA Section 70(5). Computes terminal T1 income taxes, provincial probate fees (Estate Administration Tax), CRA Section 70(6) spousal rollovers, funeral costs offset by the $2,500 CPP Death Benefit, and net inheritance to heirs.
              </div>
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
              <span className="p-1 rounded-lg bg-cyan-100 dark:bg-cyan-900/60 text-cyan-700 dark:text-cyan-400 font-bold shrink-0 text-[10px]">VIEW 4</span>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Expat & Cross-Border Emigration:</strong> Simulates severing Canadian tax residency. Models CRA Section 128.1 departure tax on non-registered capital property, non-resident Part XIII withholding taxes (15%–25%), bilateral tax treaties, and purchasing power parity across global retirement destinations.
              </div>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'f_dashboard_tabs',
      category: 'Dashboard',
      title: 'Navigating the 6 Dedicated Dashboard Tabs',
      badge: 'Analytics',
      icon: TrendingUp,
      summary: 'Explore Main Dashboard, Simulation Ledger, Cash Flows, Retirement Readiness Check, Plan Stress Test, and What-If Lab.',
      keywords: 'dashboard tabs net worth over time visualizer recharts assets liabilities readiness check monte carlo optimizer ledger cash flow stress test what-if',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">1. Main Dashboard (⌘1 / Ctrl+1):</strong>
              <p className="text-slate-500 dark:text-slate-400">
                Houses the <strong>Interactive Retirement Roadmap & Milestones</strong> timeline, financial KPI Scorecard, benchmarked <strong>Savings Rate Indicator</strong>, interactive Hero Retirement Age Simulator, Savings Pulse pacing, and <strong>4 Dedicated Analytics & Trajectory Portlets</strong>: the interactive Recharts <strong>Net Worth Over Time Visualizer</strong> (diverging balance sheet of Total Assets vs. Mortgages & Consumer Liabilities with Balance Sheet / Breakdown view toggles and horizon filters), Net Worth Trajectory, Post-Retirement Cash Flows, and Marginal Tax Brackets.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">2. Annual Simulation Ledger & Milestone Schedule (⌘2 / Ctrl+2):</strong>
              <p className="text-slate-500 dark:text-slate-400">
                The master year-by-year accounting schedule showing earned income, RRSP/TFSA/FHSA/Non-Reg balances, discrete life event impacts, CPP/OAS pensions, decumulation drawdowns, taxes, and milestone badges—complete with an interactive <strong>AI / Actuarial Formula Explainer</strong> for any cell or age. Directly below sits the <strong>RRSP/RRIF Break-Even Withdrawal Module</strong> comparing gradual drawdown against age-72 mandatory RRIF conversion.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">3. Current and Projected Cash Flows (⌘3 / Ctrl+3):</strong>
              <p className="text-slate-500 dark:text-slate-400">
                Interactive Cash Flow Visualizer and full ledger table tracking inflows (Salary, CPP/OAS, Portfolio Withdrawals, Life Event Windfalls), outflows (Living Target, Debt Service, Discrete Cash Shocks), CRA tax liabilities, registered savings, and net spendable surplus with one-click Excel export.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">4. Retirement Readiness Check (⌘4 / Ctrl+4):</strong>
              <p className="text-slate-600 dark:text-slate-400">
                Dedicated readiness hub placed right before Stress Testing. Opens with <strong>Retirement Progress & Readiness Today</strong> (circular funding progress gauge, current vs. required nest egg, and readiness diagnostics) followed by <strong>Suggested Retirement Age</strong>—a stochastic <strong>Monte Carlo Retirement Age Optimizer</strong> evaluating survival probability curves across candidate retirement ages.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">5. Plan Stress Test & Economic Resilience (⌘5 / Ctrl+5):</strong>
              <p className="text-slate-500 dark:text-slate-400">
                Evaluates portfolio durability against historical crashes (2008 GFC -38%, 2000 Dot-com -45%, 1970s stagflation, interest rate spikes), paired with the <strong>Stress Test Health Card</strong> and <strong>Cash Flow Contribution Stress Test</strong>. Configure shock timing (immediate, at retirement, or custom age).
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">6. What-If Sensitivity Lab (⌘6 / Ctrl+6):</strong>
              <p className="text-slate-500 dark:text-slate-400">
                Real-time multi-variable sensitivity testing across Investment Returns, Real Estate Appreciation, and CPI Inflation deltas—displaying Crossover Point & Coast FIRE shifts alongside on-demand <strong>AI Actuarial Narrative Insights</strong> (risk rating, safe vs. vulnerable assets, and remediation tactics).
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'f_life_events',
      category: 'Life Events',
      title: 'Modeling Discrete Life Events & Cash Flow Shocks',
      badge: 'New Feature',
      icon: CalendarClock,
      summary: 'Simulate inheritances, RESP university funding, renovations, vehicle purchases, sabbaticals, and temporary layoffs at exact ages.',
      keywords: 'life events shocks inheritance resp university tuition home renovation vehicle purchase sabbatical travel temporary layoff ei severance',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Beyond recurring monthly budgets and mortgages, real financial plans face lump-sum windfalls, major capital purchases, and temporary career pauses. Under <strong>Profile & Plan Inputs → Life Events & Shocks</strong>, you can schedule unlimited discrete events at specific ages and durations (single-year or multi-year, nominal or inflation-indexed):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">1. Lump-Sum Inflows</span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                e.g., <strong>Expected Inheritance</strong> (tax-free under CRA rules) or taxable bonuses/business exits. Tax-free proceeds automatically fill available TFSA room before flowing into Non-Registered savings.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50">
              <span className="font-bold text-amber-800 dark:text-amber-300 block mb-1">2. Discrete Cash Outflows</span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                e.g., <strong>RESP / University Funding</strong> (4-year tuition), <strong>$40k Home Renovation</strong>, or <strong>Vehicle Purchase</strong>. Shortfalls automatically draw down liquid reserves in tax-smart order: Non-Reg → TFSA → RRSP (last resort).
              </p>
            </div>
            <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50">
              <span className="font-bold text-rose-800 dark:text-rose-300 block mb-1">3. Temporary Income Shocks</span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                e.g., <strong>Sabbatical / Travel Year</strong> (100% pay pause + travel budget) or <strong>Temporary Layoff</strong> (-50% pay with taxable EI/severance offset), targetable to Primary, Spouse, or Both.
              </p>
            </div>
          </div>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
            Active events automatically propagate through your Net Worth trajectories, Cash Flow Visualizer markers, Annual Simulation Ledger notes, and exported PDF/Excel schedules. Toggle any event on or off individually to compare its immediate impact.
          </p>
        </div>
      )
    },
    {
      id: 'f_registered_accounts',
      category: 'Canadian Tax Rules',
      title: 'Canadian Registered Accounts & Decumulation Rules',
      badge: 'Tax Shelters',
      icon: Landmark,
      summary: 'Rules and tax implications for TFSA, RRSP, FHSA, Non-Reg, CPP, OAS, and RRIF conversion.',
      keywords: 'tfsa rrsp fhsa rrif cpp oas clawback service canada pension splitting drawdown tax',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-emerald-700 dark:text-emerald-400 block mb-1">TFSA (Tax-Free Savings Account)</span>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Contributed with after-tax dollars. 100% of capital gains, dividends, interest, and future withdrawals are completely exempt from Canadian income tax and do NOT trigger OAS clawback.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-indigo-700 dark:text-indigo-400 block mb-1">RRSP (Registered Retirement Savings Plan)</span>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Generates an upfront tax deduction against your top marginal tax bracket (supports employer RRSP matching). Compounding is tax-deferred; must convert to a RRIF by December 31 of age 71.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-amber-700 dark:text-amber-400 block mb-1">FHSA (First Home Savings Account)</span>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Combines RRSP tax deductions on contributions ($8,000/yr up to $40,000 lifetime) with TFSA tax-free withdrawals for a qualifying first home, or tax-deferred rollover into your RRSP if unused.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-purple-700 dark:text-purple-400 block mb-1">Age 71 RRIF Mandatory Conversion</span>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Under CRA §146, RRSPs must convert to RRIFs by age 71. Mandatory minimum withdrawals start at age 72 (5.40% at age 72, scaling upward annually). Couples benefit from CRA Pension Income Splitting at age 65+.
              </p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
            <span className="font-bold text-blue-800 dark:text-blue-300 block mb-1">Government Benefits: CPP & OAS Optimization</span>
            <p className="text-[11.5px] text-blue-700 dark:text-blue-300">
              <strong>CPP (Age 60–70):</strong> Supports both percentage-of-max and direct <strong>Service Canada Statement of Contributions</strong> estimates (with automatic early-retirement dilution adjustment). Claiming before 65 reduces benefits by 0.6%/mo (-36% at 60); delaying past 65 increases benefits by 0.7%/mo (+42% at 70).<br />
              <strong>OAS (Age 65–70):</strong> Universal CPI-indexed pension (including the +10% age-75 boost), subject to statutory clawback recovery tax (15% on net world income above ~$93,208 indexed).
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'f_tools_export',
      category: 'Exports & Security',
      title: 'Branded PDF Themes, Password Protection & Excel Progress Logs',
      badge: 'Upgraded',
      icon: Palette,
      summary: 'Customize PDF visual branding across 6 themes, encrypt exported PDF & Excel files with passwords, and track live Excel generation logs.',
      keywords: 'pdf export theme strata green wealthsimple gold minimalist slate high contrast royal navy maple crimson password protection encryption excel progress log preview modal scenarios snapshots ai persona',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <ul className="space-y-2.5">
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">Executive PDF Branding Themes & In-App Preview:</strong>
              Before generating a PDF report, select from <strong>6 professional visual themes</strong>—<em>Strata Green</em>, <em>Wealthsimple Gold</em>, <em>Minimalist Slate</em>, <em>High Contrast</em>, <em>Royal Navy</em>, and <em>Maple Crimson</em>—using visual preview swatches (your preference is saved automatically). Reports open inside Strata’s built-in <strong>PDF.js Canvas Previewer</strong> (eliminating browser/Chrome iframe blocking) with zoom, page jump, print, fullscreen, and a <strong>live Theme Switcher</strong> in the toolbar to restyle the deck on the fly.
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">Document Password Protection (PDF & Excel):</strong>
              Every PDF or Excel export prompts whether to lock the file with an open password (requiring password confirmation before download). Protected PDFs use native PDF encryption (and can be locked, re-keyed, or unlocked directly from the preview toolbar), while protected Excel workbooks use genuine <strong>AES-256 OOXML encryption</strong> requiring the password to open in Microsoft Excel, Apple Numbers, or LibreOffice.
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">Master Multi-Tab Excel Workbook & Live Progress Log:</strong>
              Exports a formula-driven <code>.xlsx</code> workbook (Annual Simulation Ledger, Cash Flow Projections, Estate Ledger, Stress Test Ledgers, and Expat Ledger). During generation, the <strong>Excel Export Overlay</strong> displays a 3-phase tracker and a real-time timestamped text log (e.g., <em>Calculating tax liabilities</em>, <em>Generating investment schedules</em>, <em>Formatting workbook</em>, <em>Applying AES-256 encryption</em>).
            </li>
            <li className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">Scenarios, AI Personas & Comparisons:</strong>
              Generate realistic Canadian profiles from natural language via <strong>AI & Standard Personas</strong> (<kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘⇧P</kbd>), save versioned snapshots in <strong>Plan History</strong> (<kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘H</kbd>), switch variants via the top <strong>Scenario Switcher</strong>, or compare retirement ages (<kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘⇧A</kbd>) and saved snapshots (<kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘⇧S</kbd>) side-by-side.
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'f_keyboard_shortcuts',
      category: 'Keyboard & Focus',
      title: 'Focus Mode, Command Palette & Mouse-Free Navigation',
      badge: 'Accessibility',
      icon: Keyboard,
      summary: 'Drive all 6 dashboard tabs, input sub-components, and modals using only keyboard shortcuts and arrow keys.',
      keywords: 'keyboard shortcuts focus mode arrow keys command palette accessibility hotkeys',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Turn on <strong>Focus Mode</strong> from the top header (or press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F</kbd>) to drive Strata completely without a mouse, or open the <strong>Command Palette</strong> (<kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘K / Ctrl+K</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">/</kbd>) to search any tab, input section, or action:
          </p>
          <ul className="space-y-2 text-[11.5px]">
            <li>
              <strong>Switch Horizontal Tabs (<kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">←</kbd> / <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">→</kbd>):</strong> Glide through all <strong>6 Dashboard tabs</strong> or all visible Profile & Plan Input tabs (including Life Events & Shocks).
            </li>
            <li>
              <strong>Enter & Navigate Input Sub-Components (<kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">↓</kbd> / <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">↑</kbd>):</strong> Press Down from any tab to enter its input fields, sliders, toggles, and buttons. Sliders and text inputs retain Left/Right for values and cursor movement.
            </li>
            <li>
              <strong>Return to Tabs or Exit (<kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">Esc</kbd>):</strong> Pressing Escape from inside a control pops focus back to the Tab Bar; pressing Escape at the Tab Bar exits Focus Mode.
            </li>
            <li>
              <strong>Jump Views & Modals Anywhere:</strong> Use <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">Alt+←/→</kbd> to switch tabs from deep inside a form, <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">Alt+↑/↓</kbd> to switch primary views, or <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">⌘⇧A / S / P / R</kbd> to launch Compare Ages, Compare Snapshots, AI Personas, and the CRA Wealth Guide.
            </li>
          </ul>
        </div>
      )
    }
  ], []);

  // -------------------------------------------------------------
  // PART 2: TECHNICAL ARCHITECTURE GUIDE SECTIONS
  // -------------------------------------------------------------
  const technicalSections: GuideSection[] = useMemo(() => [
    {
      id: 't_stack',
      category: 'System Stack',
      title: 'Technical Stack, Code-Splitting & Chunk Resilience',
      badge: 'Architecture',
      icon: Cpu,
      summary: 'React 19 SPA, Vite 8, TypeScript 5.8, Tailwind CSS v4, Recharts 3, Web Workers, and Express full-stack server.',
      keywords: 'stack react vite typescript tailwind zustand recharts express pdfjs exceljs jspdf officecrypto manualChunks dynamicImportWithRetry lazy suspense',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Strata runs as a hybrid client-authoritative React Single-Page Application backed by a lightweight Express server (<code>server.ts</code>) that handles AI endpoints and binary OOXML workbook encryption while keeping all core financial simulations instant and local.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 font-mono text-[11px]">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="font-bold text-slate-900 dark:text-slate-100 font-sans mb-1">Frontend & Visualization</div>
              <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                <li>• React 19.0.1 + TypeScript 5.8 (Strict)</li>
                <li>• Vite 8.3.0 + @tailwindcss/vite (v4)</li>
                <li>• Recharts 3.11 (Assets vs. Liabilities)</li>
                <li>• Custom SVG Charts + Motion v12</li>
                <li>• @tanstack/react-virtual + Lucide Icons</li>
              </ul>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="font-bold text-slate-900 dark:text-slate-100 font-sans mb-1">State, Exports & Backend</div>
              <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                <li>• Zustand 5.0.16 with useShallow slices</li>
                <li>• ExcelJS 4.4.0 + officecrypto-tool (AES-256)</li>
                <li>• jsPDF 4.2 + autoTable 5.0 + pdfjs-dist 6.5</li>
                <li>• Dedicated ES Module Web Workers</li>
                <li>• Express 4.21 + @google/genai (Gemini 3.8)</li>
              </ul>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-[11.5px] space-y-1">
            <strong className="text-slate-900 dark:text-slate-100 block">Bundle Splitting & Dynamic Import Resilience:</strong>
            <p className="text-slate-500 dark:text-slate-400">
              Secondary dashboard tabs, modals, the Recharts visualizer, and heavy export engines are lazily loaded via <code>React.lazy</code> / <code>Suspense</code> and isolated in dedicated Vite <code>manualChunks</code> (<code>vendor-excel</code>, <code>vendor-pdf</code>, <code>vendor-pdfjs</code>, <code>vendor-motion</code>). <code>vite.config.ts</code> pre-bundles export libraries via <code>optimizeDeps.include</code> to prevent mid-session <code>504 Outdated Optimize Dep</code> failures, while <code>src/utils/dynamicImportWithRetry.ts</code> adds automatic backoff retries on transient chunk fetch errors.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 't_engine_pipeline',
      category: 'Simulation Engine',
      title: 'Modular Simulation Engine & Web Worker Pipeline',
      badge: 'Core Engine',
      icon: Calculator,
      summary: 'Inside src/utils/simulator.ts, src/utils/engine/*, simulator.worker.ts, and monteCarlo.worker.ts.',
      keywords: 'engine pipeline simulator worker monte carlo life events decumulation drawdown fastSimulator contributions mortgage',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            The simulation orchestrator <code>runRetirementSimulation()</code> in <code>src/utils/simulator.ts</code> delegates to 8 specialized sub-modules under <code>src/utils/engine/</code>, iterating sequentially from <code>currentAge</code> through <code>lifeExpectancy</code>:
          </p>
          <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto space-y-1.5 border border-slate-800">
            <div className="text-emerald-400 font-bold">// Modular Annual Execution Loop (src/utils/simulator.ts)</div>
            <div>1. Housing & Mortgage: calculateMortgageAndHousingForYear() (primary + investment properties)</div>
            <div>2. Life Events & Shocks: evaluateLifeEventsForYear() (windfalls, outflows, income pause / EI)</div>
            <div>3. Debt Amortization: calculateDebtsForYear() (consumer loans, prepayments, payoff tracking)</div>
            <div>4. Working Contributions: calculateContributionsForYear() (RRSP + Employer Match, TFSA, FHSA, NonReg)</div>
            <div>5. Pre-Retirement Shocks: fundLiquidCashDeficit() (Non-Reg -&gt; TFSA -&gt; RRSP last resort) &amp; depositWindfallToAccounts()</div>
            <div>6. Compounding Growth: calculateInvestmentReturnsForYear() (per-account returns + stress shock overrides)</div>
            <div>7. Pensions &amp; Taxes: calculateGovernmentPensionsForYear() + calculateRetirementTaxesAndCashflow()</div>
            <div>8. Decumulation Waterfall: calculateDecumulationForYear() (enforces CRA Age 72+ RRIF minimums)</div>
            <div>9. Milestone Evaluation: evaluateSimulationMilestones() (Crossover Point &amp; Coast FIRE viability)</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">Off-Main-Thread Web Workers</strong>
              <p className="text-slate-500 dark:text-slate-400">
                <code>simulator.worker.ts</code> (via <code>simulationClient.ts</code>, 1.5s timeout fallback) handles debounced recalculations without main-thread jank. <code>monteCarlo.worker.ts</code> (via <code>monteCarloClient.ts</code>, 3s timeout fallback) executes multi-hundred-trial stochastic sweeps using <code>fastSimulator.ts</code> for the Retirement Age Optimizer.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <strong className="text-slate-900 dark:text-slate-100 block mb-1">4 Decumulation Drawdown Modes</strong>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-500 dark:text-slate-400">
                <li><code>tax_efficient</code>: Exhausts Non-Reg first, preserving TFSA/RRSP shelter.</li>
                <li><code>rrsp_meltdown</code>: Early RRSP drawdowns to smooth brackets pre-72.</li>
                <li><code>proportional</code>: Pro-rata withdrawals across funded accounts.</li>
                <li><code>tfsa_first</code>: Prioritizes tax-free TFSA to shield OAS clawback.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 't_tax_engine',
      category: 'Tax Engine',
      title: 'Canadian Tax Engine, Estate & Expat Statutory Formulas',
      badge: 'ITA Rules',
      icon: Receipt,
      summary: 'Progressive provincial brackets, OAS clawback, Service Canada CPP dilution, CRA §70(5) estate tax, and §128.1 departure tax.',
      keywords: 'tax canadianTax brackets bpa oas clawback cpp service canada rrif estate 70(5) probate expat 128.1 part xiii',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Implemented across <code>src/utils/canadianTax.ts</code>, <code>cppCalculator.ts</code>, <code>estatePlanning.ts</code>, and <code>expatSimulator.ts</code>, the tax layer encodes Canadian Income Tax Act (ITA) rules:
          </p>
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">1. Federal & Provincial Progressive Brackets</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Tax = ∑ (Bracket_Income_i × Rate_i) - (BPA × 15%) - PensionCredit - AgeAmountCredit
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Covers all 10 provinces and 3 territories, including Quebec’s 16.5% federal abatement, Ontario Health Premium, and spousal pension income splitting for married households age 65+.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">2. OAS Clawback Recovery Surtax & Age-75 Boost</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                OAS_Clawback = max(0, min(Gross_OAS, 0.15 × (Net_World_Income - Clawback_Threshold)))
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Indexed from the 2025/2026 ~$93,208 threshold with statutory +10% permanent OAS increase at age 75.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">3. CPP Actuarial Adjustments & Early-Retirement Dilution</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Factor = age &lt; 65 ? (1 - (65 - age) × 0.072) : (1 + (age - 65) × 0.084)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Supports both percentage-of-max and Service Canada Statement of Contributions inputs, adjusting the 39-year contributory divisor (after the 17% drop-out buffer) if you retire early or experience career shocks.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 't_state_management',
      category: 'State & Reactivity',
      title: 'Zustand Store, Global Section Collapsibility & Auto-Save',
      badge: 'State Machine',
      icon: Database,
      summary: 'Inside src/store/useSimulationStore.ts: atomic useShallow slices, page-aware Collapse All, snapshots, and zero-render auto-save.',
      keywords: 'zustand store useShallow collapsedSections getSectionKeysForPage autosave localStorage snapshots history pdfThemeId',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Application state is centralized in <code>src/store/useSimulationStore.ts</code> with strict render-isolation discipline:
          </p>
          <ul className="space-y-2 text-[11.5px]">
            <li>
              <strong>Atomic Shallow Selectors:</strong> Components subscribe to targeted primitives or <code>useShallow</code> slices (e.g. <code>NetWorthOverTimeVisualizer</code>, <code>InputPanel</code>) so editing one field never cascades re-renders across unrelated tabs or charts.
            </li>
            <li>
              <strong>Page-Scoped Universal Collapsibility:</strong> <code>getSectionKeysForPage(activeView, activeDashboardTab)</code> provides a single source of truth mapping every view and all 6 dashboard tabs to their exact collapsible section IDs. Individual <code>SectionCollapseButton</code> headers and the global Header <strong>Collapse All / Expand All</strong> button stay 100% synchronized.
            </li>
            <li>
              <strong>Zero-Render Auto-Save Persistence:</strong> <code>AutoSaveStatusBadge</code> inside <code>InputPanel.tsx</code> attaches an imperative <code>useSimulationStore.subscribe()</code> listener (1.2s debounce, 25s interval, plus <code>beforeunload</code> and <code>visibilitychange</code> flushes) to persist plan data to <code>localStorage</code> without re-rendering form inputs.
            </li>
            <li>
              <strong>Immutable Snapshots & Preferences:</strong> <code>saveSnapshot()</code> stores deep-cloned plan variants in <code>history</code> for instant switching or comparison; user preferences like <code>pdfThemeId</code> and dark/light <code>theme</code> persist in <code>localStorage</code>, while PDF preview passwords remain strictly ephemeral in memory and are wiped when closing the preview modal.
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 't_export_security',
      category: 'Exports & Security',
      title: 'PDF Theme Engine, PDF.js Previewer & AES-256 Excel Encryption',
      badge: 'Security & Export',
      icon: Lock,
      summary: 'How pdfThemes.ts, pdfExport.ts, PdfPreviewModal.tsx, excelExportRunner.ts, and /api/encrypt-excel work end-to-end.',
      keywords: 'pdf export themes palette jspdf encryption pdfjs canvas worker chrome iframe excel exceljs progress log officecrypto aes-256 password',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
              <strong className="text-slate-900 dark:text-slate-100 block">1. PDF Visual Themes & Native Encryption</strong>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <code>src/utils/pdfThemes.ts</code> defines 6 semantic <code>PdfThemePalette</code> definitions (<code>bannerBg</code>, <code>bannerAccent</code>, <code>bannerTitle</code>, <code>badgeBg</code>, <code>accentTint</code>, ink scales, and financial RGB tuples) supporting both dark-banner and light-banner themes (e.g. <em>Minimalist Slate</em>) with accessible contrast. At build start, <code>pdfExport.ts</code> swaps the active palette and applies native <code>jsPDF</code> open-password <code>encryption</code> if requested via the Promise-based <code>exportPasswordPrompt.ts</code> bridge.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
              <strong className="text-slate-900 dark:text-slate-100 block">2. Chrome-Safe PDF.js Canvas Previewer</strong>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Instead of embedding blocked <code>blob:</code> iframes, <code>PdfPreviewModal.tsx</code> renders every page onto HiDPI HTML5 <code>&lt;canvas&gt;</code> elements using <code>pdfjs-dist</code> and a same-origin Vite worker (<code>pdf.worker.min.mjs?url</code>). Encrypted PDFs unlock smoothly for preview via the in-memory <code>sessionPassword</code>, and live theme switches regenerate the preview while preserving password state.
              </p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] border border-slate-800 space-y-1 overflow-x-auto">
            <div className="text-indigo-400 font-bold">// ExcelJS Live Formulas + Server-Side OOXML AES-256 Encryption</div>
            <div>1. excelExportRunner.ts streams timestamped ExcelExportLogEntry[] into ExcelExportOverlay</div>
            <div>2. excelExport.ts builds multi-tab .xlsx with live SUM/IF formulas &amp; accounting masks</div>
            <div>3. If password set -&gt; POST /api/encrypt-excel (application/octet-stream + x-export-password-b64)</div>
            <div>4. server.ts runs officeCrypto.encrypt(buf, &#123; password &#125;) -&gt; verifies isEncrypted() -&gt; Cache-Control: no-store</div>
          </div>
        </div>
      )
    },
    {
      id: 't_api_ai',
      category: 'Backend & AI',
      title: 'Express Server Routes & Resilient AI Fallback Layer',
      badge: 'Node.js API',
      icon: Server,
      summary: 'Inside server.ts: Gemini 3.8 Flash endpoints, 30-minute quota circuit breaker, and deterministic actuarial fallbacks.',
      keywords: 'server express api gemini generate-persona explain-ledger-value what-if-narrative encrypt-excel fallback heuristic quota',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            <code>server.ts</code> runs Express on port 3000 (mounting <code>vite.middlewares</code> in development and serving <code>dist/</code> in production) and exposes four stateless API endpoints:
          </p>
          <ul className="space-y-1.5 text-[11px] font-mono">
            <li className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <strong className="text-indigo-700 dark:text-indigo-400">POST /api/generate-persona</strong> — Converts natural-language descriptions into validated, CRA-compliant <code>RetirementInputs</code> JSON (sanitized via <code>sanitizePersona</code>).
            </li>
            <li className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <strong className="text-indigo-700 dark:text-indigo-400">POST /api/explain-ledger-value</strong> — Explains any simulation row/metric with plain-English summary, statutory formula, plugged-in math breakdown, and follow-up questions (15s timeout).
            </li>
            <li className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <strong className="text-indigo-700 dark:text-indigo-400">POST /api/what-if-narrative</strong> — Synthesizes macro risk ratings, safe vs. vulnerable Canadian assets, milestone velocity shifts, and remediation tactics (15s timeout).
            </li>
            <li className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <strong className="text-emerald-700 dark:text-emerald-400">POST /api/encrypt-excel</strong> — Accepts raw <code>.xlsx</code> binary buffers (up to 50 MB) and returns ECMA-376 Agile AES-256 encrypted workbooks via <code>officecrypto-tool</code>.
            </li>
          </ul>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
            <strong>Graceful Quota Circuit Breaker:</strong> All AI routes run <code>gemini-3.8-flash</code> with server-side <code>GEMINI_API_KEY</code>. If no API key is configured, a request exceeds 15 seconds, or a <code>429 RESOURCE_EXHAUSTED</code> response occurs, a 30-minute cooldown automatically routes requests to Strata’s deterministic Canadian actuarial heuristic engine—ensuring zero broken UI states.
          </p>
        </div>
      )
    }
  ], []);

  // Filtered sections according to search query and category
  const filteredSections = useMemo(() => {
    const list = activeTab === 'functional' ? functionalSections : technicalSections;
    return list.filter((s) => {
      if (selectedCategory !== 'all' && s.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = s.title.toLowerCase().includes(q);
        const matchCategory = s.category.toLowerCase().includes(q);
        const matchSummary = s.summary.toLowerCase().includes(q);
        const matchKeywords = s.keywords ? s.keywords.toLowerCase().includes(q) : false;
        return matchTitle || matchCategory || matchSummary || matchKeywords;
      }
      return true;
    });
  }, [activeTab, functionalSections, technicalSections, selectedCategory, searchQuery]);

  // Categories for the active tab
  const categories = useMemo(() => {
    const list = activeTab === 'functional' ? functionalSections : technicalSections;
    const cats = Array.from(new Set(list.map((s) => s.category)));
    return ['all', ...cats];
  }, [activeTab, functionalSections, technicalSections]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden transition-colors"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-guide-title"
      >
        {/* Modal Top Header Bar */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/60 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <AppIcon size="lg" alt="Strata Manual" />
            <div>
              <div className="flex items-center gap-2">
                <h2 id="help-guide-title" className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Application Help & Architecture Guide
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50">
                  Strata Manual
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comprehensive reference manual covering functional workflows, Canadian retirement rules, and technical engine architecture.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close Help Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Functional vs Technical Guide */}
        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('functional');
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'functional'
                  ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Part 1: Functional User Guide</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('technical');
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'technical'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Code className="w-4 h-4" />
              <span>Part 2: Technical Architecture Guide</span>
            </button>
          </div>

          {/* Quick Expand / Collapse All Controls */}
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => toggleAll(true)}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Expand All
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={() => toggleAll(false)}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Collapse All
            </button>
          </div>
        </div>

        {/* Filter and Search Sub-bar */}
        <div className="px-5 sm:px-6 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-slate-50/40 dark:bg-slate-900/40">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none text-xs">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat === 'all' ? 'All Topics' : cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search help guide..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Accordion Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3">
          {/* Compact Keyboard Shortcuts Cheat Sheet Card */}
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-gradient-to-br from-emerald-50/60 via-white to-slate-50/70 dark:from-emerald-950/25 dark:via-slate-900/80 dark:to-slate-900 overflow-hidden shadow-2xs">
            <div className="px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap border-b border-emerald-100/80 dark:border-emerald-900/40">
              <button
                type="button"
                onClick={() => setIsCheatSheetExpanded((prev) => !prev)}
                className="flex items-center gap-2 text-left cursor-pointer group"
                aria-expanded={isCheatSheetExpanded}
              >
                <span className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                  <Keyboard className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Keyboard Shortcuts Cheat Sheet
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                  Focus Mode
                </span>
                {isCheatSheetExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  toggleFocusMode();
                  if (!isFocusMode) {
                    onClose();
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                  isFocusMode
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                    : 'bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/80'
                }`}
              >
                <span>{isFocusMode ? 'Focus Mode: ON' : 'Try Focus Mode'}</span>
              </button>
            </div>

            {isCheatSheetExpanded && (
              <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                {/* Focus Mode Arrow Navigation */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Focus Mode (Arrow Keys)
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Toggle Focus Mode</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200">F</kbd>
                        <span className="text-slate-400">/</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200">
                          {isMac ? '⌘⇧F' : 'Ctrl+Shift+F'}
                        </kbd>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Switch tabs / move left & right</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">← →</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Move across input controls</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">↑ ↓</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Switch tabs / views from anywhere</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">Alt + Arrows</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Back to tab bar / exit Focus Mode</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">Esc</kbd>
                    </div>
                  </div>
                </div>

                {/* Global Navigation Shortcuts */}
                <div className="space-y-1.5 md:border-l md:border-slate-200/70 md:dark:border-slate-800 md:pl-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                    Global Quick Shortcuts
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Command Palette</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {isMac ? '⌘K' : 'Ctrl+K'} / /
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Jump to Dashboard Tabs 1–6</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {isMac ? '⌘1–⌘6' : 'Ctrl+1–6'}
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Profile & Plan Inputs</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {isMac ? '⌘I' : 'Ctrl+I'}
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Estate / Expat / CRA Guide</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {isMac ? '⌘⇧E · X · R' : 'Ctrl+Shift+E · X · R'}
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-slate-600 dark:text-slate-300">Theme / History / Help Guide</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {isMac ? '⌘J · ⌘H · ?' : 'Ctrl+J · Ctrl+H · ?'}
                      </kbd>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {filteredSections.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No help topics match your search query.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-2 text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
              >
                Reset search filters
              </button>
            </div>
          ) : (
            filteredSections.map((section, idx) => {
              const isExpanded = expandedSections[section.id] ?? (idx === 0);
              const Icon = section.icon;

              return (
                <div
                  key={section.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden shadow-2xs transition-all"
                >
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className="w-full p-4 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5 sm:mt-0">
                        <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            {section.category}
                          </span>
                          {section.badge && (
                            <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/40">
                              {section.badge}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
                          {section.title}
                        </h4>
                        {!isExpanded && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {section.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 pt-1 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/30 dark:bg-slate-900/30 animate-in fade-in duration-150">
                      {section.content}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Bottom Action Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900/60 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Need personalized scenario modeling? Use <strong>What-If Analysis</strong> or snapshot a variant in <strong>Plan History</strong>.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
