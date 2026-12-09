import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowDown,
  ArrowUp,
  AlertTriangle,
  CheckCircle2,
  Layers,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { CashflowBufferAccount } from '../../types/retirement';
import {
  DEFAULT_CASHFLOW_BUFFER_ORDER,
  resolveCashflowBufferOrder
} from '../../utils/engine/calculateLifeEvents';
import { InputTabProps, useInputTabDispatch } from './inputTabHelpers';

const ALL_BUFFER_ACCOUNTS: CashflowBufferAccount[] = ['nonReg', 'tfsa', 'rrsp'];

const BUFFER_ACCOUNT_META: Record<
  CashflowBufferAccount,
  {
    name: string;
    shortName: string;
    taxNote: string;
    badgeClass: string;
    accentBorder: string;
  }
> = {
  nonReg: {
    name: 'Non-Registered / Taxable',
    shortName: 'Non-Reg',
    taxNote: 'Most liquid — capital gains only on realized growth; preserves registered tax shelters.',
    badgeClass: 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300',
    accentBorder: 'border-purple-200 dark:border-purple-800/70'
  },
  tfsa: {
    name: 'TFSA (Tax-Free Savings)',
    shortName: 'TFSA',
    taxNote: '100% tax-free withdrawal — zero CRA tax impact and contribution room resets next Jan 1.',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
    accentBorder: 'border-emerald-200 dark:border-emerald-800/70'
  },
  rrsp: {
    name: 'RRSP / RRIF (Registered)',
    shortName: 'RRSP',
    taxNote: 'Last resort — fully taxable at your marginal CRA rate and permanently consumes RRSP room.',
    badgeClass: 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300',
    accentBorder: 'border-blue-200 dark:border-blue-800/70'
  }
};

export const DrawdownStrategyTab: React.FC<InputTabProps> = React.memo(({ externalInputs, externalOnChange }) => {
  const { updateField } = useInputTabDispatch(externalOnChange);

  const storeSlice = useSimulationStore(
    useShallow((state) => ({
      maritalStatus: state.inputs.maritalStatus,
      drawdownStrategy: state.inputs.drawdownStrategy,
      cashflowDeficitBufferOrder: state.inputs.cashflowDeficitBufferOrder,
      nonRegBalance: state.inputs.nonRegBalance,
      tfsaBalance: state.inputs.tfsaBalance,
      rrspBalance: state.inputs.rrspBalance,
      spouse: state.inputs.spouse
    }))
  );

  const isMarried = (externalInputs ? externalInputs.maritalStatus : storeSlice.maritalStatus) === 'married';
  const drawdownStrategy = externalInputs ? externalInputs.drawdownStrategy : storeSlice.drawdownStrategy;
  const rawBufferOrder = externalInputs
    ? externalInputs.cashflowDeficitBufferOrder
    : storeSlice.cashflowDeficitBufferOrder;
  const activeBufferOrder = resolveCashflowBufferOrder(rawBufferOrder);

  const spouse = externalInputs ? externalInputs.spouse : storeSlice.spouse;
  const balancesByAccount: Record<CashflowBufferAccount, number> = {
    nonReg:
      (externalInputs ? externalInputs.nonRegBalance : storeSlice.nonRegBalance || 0) +
      (isMarried && spouse ? spouse.nonRegBalance || 0 : 0),
    tfsa:
      (externalInputs ? externalInputs.tfsaBalance : storeSlice.tfsaBalance || 0) +
      (isMarried && spouse ? spouse.tfsaBalance || 0 : 0),
    rrsp:
      (externalInputs ? externalInputs.rrspBalance : storeSlice.rrspBalance || 0) +
      (isMarried && spouse ? spouse.rrspBalance || 0 : 0)
  };

  const disabledAccounts = ALL_BUFFER_ACCOUNTS.filter((acc) => !activeBufferOrder.includes(acc));
  const orderedList: CashflowBufferAccount[] = [...activeBufferOrder, ...disabledAccounts];

  const handleToggleAccount = (account: CashflowBufferAccount) => {
    const isEnabled = activeBufferOrder.includes(account);
    const nextOrder = isEnabled
      ? activeBufferOrder.filter((a) => a !== account)
      : [...activeBufferOrder, account];
    updateField('cashflowDeficitBufferOrder', nextOrder);
  };

  const handleMoveAccount = (account: CashflowBufferAccount, direction: 'up' | 'down') => {
    const idx = activeBufferOrder.indexOf(account);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= activeBufferOrder.length) return;
    const nextOrder = [...activeBufferOrder];
    const tmp = nextOrder[idx];
    nextOrder[idx] = nextOrder[swapIdx];
    nextOrder[swapIdx] = tmp;
    updateField('cashflowDeficitBufferOrder', nextOrder);
  };

  const applyPreset = (preset: CashflowBufferAccount[]) => {
    updateField('cashflowDeficitBufferOrder', [...preset]);
  };

  const isPresetMatch = (preset: CashflowBufferAccount[]) =>
    activeBufferOrder.length === preset.length &&
    preset.every((acc, i) => activeBufferOrder[i] === acc);

  const formatCur = (val: number) => `$${Math.round(val).toLocaleString()}`;

  return (
    <div className="flex flex-col gap-6">
      {/* Section 1: Post-Retirement Drawdown Sequencing */}
      <div className="flex flex-col gap-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">Post-Retirement Drawdown Sequencing</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose how {isMarried ? 'household' : 'personal'} assets are liquidated to minimize Canadian taxes
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            onClick={() => updateField('drawdownStrategy', 'tax_efficient')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'tax_efficient'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">1. Tax-Efficient Classic</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                Recommended
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-indigo-700 dark:text-indigo-400">Non-Reg first → RRSP/RRIF second → TFSA last.</span>
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'rrsp_meltdown')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'rrsp_meltdown'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">2. RRSP Meltdown</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                Bracket Smoothing
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-blue-700 dark:text-blue-400">Early RRSP draws before age 71 to fill lower tax brackets.</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Calculates optimal break-even age to prevent OAS clawbacks & estate taxes.</span>
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'proportional')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'proportional'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">3. Proportional (Pro-Rata)</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Balanced
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Withdraws evenly across accounts based on asset weighting.
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'tfsa_first')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'tfsa_first'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">4. TFSA First</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300">
                Zero-Tax Early
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Depletes TFSA first to achieve zero tax early in retirement.
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'minimize_overall_tax')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'minimize_overall_tax'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">5. Minimize Overall Tax</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                Lifetime Optimizer
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">Equalizes taxable income across all career & retirement brackets.</span>
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'maximize_govt_pensions')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'maximize_govt_pensions'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">6. Maximize Govt Pensions</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300">
                CPP/OAS Maximizer
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-cyan-700 dark:text-cyan-400">Bridges with portfolio to Age 70 for +42% permanent indexed benefits.</span>
            </p>
          </div>

          <div
            onClick={() => updateField('drawdownStrategy', 'minimize_post_retirement_tax')}
            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col gap-2 ${
              drawdownStrategy === 'minimize_post_retirement_tax'
                ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">7. Minimize Post-Retirement Tax</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300">
                Decumulation Focus
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-purple-700 dark:text-purple-400">Keeps withdrawals strictly within BPA & lowest brackets; rest tax-free.</span>
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Cash Flow Shortfall Buffer Account Waterfall */}
      <div
        id="cashflow-buffer-order-section"
        className="rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/35 dark:bg-amber-950/15 p-4 sm:p-5 flex flex-col gap-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-amber-200/60 dark:border-amber-800/40 pb-3">
          <div className="flex items-start gap-2.5">
            <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-700/60 shrink-0 mt-0.5">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                Cash Flow Shortfall Buffer Accounts (Depletion Waterfall)
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                Whenever annual cash flow goes negative at any life stage (career drop, rising expenses, life shocks, or retirement deficit), Strata automatically depletes your selected accounts in exact priority order below. Every draw is reflected across all ledgers.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Canadian Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
            Quick Presets:
          </span>
          <button
            type="button"
            onClick={() => applyPreset(DEFAULT_CASHFLOW_BUFFER_ORDER)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              isPresetMatch(['nonReg', 'tfsa', 'rrsp'])
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
            }`}
          >
            Tax-Smart (Non-Reg → TFSA → RRSP)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(['nonReg', 'tfsa'])}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              isPresetMatch(['nonReg', 'tfsa'])
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
            }`}
          >
            Protect RRSP (Non-Reg → TFSA Only)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(['tfsa', 'nonReg', 'rrsp'])}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              isPresetMatch(['tfsa', 'nonReg', 'rrsp'])
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
            }`}
          >
            TFSA First (TFSA → Non-Reg → RRSP)
          </button>
        </div>

        {/* Ordered Buffer Account Cards */}
        <div className="flex flex-col gap-2.5">
          {orderedList.map((account) => {
            const meta = BUFFER_ACCOUNT_META[account];
            const priorityIdx = activeBufferOrder.indexOf(account);
            const isEnabled = priorityIdx !== -1;
            const balance = balancesByAccount[account];

            return (
              <div
                key={account}
                className={`rounded-xl border p-3.5 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isEnabled
                    ? `bg-white dark:bg-slate-900 ${meta.accentBorder} shadow-2xs`
                    : 'bg-slate-50/80 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {/* Priority Rank Badge or Off State */}
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                      isEnabled
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isEnabled ? `#${priorityIdx + 1}` : 'Off'}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                        {meta.name}
                      </span>
                      <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${meta.badgeClass}`}>
                        Current: {formatCur(balance)}
                      </span>
                      {!isEnabled && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Protected (Not Tapped)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {meta.taxNote}
                    </p>
                  </div>
                </div>

                {/* Reorder + Toggle Controls */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {isEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMoveAccount(account, 'up')}
                        disabled={priorityIdx === 0}
                        aria-label={`Move ${meta.name} higher in priority`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveAccount(account, 'down')}
                        disabled={priorityIdx === activeBufferOrder.length - 1}
                        aria-label={`Move ${meta.name} lower in priority`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleAccount(account)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer inline-flex items-center gap-1 ${
                      isEnabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {isEnabled ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Active Buffer</span>
                      </>
                    ) : (
                      <span>Enable Buffer</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Waterfall Preview Strip */}
        <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 flex-wrap">
            {activeBufferOrder.length > 0 ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-200">Active Deficit Cascade:</span>
                {activeBufferOrder.map((acc, idx) => (
                  <React.Fragment key={acc}>
                    <span className="font-mono font-bold text-slate-900 dark:text-white px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {idx + 1}. {BUFFER_ACCOUNT_META[acc].shortName}
                    </span>
                    <span className="text-slate-400">→</span>
                  </React.Fragment>
                ))}
                <span className="font-semibold text-rose-600 dark:text-rose-400">Unfunded Shortfall</span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="font-semibold text-rose-700 dark:text-rose-300">
                  No buffer accounts enabled — all cash flow deficits will remain unfunded shortfalls.
                </span>
              </>
            )}
          </div>
          {activeBufferOrder.includes('rrsp') && (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-700 dark:text-amber-300 font-medium">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>Early RRSP draws automatically gross up for CRA marginal tax</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

DrawdownStrategyTab.displayName = 'DrawdownStrategyTab';
