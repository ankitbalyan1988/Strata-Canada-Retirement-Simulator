import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, X, Calculator, Scale, ShieldCheck, Pin } from 'lucide-react';

export interface KpiBreakdownRow {
  label: string;
  value: string;
}

export interface KpiFormulaTooltipProps {
  /** Short category badge displayed at the top of the popover */
  badge: string;
  /** Tooltip heading identifying the KPI */
  title: string;
  /** Primary calculation equation rendered in a formula block */
  formula: string;
  /** Brief plain-English summary of how the KPI is computed */
  explanation: string;
  /** Optional live inputs / intermediate terms from the current simulation */
  liveBreakdown?: KpiBreakdownRow[];
  /** Explicit list of CRA / Canadian tax assumptions governing this KPI */
  taxAssumptions: string[];
  /** Optional statutory or model footer reference */
  citation?: string;
  /** Accent color theme for the badge and icon highlight */
  accent?: 'emerald' | 'blue' | 'amber' | 'purple' | 'rose' | 'indigo' | 'slate';
  /** Trigger icon size */
  size?: 'xs' | 'sm';
  /** Optional wrapper classes */
  className?: string;
}

const BADGE_ACCENT_CLASSES: Record<NonNullable<KpiFormulaTooltipProps['accent']>, string> = {
  emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  blue: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  purple: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  rose: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  indigo: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
};

/**
 * Interactive portal-based KPI tooltip displaying the exact calculation formula,
 * live substituted values, and underlying Canadian CRA tax assumptions.
 * Supports smooth hover-into-popover, click-to-pin, keyboard Escape, and edge-aware positioning.
 */
export const KpiFormulaTooltip: React.FC<KpiFormulaTooltipProps> = React.memo(
  ({
    badge,
    title,
    formula,
    explanation,
    liveBreakdown,
    taxAssumptions,
    citation,
    accent = 'emerald',
    size = 'xs',
    className = ''
  }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isPinned, setIsPinned] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const closeTimerRef = useRef<number | null>(null);

    const [coords, setCoords] = useState<{
      top?: number;
      bottom?: number;
      left: number;
      arrowLeft: number;
      isBottom: boolean;
      width: number;
    }>({
      left: 0,
      arrowLeft: 180,
      isBottom: true,
      width: 360
    });

    const clearCloseTimer = useCallback(() => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    }, []);

    const updatePosition = useCallback(() => {
      if (!triggerRef.current) return;
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const tooltipWidth = Math.min(368, viewportWidth - 24);
      const estimatedHeight = popoverRef.current?.offsetHeight || 340;

      const spaceAbove = triggerRect.top;
      const spaceBelow = viewportHeight - triggerRect.bottom;
      const shouldShowBelow = spaceBelow >= estimatedHeight || spaceBelow >= spaceAbove;

      const idealLeft = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
      const clampedLeft = Math.max(12, Math.min(idealLeft, viewportWidth - tooltipWidth - 12));

      const arrowX = triggerRect.left + triggerRect.width / 2 - clampedLeft;
      const clampedArrowX = Math.max(18, Math.min(arrowX, tooltipWidth - 18));

      if (shouldShowBelow) {
        setCoords({
          top: Math.round(triggerRect.bottom + 9),
          left: Math.round(clampedLeft),
          arrowLeft: Math.round(clampedArrowX),
          isBottom: true,
          width: tooltipWidth
        });
      } else {
        setCoords({
          bottom: Math.round(viewportHeight - triggerRect.top + 9),
          left: Math.round(clampedLeft),
          arrowLeft: Math.round(clampedArrowX),
          isBottom: false,
          width: tooltipWidth
        });
      }
    }, []);

    const openTooltip = useCallback(() => {
      clearCloseTimer();
      updatePosition();
      setIsOpen(true);
    }, [clearCloseTimer, updatePosition]);

    const scheduleClose = useCallback(() => {
      if (isPinned) return;
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        setIsOpen(false);
      }, 150);
    }, [clearCloseTimer, isPinned]);

    const closeImmediately = useCallback(() => {
      clearCloseTimer();
      setIsPinned(false);
      setIsOpen(false);
    }, [clearCloseTimer]);

    useEffect(() => {
      return () => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
      };
    }, []);

    useEffect(() => {
      if (!isOpen) return;
      updatePosition();
      const rafId = requestAnimationFrame(updatePosition);

      const handleReposition = () => updatePosition();
      window.addEventListener('scroll', handleReposition, true);
      window.addEventListener('resize', handleReposition);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('scroll', handleReposition, true);
        window.removeEventListener('resize', handleReposition);
      };
    }, [isOpen, updatePosition]);

    useEffect(() => {
      if (!isOpen) return;

      const handlePointerDown = (e: MouseEvent | TouchEvent) => {
        const target = e.target as Node;
        if (
          triggerRef.current &&
          !triggerRef.current.contains(target) &&
          popoverRef.current &&
          !popoverRef.current.contains(target)
        ) {
          closeImmediately();
        }
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          closeImmediately();
          triggerRef.current?.focus();
        }
      };

      document.addEventListener('mousedown', handlePointerDown);
      document.addEventListener('touchstart', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown);

      return () => {
        document.removeEventListener('mousedown', handlePointerDown);
        document.removeEventListener('touchstart', handlePointerDown);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen, closeImmediately]);

    const iconSizeClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';

    return (
      <span
        className={`relative inline-flex items-center align-middle ${className}`}
        onMouseEnter={openTooltip}
        onMouseLeave={scheduleClose}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen && isPinned) {
              closeImmediately();
            } else {
              clearCloseTimer();
              updatePosition();
              setIsPinned(true);
              setIsOpen(true);
            }
          }}
          onFocus={openTooltip}
          onBlur={(e) => {
            const nextFocused = e.relatedTarget as Node | null;
            if (!isPinned && (!popoverRef.current || !popoverRef.current.contains(nextFocused))) {
              scheduleClose();
            }
          }}
          aria-label={`Calculation formula and tax assumptions for ${title}`}
          aria-expanded={isOpen}
          title="Inspect formula & CRA tax assumptions (click to pin)"
          className={`inline-flex items-center justify-center p-0.5 rounded-full transition-all cursor-help select-none focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40 ${
            isOpen
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-300/70 dark:ring-emerald-700/70'
              : 'text-slate-400 hover:text-emerald-600 dark:text-slate-500 dark:hover:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40'
          }`}
        >
          <Info className={iconSizeClass} />
        </button>

        {isOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label={`${title} formula and tax assumptions`}
              className="fixed z-[9999] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/90 shadow-2xl text-left pointer-events-auto select-text animate-in fade-in zoom-in-95 duration-150 max-h-[82vh] overflow-y-auto scrollbar-thin"
              style={{
                width: `${coords.width}px`,
                left: `${coords.left}px`,
                ...(coords.isBottom ? { top: `${coords.top}px` } : { bottom: `${coords.bottom}px` })
              }}
              onMouseEnter={clearCloseTimer}
              onMouseLeave={scheduleClose}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Row */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${BADGE_ACCENT_CLASSES[accent]}`}
                  >
                    {badge}
                  </span>
                  {isPinned && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                      <Pin className="w-2.5 h-2.5" />
                      Pinned
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={closeImmediately}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                  aria-label="Close formula tooltip"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Title & Summary */}
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 leading-snug mb-1">
                {title}
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mb-2.5">
                {explanation}
              </p>

              {/* Calculation Formula Block */}
              <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-2.5 mb-2.5">
                <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                  <Calculator className="w-3 h-3 shrink-0" />
                  <span>Calculation Formula</span>
                </div>
                <div className="font-mono text-[10.5px] leading-relaxed text-slate-100 break-words">
                  {formula}
                </div>
              </div>

              {/* Live Substituted Inputs Breakdown */}
              {liveBreakdown && liveBreakdown.length > 0 && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-2.5 mb-2.5">
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Active Model Inputs
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {liveBreakdown.map((item) => (
                      <div key={item.label} className="flex items-baseline justify-between gap-1 text-[10.5px]">
                        <span className="text-slate-500 dark:text-slate-400 truncate">{item.label}:</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Underlying Canadian Tax Assumptions */}
              <div className="rounded-xl bg-emerald-50/50 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/40 p-2.5 mb-2">
                <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1.5">
                  <Scale className="w-3 h-3 shrink-0" />
                  <span>Underlying Tax Assumptions</span>
                </div>
                <ul className="space-y-1 text-[10.5px] text-slate-700 dark:text-slate-300 leading-snug">
                  {taxAssumptions.map((assumption, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold leading-snug">•</span>
                      <span>{assumption}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Footer Citation */}
              {citation && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[9.5px] text-slate-400 dark:text-slate-500 font-mono">
                  <span className="truncate">{citation}</span>
                  <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                </div>
              )}

              {/* Pointer Arrow */}
              {coords.isBottom ? (
                <div
                  className="absolute -top-1.5 w-3 h-3 -translate-x-1/2 rotate-45 bg-white dark:bg-slate-900 border-l border-t border-slate-200 dark:border-slate-700/90 pointer-events-none"
                  style={{ left: `${coords.arrowLeft}px` }}
                />
              ) : (
                <div
                  className="absolute -bottom-1.5 w-3 h-3 -translate-x-1/2 rotate-45 bg-white dark:bg-slate-900 border-r border-b border-slate-200 dark:border-slate-700/90 pointer-events-none"
                  style={{ left: `${coords.arrowLeft}px` }}
                />
              )}
            </div>,
            document.body
          )}
      </span>
    );
  }
);

KpiFormulaTooltip.displayName = 'KpiFormulaTooltip';
