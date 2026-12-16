import React from 'react';
import { ArrowRight, Keyboard } from 'lucide-react';
import type { GuideHorizontalTab, GuideMode } from './types';

export interface GuideContentRendererProps {
  tab: GuideHorizontalTab;
  mode: GuideMode;
  isMac: boolean;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
}

export const GuideContentRenderer: React.FC<GuideContentRendererProps> = ({
  tab,
  mode,
  isMac,
  isFocusMode,
  onToggleFocusMode
}) => {
  if (mode === 'help') {
    const { help } = tab;
    return (
      <div className="space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {/* Lead Summary & Philosophy */}
        <section className="space-y-3">
          <p className="text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed max-w-3xl">
            {help.summary}
          </p>
          <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            {help.philosophyOrPurpose}
          </p>
        </section>

        {/* Key Features & What You See */}
        {help.features.length > 0 && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              What’s Inside This Section
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
              {help.features.map((feat, idx) => (
                <div key={idx} className="space-y-1">
                  <h4 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                    {feat.title}
                  </h4>
                  <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* How Inputs Dynamically Change the Ledgers */}
        {help.dynamicFlows && help.dynamicFlows.length > 0 && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                How Inputs Dynamically Change the Ledgers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trace how changing an assumption propagates through the engine and updates downstream tables and charts.
              </p>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3.5 font-semibold w-[26%]">Input / Change</th>
                      <th className="py-2.5 px-3.5 font-semibold w-[37%]">Engine Mechanism</th>
                      <th className="py-2.5 px-3.5 font-semibold w-[37%]">Visible Ledger &amp; Chart Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                    {help.dynamicFlows.map((flow, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-3.5 align-top font-semibold text-slate-900 dark:text-slate-100">
                          {flow.input}
                        </td>
                        <td className="py-3 px-3.5 align-top text-slate-600 dark:text-slate-300 leading-relaxed">
                          {flow.mechanism}
                        </td>
                        <td className="py-3 px-3.5 align-top text-slate-600 dark:text-slate-300 leading-relaxed">
                          {flow.ledgerImpact}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Deep-Dive Calculation Models (e.g., Monte Carlo) */}
        {help.models && help.models.length > 0 && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-5">
            {help.models.map((model, idx) => (
              <div key={idx} className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                    Calculation Model: {model.name}
                  </h3>
                  <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
                    {model.summary}
                  </p>
                </div>
                <ol className="space-y-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
                  {model.steps.map((step, sIdx) => (
                    <li key={sIdx} className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        )}

        {/* Exact Formulas */}
        {help.formulas && help.formulas.length > 0 && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Key Formulas &amp; Mathematical Rules
            </h3>
            <div className="space-y-3">
              {help.formulas.map((f, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {f.label}
                  </div>
                  <div className="font-mono tabular-nums text-xs text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900/90 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 overflow-x-auto">
                    {f.formula}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {f.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Interactive Keyboard Shortcuts Cheat Sheet (for Shortcuts & Focus Mode tab) */}
        {help.showKeyboardCheatSheet && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                  Interactive Keyboard Shortcuts Reference
                </h3>
              </div>
              <button
                type="button"
                onClick={onToggleFocusMode}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isFocusMode
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                }`}
              >
                {isFocusMode ? 'Focus Mode Active (Turn Off)' : 'Try Focus Mode Now'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/60 dark:bg-slate-800/30 text-xs">
              <div className="space-y-2">
                <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1 border-b border-slate-200/80 dark:border-slate-700/80">
                  Focus Mode (Arrow Navigation)
                </div>
                {[
                  ['Toggle Focus Mode', `F  /  ${isMac ? '⌘⇧F' : 'Ctrl+Shift+F'}`],
                  ['Switch horizontal tabs / left & right', '←  →'],
                  ['Move across input controls', '↑  ↓'],
                  ['Switch tabs or views from inside inputs', 'Alt + Arrows'],
                  ['Return to tab bar or exit Focus Mode', 'Esc']
                ].map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-1">
                    <span className="text-slate-600 dark:text-slate-300">{label}</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-[11px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>

              <div className="space-y-2 md:border-l md:border-slate-200/80 md:dark:border-slate-800 md:pl-6">
                <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1 border-b border-slate-200/80 dark:border-slate-700/80">
                  Global Quick Shortcuts
                </div>
                {[
                  ['Command Palette', `${isMac ? '⌘K' : 'Ctrl+K'}  /  /`],
                  ['Jump to Dashboard Tabs', isMac ? '⌘1 – ⌘6' : 'Ctrl+1 – 6'],
                  ['Profile & Plan Inputs', isMac ? '⌘I' : 'Ctrl+I'],
                  ['Estate / Expat / CRA Guide', isMac ? '⌘⇧E · X · R' : 'Ctrl+Shift+E · X · R'],
                  ['Theme / History / Help Guide', isMac ? '⌘J · ⌘H · ?' : 'Ctrl+J · Ctrl+H · ?']
                ].map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-1">
                    <span className="text-slate-600 dark:text-slate-300">{label}</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-[11px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Verification & Practical Tips */}
        {help.verificationTips && help.verificationTips.length > 0 && (
          <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Verification &amp; Audit Notes
            </h3>
            <ul className="space-y-2 list-disc pl-5 text-[13px] text-slate-600 dark:text-slate-400">
              {help.verificationTips.map((tip, idx) => (
                <li key={idx} className="leading-relaxed">
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // TECH GUIDE MODE
  // =========================================================================
  const { tech } = tab;
  return (
    <div className="space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      {/* Architecture Summary */}
      <section className="space-y-3">
        <p className="text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed max-w-3xl">
          {tech.summary}
        </p>
        <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {tech.architectureOverview}
        </p>
      </section>

      {/* Core Functions & Exact Input Signatures Table */}
      {tech.functions.length > 0 && (
        <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Engine Functions &amp; Input Signatures
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Exact exported TypeScript routines, parameter lists, and return structures powering this section.
            </p>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3.5 font-semibold w-[24%]">Function &amp; Module</th>
                    <th className="py-2.5 px-3.5 font-semibold w-[36%]">Input Parameters</th>
                    <th className="py-2.5 px-3.5 font-semibold w-[40%]">Output / Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {tech.functions.map((fn, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-3.5 align-top">
                        <div className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 break-words">
                          {fn.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 break-all">
                          {fn.location}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 align-top font-mono text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {fn.inputs}
                      </td>
                      <td className="py-3 px-3.5 align-top text-slate-600 dark:text-slate-300 leading-relaxed">
                        {fn.output}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Backend API Endpoints (if applicable for this tab) */}
      {tech.endpoints && tech.endpoints.length > 0 && (
        <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            Express Backend API Endpoints (server.ts)
          </h3>
          <div className="space-y-3">
            {tech.endpoints.map((ep, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{ep.method}</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{ep.path}</span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Payload: </span>
                  <code className="font-mono text-[11.5px] text-indigo-700 dark:text-indigo-300">{ep.payload}</code>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ep.behavior}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Frontend Components & File Map */}
      {tech.components.length > 0 && (
        <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            UI Components &amp; Module Ownership
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {tech.components.map((comp, idx) => (
              <div key={idx} className="space-y-1">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                  {comp.name}
                </div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                  {comp.path}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                  {comp.role}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Zustand Store Bindings */}
      {tech.storeBindings && tech.storeBindings.length > 0 && (
        <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            Store State &amp; Persistence Bindings
          </h3>
          <ul className="space-y-2 list-disc pl-5 text-xs text-slate-600 dark:text-slate-300">
            {tech.storeBindings.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Engineering Invariants & Guarantees */}
      {tech.invariants && tech.invariants.length > 0 && (
        <section className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            Engineering Invariants &amp; Edge-Case Guarantees
          </h3>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {tech.invariants.map((inv, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{inv}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
