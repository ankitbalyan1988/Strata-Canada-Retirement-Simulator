import React, { Suspense } from 'react';
import { Sidebar } from './components/Navigation/Sidebar';
import { Header } from './components/Header';
import { DashboardTabBar } from './components/Navigation/DashboardTabBar';
import { InputTabBar } from './components/Navigation/InputTabBar';
import { MainDashboardTabContent } from './components/Tabs/MainDashboardTabContent';
import { LedgerTabContent } from './components/Tabs/LedgerTabContent';
import { CashFlowTabContent } from './components/Tabs/CashFlowTabContent';
import { ReadinessCheckTabContent } from './components/Tabs/ReadinessCheckTabContent';
import { StressTestTabContent } from './components/Tabs/StressTestTabContent';
import { WhatIfTabContent } from './components/Tabs/WhatIfTabContent';
import { ToastBanner } from './components/ToastBanner';
import { ExcelExportOverlay } from './components/ExcelExportOverlay';
import { FocusModeHUD } from './components/FocusModeHUD';
import { ProfileNarrativeInsights } from './components/ProfileNarrativeInsights';
import { ModuleLoadingFallback } from './components/ModuleLoadingFallback';
import { AppIcon } from './components/AppIcon';
import { lazyWithRetry } from './utils/dynamicImportWithRetry';
import { useSimulationStore } from './store/useSimulationStore';
import { 
  Users,
  Sun, 
  Moon, 
  ChevronsDown, 
  ChevronsUp, 
  RotateCcw, 
  Sparkles, 
  MapPin, 
  Calendar, 
  ChevronRight, 
  TrendingUp, 
  ShieldCheck 
} from 'lucide-react';

// Dynamic route-level code-split modules, secondary views, and modals with automatic retry on transient chunk load failures
const InputPanel = lazyWithRetry(() =>
  import('./components/InputPanel').then((m) => ({ default: m.InputPanel }))
);
const EstatePlanningModule = lazyWithRetry(() =>
  import('./components/EstatePlanningModule').then((m) => ({ default: m.EstatePlanningModule }))
);
const ExpatRetirementModule = lazyWithRetry(() =>
  import('./components/ExpatRetirementModule').then((m) => ({ default: m.ExpatRetirementModule }))
);
const ScenarioComparisonModal = lazyWithRetry(() =>
  import('./components/ScenarioComparisonModal').then((m) => ({ default: m.ScenarioComparisonModal }))
);
const AIPersonaModal = lazyWithRetry(() =>
  import('./components/AIPersonaModal').then((m) => ({ default: m.AIPersonaModal }))
);
const GuidedOnboardingWizard = lazyWithRetry(() =>
  import('./components/GuidedOnboardingWizard').then((m) => ({ default: m.GuidedOnboardingWizard }))
);
const CleanCanvasConfirmModal = lazyWithRetry(() =>
  import('./components/CleanCanvasConfirmModal').then((m) => ({ default: m.CleanCanvasConfirmModal }))
);
const SnapshotComparisonModal = lazyWithRetry(() =>
  import('./components/SnapshotComparisonModal').then((m) => ({ default: m.SnapshotComparisonModal }))
);
const CanadianWealthGuideModal = lazyWithRetry(() =>
  import('./components/CanadianWealthGuideModal').then((m) => ({ default: m.CanadianWealthGuideModal }))
);
const ApplicationHelpGuideModal = lazyWithRetry(() =>
  import('./components/ApplicationHelpGuideModal').then((m) => ({ default: m.ApplicationHelpGuideModal }))
);
const CommandPaletteModal = lazyWithRetry(() =>
  import('./components/CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal }))
);
const SimulationHistoryPanel = lazyWithRetry(() =>
  import('./components/SimulationHistoryPanel').then((m) => ({ default: m.SimulationHistoryPanel }))
);
const PdfPreviewModal = lazyWithRetry(() =>
  import('./components/PdfPreviewModal').then((m) => ({ default: m.PdfPreviewModal }))
);
const ExportPasswordModal = lazyWithRetry(() =>
  import('./components/ExportPasswordModal').then((m) => ({ default: m.ExportPasswordModal }))
);
const YearInspectorDrawer = lazyWithRetry(() =>
  import('./components/YearTaxCashflowInspector').then((m) => ({ default: m.YearInspectorDrawer }))
);
const RetirementAccountsTabContent = lazyWithRetry(() =>
  import('./components/Tabs/RetirementAccountsTabContent').then((m) => ({
    default: m.RetirementAccountsTabContent
  }))
);
import { useGlobalKeyboardShortcuts } from './hooks/useGlobalKeyboardShortcuts';
import { useFocusModeNavigation } from './hooks/useFocusModeNavigation';

class ModuleLoadErrorBoundary extends React.Component<
  { resetKey: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { resetKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'Unable to load this section right now.'
    };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-sm">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            This view could not be loaded cleanly
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {this.state.message}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              Retry Section
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useGlobalKeyboardShortcuts();
  useFocusModeNavigation();

  const isCommandPaletteOpen = useSimulationStore((state) => state.isCommandPaletteOpen);
  const isCompareModalOpen = useSimulationStore((state) => state.isCompareModalOpen);
  const isSnapshotCompareModalOpen = useSimulationStore((state) => state.isSnapshotCompareModalOpen);
  const isAIPersonaModalOpen = useSimulationStore((state) => state.isAIPersonaModalOpen);
  const isOnboardingWizardOpen = useSimulationStore((state) => state.isOnboardingWizardOpen);
  const isCleanCanvasConfirmModalOpen = useSimulationStore((state) => state.isCleanCanvasConfirmModalOpen);
  const setIsAIPersonaModalOpen = useSimulationStore((state) => state.setIsAIPersonaModalOpen);
  const isWealthGuideModalOpen = useSimulationStore((state) => state.isWealthGuideModalOpen);
  const isHelpGuideModalOpen = useSimulationStore((state) => state.isHelpGuideModalOpen);
  const isHistoryPanelOpen = useSimulationStore((state) => state.isHistoryPanelOpen);
  const isPdfPreviewOpen = useSimulationStore((state) => Boolean(state.pdfPreview));
  const hasExportPasswordPrompt = useSimulationStore((state) => Boolean(state.exportPasswordPrompt));
  const isYearInspectorOpen = useSimulationStore((state) => state.inspectorAge !== null);
  const theme = useSimulationStore((state) => state.theme);
  const toggleTheme = useSimulationStore((state) => state.toggleTheme);
  const resetToBlankCanvas = useSimulationStore((state) => state.resetToBlankCanvas);

  // Navigation & View state
  const activeView = useSimulationStore((state) => state.activeView);
  const activeDashboardTab = useSimulationStore((state) => state.activeDashboardTab);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const setActiveInputTab = useSimulationStore((state) => state.setActiveInputTab);
  const isSidebarCollapsed = useSimulationStore((state) => state.isSidebarCollapsed);
  const userName = useSimulationStore((state) => state.inputs.userName?.trim() || '');

  const toggleCollapseAll = useSimulationStore((state) => state.toggleCollapseAll);
  const areAllInputsCollapsed = useSimulationStore((state) => 
    Boolean(state.collapsedSections.planning)
  );

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-50 flex font-['Plus_Jakarta_Sans'] selection:bg-emerald-500 selection:text-white transition-colors duration-200">
      
      {/* Collapsible Left Navigation Bar */}
      <Sidebar />

      {/* Main App Workspace Canvas */}
      <div 
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          isSidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        {/* Top Header */}
        <Header />

        {/* Dynamic Section Views */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
          <ModuleLoadErrorBoundary resetKey={`${activeView}:${activeDashboardTab}`}>
          <Suspense fallback={<ModuleLoadingFallback />}>
            {/* ========================================================= */}
            {/* SECTION 1: DASHBOARD & RESULTS (HOMEPAGE)                 */}
            {/* ========================================================= */}
          {activeView === 'dashboard' && (
            <div className="flex flex-col gap-6">
              {/* Horizontal Dashboard Navigation Bar */}
              <DashboardTabBar />

              {/* Tab 1: Main Dashboard (KPIs until savings pulse + dedicated portlets) */}
              {activeDashboardTab === 'dashboard' && (
                <div role="tabpanel" id="dashboard-tabpanel-dashboard" aria-labelledby="dashboard-tab-dashboard" data-focus-zone="dashboard-content">
                  <MainDashboardTabContent />
                </div>
              )}

              {/* Tab 2: Annual Simulation Ledger & Milestone Schedule (with RRSP/RRIF break-even below it) */}
              {activeDashboardTab === 'ledger' && (
                <div role="tabpanel" id="dashboard-tabpanel-ledger" aria-labelledby="dashboard-tab-ledger" data-focus-zone="dashboard-content">
                  <LedgerTabContent />
                </div>
              )}

              {/* Tab 3: Current and Projected Cash Flows (Visualizer & Ledger Table) */}
              {activeDashboardTab === 'cashflows' && (
                <div role="tabpanel" id="dashboard-tabpanel-cashflows" aria-labelledby="dashboard-tab-cashflows" data-focus-zone="dashboard-content">
                  <CashFlowTabContent />
                </div>
              )}

              {/* Tab 4: Retirement Accounts (Per-Account Annual Roll-Forward Ledgers & Tie-Out Audit) */}
              {activeDashboardTab === 'accounts' && (
                <div role="tabpanel" id="dashboard-tabpanel-accounts" aria-labelledby="dashboard-tab-accounts" data-focus-zone="dashboard-content">
                  <Suspense
                    fallback={
                      <ModuleLoadingFallback
                        moduleName="Retirement Accounts Ledger"
                        subtitle="Compiling penny-exact per-account roll-forward schedules and cross-ledger tie-out checks..."
                        themeColor="emerald"
                      />
                    }
                  >
                    <RetirementAccountsTabContent />
                  </Suspense>
                </div>
              )}

              {/* Tab 5: Retirement Readiness Check (Readiness Today + Suggested Retirement Age) */}
              {activeDashboardTab === 'readiness' && (
                <div role="tabpanel" id="dashboard-tabpanel-readiness" aria-labelledby="dashboard-tab-readiness" data-focus-zone="dashboard-content">
                  <ReadinessCheckTabContent />
                </div>
              )}

              {/* Tab 5: Plan Stress Test & Economic Resilience */}
              {activeDashboardTab === 'stresstest' && (
                <div role="tabpanel" id="dashboard-tabpanel-stresstest" aria-labelledby="dashboard-tab-stresstest" data-focus-zone="dashboard-content">
                  <StressTestTabContent />
                </div>
              )}

              {/* Tab 5: What-If Analysis */}
              {activeDashboardTab === 'whatif' && (
                <div role="tabpanel" id="dashboard-tabpanel-whatif" aria-labelledby="dashboard-tab-whatif" data-focus-zone="dashboard-content">
                  <WhatIfTabContent />
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 2: PROFILE & PLAN INPUTS                          */}
          {/* ========================================================= */}
          {activeView === 'inputs' && (
            <div className="flex flex-col gap-5 sm:gap-6">
              {/* Horizontal Navigation: Profile & Plan Input Tabs Bar */}
              <InputTabBar />

              {/* Complete Household Planning Structure Input Panel */}
              <InputPanel />
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 3: ESTATE PLANNING MODULE                         */}
          {/* ========================================================= */}
          {activeView === 'estate' && (
            <div className="flex flex-col gap-6" data-focus-zone="view-content">
              <Suspense
                fallback={
                  <ModuleLoadingFallback
                    moduleName="Canadian Estate Planning & Deemed Disposition"
                    subtitle="Compiling deemed disposition at death (CRA Sec. 70(5)), provincial probate schedules, and terminal tax liabilities..."
                    icon="estate"
                    themeColor="purple"
                  />
                }
              >
                <EstatePlanningModule />
              </Suspense>
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 4: EXPAT PLANNING MODULE                          */}
          {/* ========================================================= */}
          {activeView === 'expat' && (
            <div className="flex flex-col gap-6" data-focus-zone="view-content">
              <Suspense
                fallback={
                  <ModuleLoadingFallback
                    moduleName="Canadian Expat & Non-Resident Retirement Planning"
                    subtitle="Compiling cross-border emigration, deemed departure tax (CRA Sec. 128.1), and bilateral treaty schedules..."
                    icon="expat"
                    themeColor="amber"
                  />
                }
              >
                <ExpatRetirementModule />
              </Suspense>
            </div>
          )}
          </Suspense>
          </ModuleLoadErrorBoundary>
        </main>

        {/* Scenario Comparison Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isCompareModalOpen && <ScenarioComparisonModal />}
        </Suspense>

        {/* Snapshot Comparison Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isSnapshotCompareModalOpen && <SnapshotComparisonModal />}
        </Suspense>

        {/* AI Persona Generator Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isAIPersonaModalOpen && <AIPersonaModal />}
        </Suspense>

        {/* First-Visit Guided Onboarding & RRSP Meltdown Optimizer Wizard (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isOnboardingWizardOpen && <GuidedOnboardingWizard />}
        </Suspense>

        {/* Clean Canvas ($0) Explicit Confirmation Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isCleanCanvasConfirmModalOpen && <CleanCanvasConfirmModal />}
        </Suspense>

        {/* Canadian Retirement Rules & Wealth Guide Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isWealthGuideModalOpen && <CanadianWealthGuideModal />}
        </Suspense>

        {/* Application Help Guide Modal (Functional & Technical) (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isHelpGuideModalOpen && <ApplicationHelpGuideModal />}
        </Suspense>

        {/* Global Command Palette & Shortcut Manager Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isCommandPaletteOpen && <CommandPaletteModal />}
        </Suspense>

        {/* Simulation Version History Side-Panel Drawer (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isHistoryPanelOpen && <SimulationHistoryPanel />}
        </Suspense>

        {/* Global Interactive Year Tax & Cash-Flow Inspector Drawer (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isYearInspectorOpen && <YearInspectorDrawer />}
        </Suspense>

        {/* Browser-Based Executive PDF Previewer Modal (Lazy Loaded) */}
        <Suspense fallback={null}>
          {isPdfPreviewOpen && <PdfPreviewModal />}
        </Suspense>

        {/* Global Toast Notification Banner (Export start / completion) */}
        <ToastBanner />

        {/* Global Excel Export Loading Overlay (Chunk loading & workbook processing) */}
        <ExcelExportOverlay />

        {/* Global Document Password Protection Prompt Modal (Lazy Loaded — mounted only when active) */}
        <Suspense fallback={null}>
          {hasExportPasswordPrompt && <ExportPasswordModal />}
        </Suspense>

        {/* Floating Keyboard Focus Mode Navigation HUD */}
        <FocusModeHUD />

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-slate-500 dark:text-slate-400 text-xs transition-colors mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AppIcon size="xs" alt="Strata" />
              <span className="font-semibold text-slate-900 dark:text-white">Strata</span>
              <span>— Canadian Wealth & Retirement Intelligence</span>
            </div>

            <div className="text-center sm:text-right text-[11px] text-slate-400 dark:text-slate-500">
              Based on CRA 2025/2026 indexed tax brackets, CPP enhancements, OAS clawback formulas, and RRIF prescribed rates. For educational planning purposes.
            </div>
          </div>
        </footer>

        {/* Mobile Bottom-Left User Account Chip (Reflects logged-in user at bottom-left on mobile when sidebar is offscreen) */}
        {userName && (
          <aside aria-label="User Account" className="fixed bottom-5 left-5 z-40 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setActiveView('inputs');
                setActiveInputTab('personal');
              }}
              className="group flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white/95 dark:bg-[#11141A]/95 backdrop-blur-md text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 shadow-md hover:shadow-lg transition cursor-pointer text-xs font-semibold"
              title={`${userName} (Primary Planner) — Click to view profile`}
              aria-label={`Logged in as ${userName}`}
            >
              <div className="relative shrink-0">
                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-600 flex items-center justify-center text-white text-[10px] font-bold shadow-xs group-hover:scale-105 transition-transform">
                  {(() => {
                    const parts = userName.split(/\s+/).filter(Boolean);
                    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
                    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
                  })()}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-white dark:border-[#11141A]" />
              </div>
              <span className="truncate max-w-[130px] text-xs font-bold text-slate-900 dark:text-white">
                {userName}
              </span>
            </button>
          </aside>
        )}

        {/* Floating Bottom-Right Dock: Theme Switcher + AI Narrative Insights & Q&A Launcher */}
        <aside aria-label="Quick Actions & AI Plan Insights" className="fixed bottom-5 right-4 sm:right-5 z-40 flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="group flex items-center justify-center w-10 h-10 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 shadow-md hover:shadow-lg hover:border-emerald-500/50 dark:hover:border-emerald-500/50 transition cursor-pointer"
            title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
            aria-label={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 fill-amber-400/20 transition-transform group-hover:scale-110" />
            ) : (
              <Moon className="w-4 h-4 text-emerald-600 fill-emerald-600/20 transition-transform group-hover:scale-110" />
            )}
          </button>

          <ProfileNarrativeInsights />
        </aside>
      </div>
    </div>
  );
}
