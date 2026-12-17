import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  BookOpenText,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  AlertCircle,
  Eye,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  Send,
  Trash2,
  Clock,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  X,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { useShallow } from 'zustand/react/shallow';
import {
  buildProfileNarrativeDigest,
  computeNarrativeFingerprint,
  ProfileNarrativeQaMessage,
  ProfileNarrativeReport
} from '../utils/profileNarrativeContext';

function formatCompactCurrency(val: number): string {
  if (!Number.isFinite(val)) return '$0';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

type PopupTab = 'briefing' | 'qa';

// Preserve generated briefing & Q&A conversation across drawer close/reopen within the session
const drawerSessionCache: {
  report: ProfileNarrativeReport | null;
  generatedFingerprint: string | null;
  generatedAt: string | null;
  qaMessages: ProfileNarrativeQaMessage[];
  isExpanded: boolean;
  activeTab: PopupTab;
  hasAutoFetched: boolean;
} = {
  report: null,
  generatedFingerprint: null,
  generatedAt: null,
  qaMessages: [],
  isExpanded: false,
  activeTab: 'briefing',
  hasAutoFetched: false
};

export interface ProfileNarrativeInsightsDrawerProps {
  onClose: () => void;
  onReportHealthStatus?: (status: 'strong' | 'caution' | 'at_risk' | null) => void;
}

export const ProfileNarrativeInsightsDrawer: React.FC<ProfileNarrativeInsightsDrawerProps> =
  React.memo(({ onClose, onReportHealthStatus }) => {
    const inputs = useSimulationStore(useShallow((state) => state.inputs));
    const summary = useSimulationStore(useShallow((state) => state.summary));
    const yearlyResults = useSimulationStore(useShallow((state) => state.yearlyResults));
    const savingsPulse = useSimulationStore(useShallow((state) => state.pulse));

    const [isExpanded, setIsExpanded] = useState<boolean>(drawerSessionCache.isExpanded);
    const [activeTab, setActiveTab] = useState<PopupTab>(drawerSessionCache.activeTab);

    const digest = useMemo(
      () => buildProfileNarrativeDigest(inputs, summary, yearlyResults, savingsPulse),
      [inputs, summary, yearlyResults, savingsPulse]
    );

    const liveFingerprint = useMemo(() => computeNarrativeFingerprint(digest), [digest]);

    const isBlankProfile =
      digest.incomeSavingsAndAccounts.householdAnnualIncome === 0 &&
      digest.incomeSavingsAndAccounts.currentLiquidPortfolio === 0 &&
      digest.incomeSavingsAndAccounts.targetRetirementSpendingToday === 0;

    const [report, setReport] = useState<ProfileNarrativeReport | null>(drawerSessionCache.report);
    const [generatedFingerprint, setGeneratedFingerprint] = useState<string | null>(
      drawerSessionCache.generatedFingerprint
    );
    const [generatedAt, setGeneratedAt] = useState<string | null>(drawerSessionCache.generatedAt);
    const [isLoadingNarrative, setIsLoadingNarrative] = useState<boolean>(false);
    const [narrativeError, setNarrativeError] = useState<string | null>(null);
    const [copied, setCopied] = useState<boolean>(false);

    // Q&A state
    const [qaMessages, setQaMessages] = useState<ProfileNarrativeQaMessage[]>(
      drawerSessionCache.qaMessages
    );
    const [questionInput, setQuestionInput] = useState<string>('');
    const [isAskingQa, setIsAskingQa] = useState<boolean>(false);
    const [qaError, setQaError] = useState<string | null>(null);

    const narrativeAbortRef = useRef<AbortController | null>(null);
    const qaScrollRef = useRef<HTMLDivElement | null>(null);
    const qaInputRef = useRef<HTMLInputElement | null>(null);
    const hasAutoFetchedRef = useRef<boolean>(drawerSessionCache.hasAutoFetched);

    // Sync local session state to module cache so reopening restores seamlessly
    useEffect(() => {
      drawerSessionCache.isExpanded = isExpanded;
    }, [isExpanded]);

    useEffect(() => {
      drawerSessionCache.activeTab = activeTab;
    }, [activeTab]);

    useEffect(() => {
      drawerSessionCache.report = report;
      onReportHealthStatus?.(report?.healthStatus ?? null);
    }, [report, onReportHealthStatus]);

    useEffect(() => {
      drawerSessionCache.generatedFingerprint = generatedFingerprint;
    }, [generatedFingerprint]);

    useEffect(() => {
      drawerSessionCache.generatedAt = generatedAt;
    }, [generatedAt]);

    useEffect(() => {
      drawerSessionCache.qaMessages = qaMessages;
    }, [qaMessages]);

    const isStale = Boolean(
      report && generatedFingerprint && generatedFingerprint !== liveFingerprint
    );

    // Fallback starter questions available immediately even while narrative loads
    const defaultQuestions = useMemo(() => {
      const qs: string[] = [];
      if (digest.cashflowAndEarlyDepletion.earlyDepletionStartAge !== null) {
        qs.push(
          `Why do my accounts start depleting early at age ${digest.cashflowAndEarlyDepletion.earlyDepletionStartAge}, and how can I fix it?`
        );
      } else if (!digest.readinessAndSolvency.isFullyFunded) {
        qs.push(
          `What is the fastest way to close my retirement shortfall before age ${digest.client.targetRetirementAge}?`
        );
      } else {
        qs.push(
          `What is the biggest hidden risk in my plan even though I am ${digest.readinessAndSolvency.readinessScore}% funded?`
        );
      }

      if (digest.retirementTiming.earliestSustainableRetirementAge !== null) {
        qs.push(
          `What would it take to retire ${digest.retirementTiming.canRetireEarlier ? 'even earlier' : `on time at age ${digest.client.targetRetirementAge}`}?`
        );
      } else {
        qs.push('What realistic retirement age can my current savings support?');
      }

      if (digest.pensionsTaxAndStrategy.totalLifetimeOasClawback > 1000) {
        qs.push('How can I reduce my OAS clawback and lifetime CRA tax bill?');
      } else {
        qs.push('Should I delay CPP and OAS to age 70 or take them earlier?');
      }

      if (
        digest.realEstateAndDebts.ownsHome &&
        digest.readinessAndSolvency.illiquidEquityShareAtRetirementPercent >= 35
      ) {
        qs.push('How much of my retirement net worth is tied up in my home vs. spendable cash?');
      } else {
        qs.push(
          'Which account should I prioritize contributing to next: RRSP, TFSA, or Non-Registered?'
        );
      }

      return qs.slice(0, 4);
    }, [digest]);

    const activeSuggestedQuestions =
      report?.suggestedQuestions && report.suggestedQuestions.length > 0
        ? report.suggestedQuestions
        : defaultQuestions;

    const fetchNarrative = useCallback(async () => {
      if (isBlankProfile) return;

      if (narrativeAbortRef.current) {
        narrativeAbortRef.current.abort();
      }
      const controller = new AbortController();
      narrativeAbortRef.current = controller;

      setIsLoadingNarrative(true);
      setNarrativeError(null);

      try {
        const response = await fetch('/api/profile-narrative', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profileDigest: digest }),
          signal: controller.signal
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data?.error || `Unable to generate narrative analysis (${response.status}).`
          );
        }

        if (!data?.narrative) {
          throw new Error('The AI service returned an incomplete narrative payload.');
        }

        setReport(data.narrative as ProfileNarrativeReport);
        setGeneratedFingerprint(liveFingerprint);
        setGeneratedAt(data.generatedAt || new Date().toISOString());
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setNarrativeError(err?.message || 'Unable to generate narrative analysis right now.');
      } finally {
        if (narrativeAbortRef.current === controller) {
          setIsLoadingNarrative(false);
        }
      }
    }, [digest, isBlankProfile, liveFingerprint]);

    // Lazy auto-generate the first time the user opens the popup
    useEffect(() => {
      if (!isBlankProfile && !hasAutoFetchedRef.current && !report && !isLoadingNarrative) {
        hasAutoFetchedRef.current = true;
        drawerSessionCache.hasAutoFetched = true;
        fetchNarrative();
      }
    }, [isBlankProfile, report, isLoadingNarrative, fetchNarrative]);

    // Close popup on Escape key
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    // Cleanup in-flight request on unmount
    useEffect(() => {
      return () => {
        if (narrativeAbortRef.current) {
          narrativeAbortRef.current.abort();
        }
      };
    }, []);

    // Auto-scroll Q&A feed when new messages arrive
    useEffect(() => {
      if (qaScrollRef.current) {
        qaScrollRef.current.scrollTop = qaScrollRef.current.scrollHeight;
      }
    }, [qaMessages, isAskingQa, activeTab]);

    const handleAskQuestion = useCallback(
      async (rawQuestion: string) => {
        const trimmed = rawQuestion.trim();
        if (!trimmed || isAskingQa) return;

        if (!isExpanded) {
          setActiveTab('qa');
        }

        const userMessage: ProfileNarrativeQaMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: trimmed,
          timestamp: Date.now()
        };

        const historyPayload = qaMessages.map((m) => ({
          role: m.role,
          text: m.text
        }));

        setQaMessages((prev) => [...prev, userMessage]);
        setQuestionInput('');
        setQaError(null);
        setIsAskingQa(true);

        try {
          const response = await fetch('/api/profile-narrative-qa', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              question: trimmed,
              history: historyPayload,
              profileDigest: digest
            })
          });

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(data?.error || `Unable to answer your question (${response.status}).`);
          }

          const answerText =
            typeof data?.answer === 'string' && data.answer.trim()
              ? data.answer.trim()
              : 'I could not generate a complete answer for that question. Please try rephrasing it.';

          const assistantMessage: ProfileNarrativeQaMessage = {
            id: `a-${Date.now()}`,
            role: 'model',
            text: answerText,
            followUpQuestions: Array.isArray(data?.followUpQuestions) ? data.followUpQuestions : [],
            timestamp: Date.now()
          };

          setQaMessages((prev) => [...prev, assistantMessage]);
        } catch (err: any) {
          setQaError(err?.message || 'Unable to reach the AI advisor right now.');
        } finally {
          setIsAskingQa(false);
        }
      },
      [digest, isAskingQa, isExpanded, qaMessages]
    );

    const handleQaSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      handleAskQuestion(questionInput);
    };

    const handleCopyBriefing = useCallback(async () => {
      if (!report) return;
      const lines: string[] = [
        `STRATA CANADA — EXECUTIVE RETIREMENT BRIEFING (${digest.client.name})`,
        `Verdict: ${report.headline}`,
        '',
        'EXECUTIVE SUMMARY',
        ...report.executiveSummary,
        '',
        'RETIREMENT TIMING OUTLOOK',
        report.retirementTimingAnalysis,
        '',
        'CONCERNS & RED FLAGS',
        ...report.redFlags.map(
          (flag) =>
            `- [${flag.severity.toUpperCase()}] ${flag.title}: ${flag.detail} (Impact: ${flag.impact})`
        ),
        '',
        'PLAN STRENGTHS',
        ...report.strengths.map((s) => `- ${s}`),
        '',
        'PRIORITIZED ACTION PLAN',
        ...report.actionPlan.map(
          (step) =>
            `${step.priority}. ${step.title} — ${step.action} (Expected impact: ${step.expectedImpact})`
        )
      ];

      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Clipboard API unavailable in restricted context
      }
    }, [report, digest.client.name]);

    const healthMeta = useMemo(() => {
      const status =
        report?.healthStatus ??
        (!digest.readinessAndSolvency.isFullyFunded ||
        digest.cashflowAndEarlyDepletion.unfundedCashflowYearsCount > 0
          ? 'at_risk'
          : digest.cashflowAndEarlyDepletion.earlyDepletionYearsCount > 0
            ? 'caution'
            : 'strong');

      if (status === 'strong') {
        return {
          status,
          label: 'Strong Trajectory',
          dot: 'bg-emerald-400',
          border: 'border-l-emerald-500',
          bg: 'bg-emerald-50/70 dark:bg-emerald-500/10',
          text: 'text-emerald-800 dark:text-emerald-300',
          badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
          Icon: ShieldCheck
        };
      }
      if (status === 'caution') {
        return {
          status,
          label: 'Watch Items',
          dot: 'bg-amber-400',
          border: 'border-l-amber-500',
          bg: 'bg-amber-50/70 dark:bg-amber-500/10',
          text: 'text-amber-900 dark:text-amber-200',
          badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
          Icon: AlertTriangle
        };
      }
      return {
        status,
        label: 'Action Required',
        dot: 'bg-rose-400',
        border: 'border-l-rose-500',
        bg: 'bg-rose-50/70 dark:bg-rose-500/10',
        text: 'text-rose-900 dark:text-rose-200',
        badge: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
        Icon: ShieldAlert
      };
    }, [report?.healthStatus, digest]);

    const HealthIcon = healthMeta.Icon;

    const formattedUpdatedTime = useMemo(() => {
      if (!generatedAt) return null;
      try {
        return new Date(generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {
        return null;
      }
    }, [generatedAt]);

    const renderBriefingBody = () => (
      <div className="space-y-4">
        {/* Stale Inputs Banner */}
        {isStale && !isLoadingNarrative && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Plan changed{formattedUpdatedTime ? ` since ${formattedUpdatedTime}` : ''}.
              </span>
            </div>
            <button
              type="button"
              onClick={fetchNarrative}
              className="font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-2 hover:text-amber-950 cursor-pointer"
            >
              Update briefing
            </button>
          </div>
        )}

        {/* Grounded At-a-Glance Snapshot Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Readiness Score
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {digest.readinessAndSolvency.readinessScore}%
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  digest.readinessAndSolvency.isFullyFunded
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {digest.readinessAndSolvency.isFullyFunded
                  ? 'Fully Funded'
                  : `${digest.readinessAndSolvency.yearsFunded}/${digest.readinessAndSolvency.totalYearsInRetirement} yrs`}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Target vs. Predicted
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                Age {digest.retirementTiming.targetRetirementAge}
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  digest.retirementTiming.earliestSustainableRetirementAge !== null &&
                  digest.retirementTiming.earliestSustainableRetirementAge <=
                    digest.retirementTiming.targetRetirementAge
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {digest.retirementTiming.earliestSustainableRetirementAge !== null
                  ? `Viable ${digest.retirementTiming.earliestSustainableRetirementAge}`
                  : 'Viable >75'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cash Flow Health
            </div>
            <div className="mt-0.5 text-xs font-bold leading-snug">
              {digest.cashflowAndEarlyDepletion.firstUnfundedCashflowAge !== null ? (
                <span className="text-rose-600 dark:text-rose-400">
                  Shortfall Age {digest.cashflowAndEarlyDepletion.firstUnfundedCashflowAge}
                </span>
              ) : digest.cashflowAndEarlyDepletion.earlyDepletionStartAge !== null ? (
                <span className="text-amber-700 dark:text-amber-400">
                  Early Draw Age {digest.cashflowAndEarlyDepletion.earlyDepletionStartAge}
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400">No Early Depletion</span>
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {digest.cashflowAndEarlyDepletion.earlyDepletionYearsCount > 0
                ? `${formatCompactCurrency(digest.cashflowAndEarlyDepletion.totalEarlyDepletionDrawn)} drawn early`
                : digest.readinessAndSolvency.portfolioDepletionAge !== null
                  ? `Runs dry at age ${digest.readinessAndSolvency.portfolioDepletionAge}`
                  : `Liquid to age ${digest.client.lifeExpectancy}`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Nest Egg at Retire
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCompactCurrency(digest.readinessAndSolvency.liquidNetWorthAtRetirement)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">liquid</span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {digest.readinessAndSolvency.homeEquityAtRetirement > 0
                ? `+ ${formatCompactCurrency(digest.readinessAndSolvency.homeEquityAtRetirement)} home eq.`
                : `Total ${formatCompactCurrency(digest.readinessAndSolvency.netWorthAtRetirement)}`}
            </div>
          </div>
        </div>

        {isBlankProfile ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center">
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Enter your income, savings, or select a preset profile to generate an AI executive
              narrative briefing.
            </p>
          </div>
        ) : isLoadingNarrative && !report ? (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3.5 animate-pulse">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="w-4 h-4 animate-spin shrink-0" />
              <span>
                Synthesizing your Canadian retirement profile into a plain-English briefing…
              </span>
            </div>
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
            <div className="space-y-2">
              <div className="h-3 bg-slate-100 dark:bg-slate-800/80 rounded w-full" />
              <div className="h-3 bg-slate-100 dark:bg-slate-800/80 rounded w-11/12" />
              <div className="h-3 bg-slate-100 dark:bg-slate-800/80 rounded w-4/5" />
            </div>
            <div className="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
          </div>
        ) : narrativeError && !report ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-200">
                  Could not generate narrative briefing
                </h3>
                <p className="text-xs text-rose-800 dark:text-rose-300 mt-1 leading-relaxed">
                  {narrativeError}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchNarrative}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try Again
            </button>
          </div>
        ) : report ? (
          <div
            className={`space-y-4 transition-opacity ${isLoadingNarrative ? 'opacity-60' : 'opacity-100'}`}
          >
            {narrativeError && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-300 flex items-center justify-between gap-2">
                <span>{narrativeError}</span>
                <button
                  type="button"
                  onClick={fetchNarrative}
                  className="font-semibold underline cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Executive Verdict & Plain-Text Summary */}
            <div
              className={`rounded-xl border border-slate-200/80 dark:border-slate-800 border-l-4 ${healthMeta.border} ${healthMeta.bg} p-4`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Executive Summary
              </div>
              <h3 className={`text-sm sm:text-base font-bold leading-snug ${healthMeta.text}`}>
                {report.headline}
              </h3>
              <div className="mt-2.5 space-y-2 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {report.executiveSummary.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </div>

            {/* Predicted vs. Target Retirement Timing */}
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Retirement Age &amp; Milestone Outlook</span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {report.retirementTimingAnalysis}
              </p>
            </div>

            {/* Concerns & Red Flags */}
            {report.redFlags && report.redFlags.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Concerns &amp; Red Flags</span>
                </h3>
                <div className="space-y-2">
                  {report.redFlags.map((flag, idx) => {
                    const sev =
                      flag.severity === 'critical'
                        ? {
                            border: 'border-l-rose-500 border-rose-200/70 dark:border-rose-500/25',
                            bg: 'bg-rose-50/40 dark:bg-rose-500/5',
                            tag: 'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20',
                            Icon: AlertCircle,
                            label: 'Critical'
                          }
                        : flag.severity === 'warning'
                          ? {
                              border:
                                'border-l-amber-500 border-amber-200/70 dark:border-amber-500/25',
                              bg: 'bg-amber-50/40 dark:bg-amber-500/5',
                              tag: 'text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20',
                              Icon: AlertTriangle,
                              label: 'Warning'
                            }
                          : {
                              border: 'border-l-sky-500 border-slate-200 dark:border-slate-800',
                              bg: 'bg-slate-50/60 dark:bg-slate-800/40',
                              tag: 'text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-500/20',
                              Icon: Eye,
                              label: 'Watch'
                            };
                    const SevIcon = sev.Icon;
                    return (
                      <div
                        key={`${flag.title}-${idx}`}
                        className={`rounded-xl border border-l-4 ${sev.border} ${sev.bg} p-3`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold text-xs sm:text-[13px] text-slate-900 dark:text-white">
                            <SevIcon className="w-3.5 h-3.5 shrink-0 text-slate-600 dark:text-slate-300" />
                            <span>{flag.title}</span>
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${sev.tag}`}
                          >
                            {sev.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                          {flag.detail}
                        </p>
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Impact:
                          </span>{' '}
                          {flag.impact}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Strengths */}
            {report.strengths && report.strengths.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>What&apos;s Working Well</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {report.strengths.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Prioritized Action Plan */}
            {report.actionPlan && report.actionPlan.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 mb-2.5 flex items-center gap-1.5">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>How to Strengthen Readiness</span>
                </h3>
                <ol className="space-y-2.5">
                  {report.actionPlan.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-900 dark:bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {step.priority || idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {step.title}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {step.action}
                        </p>
                        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                          Expected effect: {step.expectedImpact}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Quick Bridge to Q&A when in compact tab mode */}
            {!isExpanded && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('qa');
                  setTimeout(() => qaInputRef.current?.focus(), 60);
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Have a question about these findings? Ask in plain English
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center space-y-2.5">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Generate a plain-English narrative summary of your retirement readiness, risks, and
              action steps.
            </p>
            <button
              type="button"
              onClick={fetchNarrative}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate Narrative Briefing
            </button>
          </div>
        )}
      </div>
    );

    const renderQaPanel = () => (
      <div className="flex flex-col h-full min-h-0 bg-slate-50/60 dark:bg-slate-950/40">
        {/* Sub-header for expanded side-by-side mode or clear button */}
        <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
              Plain-English Plan Q&amp;A (Live Numbers)
            </span>
          </div>
          {qaMessages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQaMessages([]);
                setQaError(null);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              title="Clear conversation"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Scrollable Message List */}
        <div ref={qaScrollRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {qaMessages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Ask anything about your retirement readiness, cash flow shortfalls, taxes, CPP/OAS
                timing, or how to retire earlier. Pick a starter question or type your own below:
              </p>
              <div className="space-y-2">
                {activeSuggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAskingQa || isBlankProfile}
                    onClick={() => handleAskQuestion(q)}
                    className="w-full text-left px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-500/60 hover:bg-emerald-50/40 dark:hover:bg-emerald-500/10 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors flex items-start justify-between gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="leading-snug">{q}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {qaMessages.map((msg, idx) => {
                const isLatestAssistant = msg.role === 'model' && idx === qaMessages.length - 1;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200 shadow-xs'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {isLatestAssistant &&
                      msg.followUpQuestions &&
                      msg.followUpQuestions.length > 0 &&
                      !isAskingQa && (
                        <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                          {msg.followUpQuestions.map((followUp, fIdx) => (
                            <button
                              key={fIdx}
                              type="button"
                              onClick={() => handleAskQuestion(followUp)}
                              className="text-left text-[11px] font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                            >
                              {followUp}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}

              {isAskingQa && (
                <div className="flex items-start">
                  <div className="rounded-xl px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                    <span>Checking your numbers and drafting an answer…</span>
                  </div>
                </div>
              )}
            </>
          )}

          {qaError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{qaError}</span>
            </div>
          )}
        </div>

        {/* Pinned Ask Input Form */}
        <form
          onSubmit={handleQaSubmit}
          className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
        >
          <input
            ref={qaInputRef}
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={
              isBlankProfile ? 'Enter profile details first…' : 'Ask anything in plain English…'
            }
            disabled={isAskingQa || isBlankProfile}
            aria-label="Ask a plain-English question about your retirement profile"
            className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isAskingQa || isBlankProfile || !questionInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    );

    return (
      <div
        role="dialog"
        aria-label="AI Narrative Insights & Plan Q&A"
        className={`fixed bottom-20 right-4 sm:right-5 z-50 flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-2xl shadow-slate-950/25 dark:shadow-black/60 overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200 transition-[width,height] ${
          isExpanded
            ? 'w-[calc(100vw-2rem)] sm:w-[min(94vw,1040px)] h-[min(84vh,760px)]'
            : 'w-[calc(100vw-2rem)] sm:w-[460px] md:w-[520px] h-[min(78vh,660px)]'
        }`}
      >
        {/* Popup Header */}
        <div className="px-4 py-3 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-2 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 text-emerald-300">
              <BookOpenText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white truncate">
                  AI Plan Insights &amp; Q&amp;A
                </h2>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${healthMeta.badge}`}
                >
                  <HealthIcon className="w-3 h-3" />
                  {healthMeta.label}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Plain-English briefing &amp; advisor for {digest.client.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {report && (
              <button
                type="button"
                onClick={handleCopyBriefing}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={copied ? 'Copied!' : 'Copy plain-text briefing'}
                aria-label="Copy plain-text briefing"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            )}

            {!isBlankProfile && (
              <button
                type="button"
                onClick={fetchNarrative}
                disabled={isLoadingNarrative}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                  isStale
                    ? 'text-amber-300 bg-amber-500/20 hover:bg-amber-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title={isStale ? 'Inputs changed — Refresh briefing' : 'Refresh briefing'}
                aria-label="Refresh narrative briefing"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingNarrative ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title={isExpanded ? 'Compact popup view' : 'Expand split-screen view'}
              aria-label={isExpanded ? 'Compact popup view' : 'Expand split-screen view'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Close insights popup"
              aria-label="Close AI Plan Insights popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs (shown when in compact mode or on smaller screens where side-by-side doesn't fit) */}
        <div
          className={`px-3 pt-2 pb-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 shrink-0 ${
            isExpanded ? 'lg:hidden' : ''
          }`}
        >
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90">
            <button
              type="button"
              onClick={() => setActiveTab('briefing')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'briefing'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <BookOpenText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Narrative Briefing</span>
              {isStale && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('qa');
                setTimeout(() => qaInputRef.current?.focus(), 60);
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'qa'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Ask Advisor</span>
              {qaMessages.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                  {Math.ceil(qaMessages.length / 2)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Popup Body */}
        {isExpanded ? (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12">
            <div
              className={`flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 lg:col-span-7 lg:border-r lg:border-slate-200/80 dark:lg:border-slate-800 ${
                activeTab === 'briefing' ? 'block' : 'hidden lg:block'
              }`}
            >
              {renderBriefingBody()}
            </div>
            <div
              className={`flex-1 min-h-0 lg:col-span-5 flex flex-col ${
                activeTab === 'qa' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {renderQaPanel()}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {activeTab === 'briefing' ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-4">{renderBriefingBody()}</div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col">{renderQaPanel()}</div>
            )}
          </div>
        )}
      </div>
    );
  });

ProfileNarrativeInsightsDrawer.displayName = 'ProfileNarrativeInsightsDrawer';
