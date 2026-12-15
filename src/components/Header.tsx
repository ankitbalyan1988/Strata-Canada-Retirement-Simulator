import React, { useState, useMemo, useEffect } from 'react';
import { 
  Menu,
  SlidersHorizontal,
  Globe,
  Landmark,
  LayoutDashboard,
  ChevronsDown,
  ChevronsUp,
  RotateCcw,
  ArrowRight,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Command,
  Keyboard,
  CheckCircle2
} from 'lucide-react';
import {
  useSimulationStore,
  AppView,
  AUTOSAVE_PLAN_STORAGE_KEY,
  getSectionKeysForPage
} from '../store/useSimulationStore';
import { TopScenarioSwitcher } from './TopScenarioSwitcher';
import { AppIcon } from './AppIcon';
import { isMacPlatform } from '../utils/keyboardShortcuts';
import { runWithExcelExportOverlay } from '../utils/excelExportRunner';

const AUTOSAVE_DEBOUNCE_MS = 2000;

/**
 * Isolated Header Auto-Save Indicator:
 * Subscribes directly to `useSimulationStore` input reference changes without
 * causing Header re-renders on every slider tick. After a 2-second debounce,
 * persists updated inputs to localStorage and fires a subtle 'Changes saved' toast.
 */
const HeaderAutoSaveIndicator: React.FC = React.memo(() => {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(AUTOSAVE_PLAN_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.timestamp) {
            const parsedDate = new Date(parsed.timestamp);
            if (!isNaN(parsedDate.getTime())) return parsedDate;
          }
        }
      } catch (_) {}
    }
    return null;
  });

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = useSimulationStore.subscribe((state, prevState) => {
      if (state.inputs === prevState.inputs) return;

      // If the user explicitly wiped the canvas to $0, clear pending timers without re-writing storage
      if (state.activePresetId === 'blank' && prevState.activePresetId !== 'blank') {
        if (debounceTimer) clearTimeout(debounceTimer);
        if (settleTimer) clearTimeout(settleTimer);
        setLastSavedAt(null);
        setStatus('idle');
        return;
      }

      setStatus('saving');
      if (debounceTimer) clearTimeout(debounceTimer);
      if (settleTimer) clearTimeout(settleTimer);

      debounceTimer = setTimeout(() => {
        const latestState = useSimulationStore.getState();
        const now = new Date();
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem(
              AUTOSAVE_PLAN_STORAGE_KEY,
              JSON.stringify({
                inputs: latestState.inputs,
                timestamp: now.toISOString(),
                version: '2026.1'
              })
            );
          }
        } catch (err) {
          console.warn('Header auto-save persistence failed:', err);
        }

        setLastSavedAt(now);
        setStatus('saved');

        // Trigger a subtle 'Changes saved' toast unless a blocking export toast is active
        const activeToast = latestState.toastNotification;
        const isExportBusy =
          latestState.isExportingPdf ||
          latestState.excelExportOverlay !== null ||
          activeToast?.status === 'loading';

        if (!isExportBusy) {
          const timeLabel = now.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          });
          latestState.showToast(
            {
              status: 'success',
              title: 'Changes saved',
              message: timeLabel,
              variant: 'subtle'
            },
            2500
          );
        }

        settleTimer = setTimeout(() => {
          setStatus('idle');
        }, 2800);
      }, AUTOSAVE_DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (debounceTimer) clearTimeout(debounceTimer);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, []);

  const savedTimeText = lastSavedAt
    ? lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      title={
        status === 'saving'
          ? 'Saving recent plan changes...'
          : savedTimeText
          ? `All plan changes auto-saved at ${savedTimeText}`
          : 'Auto-save is active for all plan changes'
      }
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors shrink-0 ${
        status === 'saving'
          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
          : status === 'saved'
          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-700/60'
          : 'bg-zinc-100/80 dark:bg-zinc-800/70 text-zinc-500 dark:text-zinc-400 border-zinc-200/70 dark:border-zinc-700/60'
      }`}
    >
      {status === 'saving' ? (
        <>
          <Loader2 className="w-3 h-3 animate-spin text-amber-600 dark:text-amber-400 shrink-0" />
          <span>Saving...</span>
        </>
      ) : (
        <>
          <CheckCircle2
            className={`w-3 h-3 shrink-0 ${
              status === 'saved'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-emerald-500/80 dark:text-emerald-400/70'
            }`}
          />
          <span>{status === 'saved' ? 'Changes saved' : 'Saved'}</span>
          {savedTimeText && status !== 'saved' && (
            <span className="hidden xl:inline font-mono text-[9.5px] text-zinc-400 dark:text-zinc-500">
              {savedTimeText}
            </span>
          )}
        </>
      )}
    </div>
  );
});

HeaderAutoSaveIndicator.displayName = 'HeaderAutoSaveIndicator';

export const Header: React.FC = () => {
  const isCalculating = useSimulationStore((state) => state.isCalculating);
  const activeView = useSimulationStore((state) => state.activeView);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const resetToBlankCanvas = useSimulationStore((state) => state.resetToBlankCanvas);
  const toggleMobileSidebar = useSimulationStore((state) => state.toggleMobileSidebar);
  const toggleCollapseAll = useSimulationStore((state) => state.toggleCollapseAll);
  const hasMultipleScenarios = useSimulationStore((state) => state.history.length > 1);
  const exportPdf = useSimulationStore((state) => state.exportPdf);
  const isExportingPdf = useSimulationStore((state) => state.isExportingPdf);

  const [isConfirmingClear, setIsConfirmingClear] = useState<boolean>(false);
  const [isExportingMasterExcel, setIsExportingMasterExcel] = useState<boolean>(false);
  const setIsCommandPaletteOpen = useSimulationStore((state) => state.setIsCommandPaletteOpen);
  const isFocusMode = useSimulationStore((state) => state.isFocusMode);
  const toggleFocusMode = useSimulationStore((state) => state.toggleFocusMode);
  const isMac = useMemo(() => isMacPlatform(), []);

  const handleExportMasterExcel = async () => {
    try {
      setIsExportingMasterExcel(true);
      const { inputs, summary, yearlyResults, estateInputs, stressTiming, customStressAge } =
        useSimulationStore.getState();
      await runWithExcelExportOverlay(
        {
          title: 'Exporting Master Excel Workbook',
          processingSubtitle:
            'Compiling Annual Simulation, Cash Flow, Individual Accounts, 6 Stress Tests, Estate, and Expat ledgers (all modelled years)...',
          successMessage: 'Your Master Comprehensive Excel Workbook (.xlsx) has started downloading.'
        },
        async ({ exportMasterComprehensiveExcel }) => {
          await exportMasterComprehensiveExcel({
            inputs,
            summary,
            yearlyResults,
            estateInputs,
            expatInputs: inputs.expat,
            stressTiming,
            customStressAge
          });
        }
      );
    } catch (err) {
      console.error('Failed to export comprehensive master Excel:', err);
    } finally {
      setIsExportingMasterExcel(false);
    }
  };

  // Granular atomic boolean selector: reflects whether all sections on the active page/tab are collapsed
  const areAllSectionsCollapsed = useSimulationStore((state) => {
    const relevantKeys = getSectionKeysForPage(state.activeView, state.activeDashboardTab);
    return relevantKeys.length > 0 && relevantKeys.every((k) => Boolean(state.collapsedSections[k]));
  });

  const viewTitles: Record<AppView, { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }> = {
    dashboard: {
      title: 'Dashboard & Results',
      subtitle: 'Retirement KPIs, net worth trajectory, cash flows & tax brackets',
      icon: LayoutDashboard
    },
    inputs: {
      title: 'Profile & Plan Inputs',
      subtitle: 'Income, expenses, accounts, waterfall priorities & assumptions',
      icon: SlidersHorizontal
    },
    estate: {
      title: 'Estate Planning Module',
      subtitle: 'Terminal deemed disposition (ITA s.70(5)), probate fees & inheritance',
      icon: Landmark
    },
    expat: {
      title: 'Expat Planning Module',
      subtitle: 'Emigration, Section 128.1 departure tax & bilateral tax treaties',
      icon: Globe
    }
  };

  const currentViewMeta = viewTitles[activeView] || viewTitles.dashboard;
  const ViewIcon = currentViewMeta.icon;

  return (
    <header className="bg-white/95 dark:bg-[#11141A]/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 sticky top-0 z-30 transition-colors">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between py-2.5 sm:py-3 gap-2.5 sm:gap-3">
          
          {/* Left: Mobile Drawer Trigger + Active View Header */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger Menu Button (visible on mobile/tablet) */}
            <button
              type="button"
              onClick={toggleMobileSidebar}
              className="flex lg:hidden items-center justify-center w-9 h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700/80 transition cursor-pointer shrink-0"
              title="Open Navigation Menu"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </button>

            {/* Mobile/Tablet Brand App Icon (visible when desktop sidebar is hidden) */}
            <AppIcon size="sm" className="lg:hidden" alt="Strata" />

            {/* Current View Title & Status */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/50 shrink-0">
                <ViewIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 font-['Plus_Jakarta_Sans'] leading-snug">
                    {currentViewMeta.title}
                  </h1>
                  <HeaderAutoSaveIndicator />
                  {isCalculating && (
                    <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/50 px-2 py-0.5 rounded-full flex items-center gap-1.5 animate-pulse shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                      Updating...
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block leading-snug">
                  {currentViewMeta.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Top-of-UI Global Action Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Quick Command Palette Button with Dynamic Platform Shortcut */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-750 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700/80 transition cursor-pointer shadow-2xs group shrink-0"
              title={`Open Global Command Palette & Shortcuts (${isMac ? '⌘K' : 'Ctrl+K'})`}
              aria-label="Open Global Command Palette"
            >
              <Command className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="hidden xl:inline text-zinc-600 dark:text-zinc-300">Quick Jump</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[10px] font-mono font-bold text-zinc-700 dark:text-zinc-300 shadow-2xs">
                {isMac ? '⌘K' : 'Ctrl+K'}
              </kbd>
            </button>

            {/* Keyboard Focus Mode Toggle Button (Arrow-key navigation across tabs & inputs) */}
            <button
              type="button"
              onClick={toggleFocusMode}
              aria-pressed={isFocusMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer shadow-2xs shrink-0 ${
                isFocusMode
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-emerald-600/20'
                  : 'bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-700/80'
              }`}
              title={
                isFocusMode
                  ? `Keyboard Focus Mode is ON — Use Arrow keys (↑ ↓ ← →) to navigate tabs & inputs. Press F or ${isMac ? '⌘⇧F' : 'Ctrl+Shift+F'} to exit.`
                  : `Enable Keyboard Focus Mode (F or ${isMac ? '⌘⇧F' : 'Ctrl+Shift+F'}) for mouse-free Arrow-key navigation`
              }
              aria-label={isFocusMode ? 'Disable Keyboard Focus Mode' : 'Enable Keyboard Focus Mode'}
            >
              {isFocusMode && (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                </span>
              )}
              <Keyboard
                className={`w-3.5 h-3.5 shrink-0 ${
                  isFocusMode ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <span className="hidden lg:inline">{isFocusMode ? 'Focus On' : 'Focus Mode'}</span>
              <kbd
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  isFocusMode
                    ? 'bg-emerald-700/80 border-emerald-400/50 text-white'
                    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                F
              </kbd>
            </button>

            {/* Scenario Switcher Dropdown (only visible when multiple scenarios exist) */}
            {hasMultipleScenarios && <TopScenarioSwitcher />}

            {/* Quick Export PDF Plan Icon Button (Accessible across all tabs) */}
            <button
              type="button"
              onClick={exportPdf}
              disabled={isExportingPdf}
              aria-busy={isExportingPdf}
              aria-label={isExportingPdf ? 'Generating Executive PDF Plan' : 'Quick Export Executive PDF Plan'}
              title={isExportingPdf ? 'Generating Executive PDF Plan...' : 'Quick Export Executive PDF Plan'}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-200 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-700/80 transition cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-60 disabled:cursor-wait shrink-0"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-spin shrink-0" />
                  <span className="font-bold hidden sm:inline">Generating...</span>
                  <span className="font-bold sm:hidden">PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="font-bold hidden md:inline">Export PDF</span>
                  <span className="font-bold md:hidden">PDF</span>
                </>
              )}
            </button>

            {/* Overall Master Export to Excel Button */}
            <button
              type="button"
              onClick={handleExportMasterExcel}
              disabled={isExportingMasterExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700/80 transition cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              title="Export complete financial model (Annual Simulation, Estate Planning, 6 Historical Stress Tests, and Expat Ledgers) into one Excel workbook with labelled tabs"
              aria-label="Export all ledgers to Excel"
            >
              {isExportingMasterExcel ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
                  <span className="font-bold">Exporting All...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-bold hidden sm:inline">Export All (Excel)</span>
                  <span className="font-bold sm:hidden">Export Excel</span>
                </>
              )}
            </button>

            {/* Clean Canvas ($0) Button */}
            {!isConfirmingClear ? (
              <button
                type="button"
                onClick={() => setIsConfirmingClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/60 transition cursor-pointer shadow-2xs"
                title="Clear all entered data and return to blank canvas ($0)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Clean Canvas ($0)</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/70 p-1 rounded-xl border border-rose-300 dark:border-rose-800 text-xs">
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 px-1.5">
                  Wipe to $0?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetToBlankCanvas();
                    setIsConfirmingClear(false);
                  }}
                  className="px-2 py-0.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingClear(false)}
                  className="px-1.5 py-0.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Expand/Collapse All Sections Toggle */}
            <button
              type="button"
              onClick={toggleCollapseAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700/80 transition shadow-2xs cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400"
              title={areAllSectionsCollapsed ? 'Expand all sections across application' : 'Collapse all sections across application'}
              aria-label={areAllSectionsCollapsed ? 'Expand all sections' : 'Collapse all sections'}
            >
              {areAllSectionsCollapsed ? (
                <>
                  <ChevronsDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Expand All</span>
                </>
              ) : (
                <>
                  <ChevronsUp className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                  <span className="hidden sm:inline">Collapse All</span>
                </>
              )}
            </button>

            {/* View Live Dashboard Results Button */}
            {activeView !== 'dashboard' && (
              <button
                type="button"
                onClick={() => setActiveView('dashboard')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition cursor-pointer shrink-0"
                title="Return to Dashboard to inspect results"
              >
                <span>View Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

        </div>
      </div>
    </header>
  );
};
