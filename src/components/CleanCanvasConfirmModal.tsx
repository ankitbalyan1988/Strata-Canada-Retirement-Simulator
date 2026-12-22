import React, { useState, useEffect } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export const CleanCanvasConfirmModal: React.FC = () => {
  const setIsCleanCanvasConfirmModalOpen = useSimulationStore(
    (state) => state.setIsCleanCanvasConfirmModalOpen
  );
  const resetToBlankCanvas = useSimulationStore((state) => state.resetToBlankCanvas);

  const [hasAcknowledged, setHasAcknowledged] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCleanCanvasConfirmModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setIsCleanCanvasConfirmModalOpen]);

  const handleConfirmReset = () => {
    if (!hasAcknowledged) return;
    resetToBlankCanvas();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clean-canvas-confirm-title"
      aria-describedby="clean-canvas-confirm-description"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={() => setIsCleanCanvasConfirmModalOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="clean-canvas-confirm-title"
                className="text-base font-bold text-slate-900 dark:text-white leading-snug"
              >
                Reset Everything &amp; Start Fresh?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                This action cannot be undone.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCleanCanvasConfirmModalOpen(false)}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div id="clean-canvas-confirm-description" className="px-6 py-5 flex flex-col gap-4">
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            Proceeding with <strong className="font-semibold text-slate-900 dark:text-white">Clean Canvas ($0)</strong> will permanently erase all of your current retirement plan data and relaunch the <strong className="font-semibold text-slate-900 dark:text-white">Guided Setup Wizard</strong> so you can build a fresh plan from scratch.
          </p>

          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 pl-4 list-disc">
            <li>Resets all household profiles, incomes, investment balances, real estate, debts, and life events to $0.</li>
            <li>Permanently deletes your saved scenario snapshots and local browser auto-save data.</li>
            <li>Immediately opens the full-screen Guided Setup Wizard on a blank canvas.</li>
          </ul>

          {/* Required Acknowledgment Checkbox */}
          <label className="mt-1 flex items-start gap-3 p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasAcknowledged}
              onChange={(e) => setHasAcknowledged(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-rose-300 dark:border-rose-700 text-rose-600 focus:ring-2 focus:ring-rose-500/40 cursor-pointer shrink-0 accent-rose-600"
            />
            <span className="text-xs font-semibold text-rose-950 dark:text-rose-200 leading-relaxed">
              I understand that all current plan data and saved snapshots will be permanently deleted and the Guided Setup Wizard will relaunch.
            </span>
          </label>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setIsCleanCanvasConfirmModalOpen(false)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirmReset}
            disabled={!hasAcknowledged}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:bg-rose-300 dark:disabled:bg-rose-950/80 disabled:text-white/70 dark:disabled:text-rose-400/50 disabled:cursor-not-allowed transition shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Erase Data &amp; Relaunch Setup Wizard</span>
          </button>
        </div>
      </div>
    </div>
  );
};
