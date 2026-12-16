import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Compass,
  Code,
  Search,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ArrowRight,
  LocateFixed
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { isMacPlatform } from '../utils/keyboardShortcuts';
import { AppIcon } from './AppIcon';
import { OVERVIEW_AND_DASHBOARD_SECTIONS } from './HelpGuide/guideContentOverviewAndDashboard';
import { INPUTS_AND_MODULES_SECTIONS } from './HelpGuide/guideContentInputsAndModules';
import { GuideContentRenderer } from './HelpGuide/GuideContentRenderer';
import type { GuideMode, GuideVerticalSection, GuideHorizontalTab } from './HelpGuide/types';

export interface ApplicationHelpGuideModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const ALL_GUIDE_SECTIONS: GuideVerticalSection[] = [
  ...OVERVIEW_AND_DASHBOARD_SECTIONS,
  ...INPUTS_AND_MODULES_SECTIONS
];

interface FlattenedGuideStep {
  sectionId: string;
  tabId: string;
  section: GuideVerticalSection;
  tab: GuideHorizontalTab;
}

export const ApplicationHelpGuideModal: React.FC<ApplicationHelpGuideModalProps> = (props) => {
  const storeIsOpen = useSimulationStore((state) => state.isHelpGuideModalOpen);
  const storeSetIsOpen = useSimulationStore((state) => state.setIsHelpGuideModalOpen);

  const isOpen = props.isOpen ?? storeIsOpen;
  const onClose = props.onClose ?? (() => storeSetIsOpen(false));

  const activeView = useSimulationStore((state) => state.activeView);
  const activeDashboardTab = useSimulationStore((state) => state.activeDashboardTab);
  const activeInputTab = useSimulationStore((state) => state.activeInputTab);
  const setActiveView = useSimulationStore((state) => state.setActiveView);
  const setActiveDashboardTab = useSimulationStore((state) => state.setActiveDashboardTab);
  const setActiveInputTab = useSimulationStore((state) => state.setActiveInputTab);
  const isFocusMode = useSimulationStore((state) => state.isFocusMode);
  const toggleFocusMode = useSimulationStore((state) => state.toggleFocusMode);

  const isMac = useMemo(() => isMacPlatform(), []);

  const [mode, setMode] = useState<GuideMode>('help');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(ALL_GUIDE_SECTIONS[0].id);
  const [selectedTabId, setSelectedTabId] = useState<string>(ALL_GUIDE_SECTIONS[0].tabs[0].id);
  const [searchQuery, setSearchQuery] = useState('');

  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  // Flattened ordered sequence of all vertical -> horizontal tabs for Prev/Next stepping and search
  const flattenedSteps = useMemo<FlattenedGuideStep[]>(() => {
    const list: FlattenedGuideStep[] = [];
    for (const section of ALL_GUIDE_SECTIONS) {
      for (const tab of section.tabs) {
        list.push({ sectionId: section.id, tabId: tab.id, section, tab });
      }
    }
    return list;
  }, []);

  // Resolve current section and horizontal tab
  const currentSection = useMemo(
    () => ALL_GUIDE_SECTIONS.find((s) => s.id === selectedSectionId) ?? ALL_GUIDE_SECTIONS[0],
    [selectedSectionId]
  );

  const currentTab = useMemo(
    () => currentSection.tabs.find((t) => t.id === selectedTabId) ?? currentSection.tabs[0],
    [currentSection, selectedTabId]
  );

  const currentStepIndex = useMemo(
    () => flattenedSteps.findIndex((s) => s.sectionId === currentSection.id && s.tabId === currentTab.id),
    [flattenedSteps, currentSection.id, currentTab.id]
  );

  const prevStep = currentStepIndex > 0 ? flattenedSteps[currentStepIndex - 1] : null;
  const nextStep =
    currentStepIndex >= 0 && currentStepIndex < flattenedSteps.length - 1
      ? flattenedSteps[currentStepIndex + 1]
      : null;

  // Map the user's current live screen in Strata to the matching guide section & tab
  const liveScreenGuideMatch = useMemo<FlattenedGuideStep | null>(() => {
    if (activeView === 'dashboard') {
      return (
        flattenedSteps.find(
          (s) => s.tab.appTarget?.view === 'dashboard' && s.tab.appTarget?.dashboardTab === activeDashboardTab
        ) ?? null
      );
    }
    if (activeView === 'inputs') {
      return (
        flattenedSteps.find(
          (s) => s.tab.appTarget?.view === 'inputs' && s.tab.appTarget?.inputTab === activeInputTab
        ) ?? null
      );
    }
    return flattenedSteps.find((s) => s.tab.appTarget?.view === activeView) ?? null;
  }, [activeView, activeDashboardTab, activeInputTab, flattenedSteps]);

  // Escape key closes modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset scroll to top whenever tab or mode switches
  useEffect(() => {
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [selectedSectionId, selectedTabId, mode]);

  // Select a vertical section (and activate its first horizontal tab)
  const handleSelectSection = (section: GuideVerticalSection) => {
    setSelectedSectionId(section.id);
    setSelectedTabId(section.tabs[0].id);
    setSearchQuery('');
  };

  // Select a specific vertical + horizontal tab directly
  const handleSelectTab = (sectionId: string, tabId: string) => {
    setSelectedSectionId(sectionId);
    setSelectedTabId(tabId);
    setSearchQuery('');
  };

  // Jump directly into the live Strata view/tab described by this guide page
  const handleOpenInApp = (tab: GuideHorizontalTab) => {
    if (!tab.appTarget) return;
    setActiveView(tab.appTarget.view);
    if (tab.appTarget.dashboardTab) {
      setActiveDashboardTab(tab.appTarget.dashboardTab);
    }
    if (tab.appTarget.inputTab) {
      setActiveInputTab(tab.appTarget.inputTab);
    }
    onClose();
  };

  // Cross-guide instant search across all vertical views & horizontal tabs
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return flattenedSteps.filter(({ section, tab }) => {
      const sectionNames = `${section.helpLabel} ${section.techLabel}`.toLowerCase();
      const helpText = [
        tab.label,
        tab.keywords,
        tab.help.summary,
        tab.help.philosophyOrPurpose,
        ...tab.help.features.map((f) => `${f.title} ${f.description}`),
        ...(tab.help.models?.map((m) => `${m.name} ${m.summary} ${m.steps.join(' ')}`) ?? []),
        ...(tab.help.formulas?.map((f) => `${f.label} ${f.formula} ${f.explanation}`) ?? [])
      ]
        .join(' ')
        .toLowerCase();
      const techText = [
        tab.tech.summary,
        tab.tech.architectureOverview,
        ...tab.tech.components.map((c) => `${c.name} ${c.path} ${c.role}`),
        ...tab.tech.functions.map((fn) => `${fn.name} ${fn.location} ${fn.inputs} ${fn.output}`),
        ...(tab.tech.endpoints?.map((ep) => `${ep.method} ${ep.path} ${ep.payload} ${ep.behavior}`) ?? [])
      ]
        .join(' ')
        .toLowerCase();

      const haystack = mode === 'help' ? `${sectionNames} ${helpText} ${techText}` : `${sectionNames} ${techText} ${helpText}`;
      return haystack.includes(q);
    });
  }, [searchQuery, flattenedSteps, mode]);

  if (!isOpen) return null;

  const isSearching = searchQuery.trim().length > 0;
  const activeSectionLabel = mode === 'help' ? currentSection.helpLabel : currentSection.techLabel;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-[#0F131A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-guide-title"
      >
        {/* =============================================================== */}
        {/* TOP HEADER BAR (Brand + Help/Tech Switcher + Search + Close)    */}
        {/* =============================================================== */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#11151D] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AppIcon size="md" alt="Strata Guide" />
            <div className="min-w-0">
              <h2
                id="help-guide-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate"
              >
                Strata Help &amp; Technical Guide
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                Mirrors Strata’s vertical &amp; horizontal navigation · {flattenedSteps.length} sections documented
              </p>
            </div>
          </div>

          {/* Interactive Mode Switcher (Segmented Control) + Search + Close */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap ml-auto">
            <div
              className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200/80 dark:border-slate-700/80"
              role="tablist"
              aria-label="Guide Mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'help'}
                onClick={() => setMode('help')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'help'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Help Guide</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'tech'}
                onClick={() => setMode('tech')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'tech'
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                <span>Tech Guide</span>
              </button>
            </div>

            {/* Live Cross-Guide Search */}
            <div className="relative w-44 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mode === 'help' ? 'Search features, formulas...' : 'Search functions, APIs...'}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
              aria-label="Close Help & Technical Guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* =============================================================== */}
        {/* MAIN TWO-PANE WORKSPACE (Mirrors Strata's Vertical + Horizontal)*/}
        {/* =============================================================== */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT VERTICAL NAVIGATION RAIL (Mirrors Sidebar.tsx) */}
          <aside
            aria-label="Guide Vertical Navigation"
            className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11151D] flex flex-col overflow-hidden"
          >
            {/* Mobile Vertical Section Selector */}
            <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto px-3 py-2 scrollbar-none">
              {ALL_GUIDE_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const isActive = sec.id === currentSection.id && !isSearching;
                const label = mode === 'help' ? sec.helpLabel : sec.techLabel;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSelectSection(sec)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? mode === 'help'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Vertical Navigation Tree */}
            <nav className="hidden lg:flex flex-col flex-1 overflow-y-auto px-3 py-4 gap-1 scrollbar-thin">
              <div className="px-2.5 pb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                App Navigation Map
              </div>

              {ALL_GUIDE_SECTIONS.map((section) => {
                const Icon = section.icon;
                const isSectionActive = section.id === currentSection.id && !isSearching;
                const label = mode === 'help' ? section.helpLabel : section.techLabel;
                const subtitle = mode === 'help' ? section.subtitleHelp : section.subtitleTech;

                return (
                  <div key={section.id} className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleSelectSection(section)}
                      className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isSectionActive
                          ? mode === 'help'
                            ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                            : 'bg-indigo-500/10 text-indigo-900 dark:text-indigo-100'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isSectionActive
                            ? mode === 'help'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {subtitle}
                        </div>
                      </div>
                    </button>

                    {/* Nested Horizontal Sub-Tabs (mirrors Strata's expanded sidebar drawer!) */}
                    {isSectionActive && (
                      <div className="ml-5 pl-2.5 border-l border-slate-200 dark:border-slate-800 flex flex-col gap-0.5 my-1">
                        {section.tabs.map((tab) => {
                          const SubIcon = tab.icon;
                          const isTabActive = tab.id === currentTab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => handleSelectTab(section.id, tab.id)}
                              className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer ${
                                isTabActive
                                  ? mode === 'help'
                                    ? 'bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 font-semibold'
                                    : 'bg-indigo-600/12 text-indigo-800 dark:text-indigo-300 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <SubIcon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                              <span className="truncate">{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* Quick Jump to Current Live Screen */}
            {liveScreenGuideMatch && (
              <div className="hidden lg:block p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleSelectTab(liveScreenGuideMatch.sectionId, liveScreenGuideMatch.tabId)
                  }
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-colors cursor-pointer text-left"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 leading-none">
                      Currently open in app
                    </div>
                    <div className="truncate font-semibold mt-0.5">
                      {liveScreenGuideMatch.tab.label}
                    </div>
                  </div>
                </button>
              </div>
            )}
          </aside>

          {/* RIGHT CONTENT PANE (Breadcrumb + Horizontal Sub-Tab Bar + Body) */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white dark:bg-[#0F131A]">
            {isSearching ? (
              /* SEARCH RESULTS VIEW */
              <div ref={contentScrollRef} className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
                <div className="max-w-4xl mx-auto space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        Search Results for “{searchQuery.trim()}”
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {searchResults.length} matching {searchResults.length === 1 ? 'section' : 'sections'} across all vertical views &amp; tabs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Clear search
                    </button>
                  </div>

                  {searchResults.length === 0 ? (
                    <div className="py-12 text-center space-y-2">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        No guide sections match “{searchQuery.trim()}”.
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Try terms like “Monte Carlo”, “proration”, “RRIF”, “depletion”, “Excel”, “§70(5)”, or “runRetirementSimulation”.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {searchResults.map(({ section, tab }) => {
                        const TabIcon = tab.icon;
                        const secTitle = mode === 'help' ? section.helpLabel : section.techLabel;
                        const previewText = mode === 'help' ? tab.help.summary : tab.tech.summary;
                        return (
                          <button
                            key={`${section.id}:${tab.id}`}
                            type="button"
                            onClick={() => handleSelectTab(section.id, tab.id)}
                            className="w-full py-4 text-left flex items-start justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 px-3 -mx-3 rounded-lg transition-colors cursor-pointer group"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <TabIcon className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 mt-1" />
                              <div className="min-w-0">
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {secTitle} <span aria-hidden="true">/</span> {tab.label}
                                </div>
                                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                                  {tab.label}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                                  {previewText}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 mt-1 transition-colors" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* STRUCTURED TAB VIEW */
              <>
                {/* Breadcrumb & Cross-Mode Bar */}
                <div className="px-5 sm:px-8 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F131A] shrink-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                      <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {mode === 'help' ? 'Help Guide' : 'Tech Guide'}
                      </span>
                      <span aria-hidden="true">/</span>
                      <span className="truncate">{activeSectionLabel}</span>
                      <span aria-hidden="true">/</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {currentTab.label}
                      </span>
                    </nav>

                    <div className="flex items-center gap-3 shrink-0">
                      {/* Instant Cross-Link Between Help & Tech for THIS EXACT TAB */}
                      <button
                        type="button"
                        onClick={() => setMode(mode === 'help' ? 'tech' : 'help')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {mode === 'help' ? (
                          <>
                            <Code className="w-3.5 h-3.5" />
                            <span>View Tech Spec for this tab</span>
                          </>
                        ) : (
                          <>
                            <Compass className="w-3.5 h-3.5" />
                            <span>View Help Guide for this tab</span>
                          </>
                        )}
                      </button>

                      {currentTab.appTarget && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => handleOpenInApp(currentTab)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            <span>Open in Strata</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* HORIZONTAL SUB-TAB BAR (Mirrors DashboardTabBar / InputTabBar!) */}
                  <div
                    className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none"
                    role="tablist"
                    aria-label={`${activeSectionLabel} Sub-Tabs`}
                  >
                    {currentSection.tabs.map((tab) => {
                      const TabIcon = tab.icon;
                      const isActive = tab.id === currentTab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setSelectedTabId(tab.id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            isActive
                              ? mode === 'help'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'bg-indigo-600 text-white font-semibold'
                              : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <TabIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scrollable Reading Surface */}
                <div ref={contentScrollRef} className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
                  <div className="max-w-4xl space-y-6">
                    {/* Title Header */}
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {activeSectionLabel} · {mode === 'help' ? 'Functional & Actuarial Guide' : 'Technical & Codebase Specification'}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight text-balance">
                        {currentTab.label}
                      </h3>
                    </div>

                    <GuideContentRenderer
                      tab={currentTab}
                      mode={mode}
                      isMac={isMac}
                      isFocusMode={isFocusMode}
                      onToggleFocusMode={() => {
                        toggleFocusMode();
                        if (!isFocusMode) {
                          onClose();
                        }
                      }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* =============================================================== */}
        {/* BOTTOM STEPPER FOOTER (Prev Tab / Step Counter / Next Tab)      */}
        {/* =============================================================== */}
        <footer className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11151D] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!prevStep}
              onClick={() => prevStep && handleSelectTab(prevStep.sectionId, prevStep.tabId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline max-w-[140px] truncate">
                {prevStep ? prevStep.tab.label : 'Start'}
              </span>
              <span className="sm:hidden">Prev</span>
            </button>

            <button
              type="button"
              disabled={!nextStep}
              onClick={() => nextStep && handleSelectTab(nextStep.sectionId, nextStep.tabId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="hidden sm:inline max-w-[140px] truncate">
                {nextStep ? nextStep.tab.label : 'End'}
              </span>
              <span className="sm:hidden">Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <span className="hidden md:inline text-xs text-slate-400 dark:text-slate-500 tabular-nums pl-2">
              Section {currentStepIndex + 1} of {flattenedSteps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Close Guide
          </button>
        </footer>
      </div>
    </div>
  );
};
