import {
  SlidersHorizontal,
  User,
  Receipt,
  Sparkles,
  PiggyBank,
  Home,
  CreditCard,
  Heart,
  Landmark,
  TrendingUp,
  ArrowRightLeft,
  Globe,
  Scale,
  FileSpreadsheet,
  MessageSquare,
  Keyboard,
  Users,
  ShieldCheck,
  Plane
} from 'lucide-react';
import type { GuideVerticalSection } from './types';

export const INPUTS_AND_MODULES_SECTIONS: GuideVerticalSection[] = [
  // =========================================================================
  // VERTICAL 2: PROFILE & PLAN INPUTS (11 HORIZONTAL TABS — 1:1 MIRROR)
  // =========================================================================
  {
    id: 'inputs',
    helpLabel: 'Profile & Plan Inputs',
    techLabel: 'Profile & Plan Inputs',
    subtitleHelp: '11 guided input sections',
    subtitleTech: '11 form modules & validators',
    icon: SlidersHorizontal,
    appView: 'inputs',
    tabs: [
      // 2.1 Primary Profile
      {
        id: 'in_personal',
        label: 'Primary Profile',
        icon: User,
        keywords:
          'primary profile date of birth dob age automatic province marital status income growth retirement age life expectancy housing qualifier debt qualifier expat toggle',
        appTarget: { view: 'inputs', inputTab: 'personal' },
        help: {
          summary:
            'Defines who you are, where in Canada you pay tax, your exact Date of Birth, salary trajectory, target retirement age, and which conditional input tabs appear in your workflow.',
          philosophyOrPurpose:
            'Every calculation in Strata anchors on your Primary Profile. By entering your Date of Birth instead of a static integer age, Strata computes your exact completed age today, synchronizes calendar years across every ledger, and unlocks conditional planning tabs (Real Estate, Debts & Loans, Spouse Profile, Expat Relocation) only when relevant to your life.',
          features: [
            {
              title: 'Date of Birth → Automatic Age & Calendar Timeline',
              description:
                'Enter your Date of Birth once. Strata calculates your exact current age automatically and maps every simulation row to its real calendar year (e.g., 2026, 2027, …) stamped with the generation date.'
            },
            {
              title: 'Province / Territory Tax Selector',
              description:
                'Supports all 10 Canadian provinces and 3 territories—instantly switching progressive provincial brackets, Basic Personal Amounts, Quebec’s 16.5% federal abatement, Ontario Health Premium, land transfer tax, and estate probate schedules.'
            },
            {
              title: 'Income, Wage Growth & Conditional Module Qualifiers',
              description:
                'Set gross annual income, expected annual wage growth %, target retirement age, life expectancy, marital status (unlocks Spouse Profile & pension splitting), housing status (Own vs. Rent / Future Home), debt toggle, and Expat Exit toggle.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Change Date of Birth',
              mechanism: 'Recalculates currentAge immediately, adjusts total simulation years through lifeExpectancy, and aligns RRIF age-71/72 and CPP/OAS start calendar years.',
              ledgerImpact: 'Updates Age and Calendar Year columns across Simulation, Cash Flow, Account, Stress, Estate, and Expat ledgers.'
            },
            {
              input: 'Toggle Marital Status to Married / Common-Law',
              mechanism: 'Reveals the Spouse Profile tab, enables combined household cash-flow pooling, and activates CRA Age 65+ Eligible Pension Income Splitting.',
              ledgerImpact: 'Reduces household effective tax rate in retirement and enables CRA §70(6) spousal rollover in Estate Planning.'
            }
          ]
        },
        tech: {
          summary:
            'Implemented in PrimaryProfileTab.tsx and InputPanel.tsx, using dateOfBirth.ts helpers and conditional tab visibility flags in InputTabBar.tsx and Sidebar.tsx.',
          architectureOverview:
            'InputPanel coordinates the unified bottom stepper bar (Back, Step X of Y progress dots, Continue / View Plan Dashboard) and attaches a zero-render Zustand subscriber for continuous localStorage auto-save.',
          components: [
            { name: 'PrimaryProfileTab', path: 'src/components/InputTabs/PrimaryProfileTab.tsx', role: 'DOB picker, province selector, salary/growth fields, retirement/life expectancy sliders, and module qualifiers.' },
            { name: 'InputPanel & InputTabBar', path: 'src/components/InputPanel.tsx & src/components/Navigation/InputTabBar.tsx', role: 'Manages dynamic horizontal tab list, stepper progression, and auto-save persistence.' }
          ],
          functions: [
            {
              name: 'calculateAgeFromDob / normalizeDobFields',
              location: 'src/utils/dateOfBirth.ts',
              inputs: 'dob: string | undefined, referenceDate?: Date',
              output: 'Exact completed integer age (clamped 18–85) and synchronized RetirementInputs'
            },
            {
              name: 'getDobPickerBounds',
              location: 'src/utils/dateOfBirth.ts',
              inputs: 'referenceDate?: Date',
              output: '{ min: YYYY-MM-DD, max: YYYY-MM-DD } valid adult bounds'
            }
          ]
        }
      },

      // 2.2 Living Expenses
      {
        id: 'in_expenses',
        label: 'Living Expenses',
        icon: Receipt,
        keywords:
          'living expenses monthly estimator rent mortgage auto sync utilities credit card post retirement spending adjustment target income',
        appTarget: { view: 'inputs', inputTab: 'expenses' },
        help: {
          summary:
            'Builds your realistic monthly household budget—separating housing costs from core living expenses—and derives your inflation-adjusted retirement spending target.',
          philosophyOrPurpose:
            'Most households underestimate retirement spending or double-count mortgages after they are paid off. Strata cleanly separates housing payments (which end when your mortgage hits $0) from inflation-indexed lifestyle expenses.',
          features: [
            {
              title: 'Monthly Expense Estimator & Auto-Sync Housing',
              description:
                'Break down Rent/Mortgage, Utilities, Credit Card/Groceries, and Other Living Costs. When Auto-Sync Mortgage is enabled, your monthly mortgage payment from Real Estate stays synchronized automatically.'
            },
            {
              title: 'Post-Retirement Spending Adjustment',
              description:
                'Apply a percentage shift (e.g., -15% to -25% once commuting, payroll deductions, and childcare end—or +10% for travel-heavy retirement) to compute your Target Retirement Spending in today’s dollars.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Raise Target Retirement Spending by $10,000/yr',
              mechanism: 'Increases required post-tax retirement cash flow every year from retirementAge through lifeExpectancy (compounded by CPI inflation).',
              ledgerImpact: 'Increases required portfolio withdrawals, raises marginal tax & potential OAS clawback risk, and lowers Monte Carlo survival probability.'
            }
          ],
          formulas: [
            {
              label: 'Annual Inflated Living Target',
              formula: 'LivingTarget(t) = BaseAnnualSpendingToday × (1 + inflationRate)^elapsedYears × yearFraction',
              explanation: 'Year 1 scales by yearFraction; subsequent years inflate continuously from elapsedYears so Year 2 never leaps prematurely.'
            }
          ]
        },
        tech: {
          summary:
            'Built in LivingExpensesTab.tsx and MonthlyExpenseEstimator.tsx, feeding monthlyExpenses and targetRetirementSpendingToday directly into simulator.ts and fastSimulator.ts.',
          architectureOverview:
            'Living expenses exclude housing outflows computed by calculateMortgageAndHousingForYear() so double-counting never occurs when a mortgage amortizes to $0 or a home is purchased/sold mid-plan.',
          components: [
            { name: 'LivingExpensesTab', path: 'src/components/InputTabs/LivingExpensesTab.tsx', role: 'Wraps MonthlyExpenseEstimator and Target Retirement Spending controls.' },
            { name: 'MonthlyExpenseEstimator', path: 'src/components/MonthlyExpenseEstimator.tsx', role: 'Interactive monthly budget breakdown with mortgage auto-sync and post-retirement adjustment %.' }
          ],
          functions: [
            {
              name: 'calculateMonthlyMortgagePayment',
              location: 'src/utils/mortgage.ts',
              inputs: 're?: RealEstateInputs',
              output: 'number — synced Canadian semi-annual compounded monthly mortgage payment'
            }
          ]
        }
      },

      // 2.3 Life Events & Shocks
      {
        id: 'in_events',
        label: 'Life Events & Shocks',
        icon: Sparkles,
        keywords:
          'life events shocks inheritance resp tuition renovation vehicle purchase sabbatical layoff ei severance buffer waterfall order',
        appTarget: { view: 'inputs', inputTab: 'events' },
        help: {
          summary:
            'Schedule unlimited one-time or multi-year real-life events—windfalls (inheritances, bonuses), capital outflows (RESP/tuition, home renovations, vehicles), and temporary career shocks (sabbaticals, layoffs)—at exact ages.',
          philosophyOrPurpose:
            'Real lives are not linear spreadsheets. Life Events & Shocks lets you test how a $50,000 renovation at age 45, 4 years of university tuition, a 1-year sabbatical, or an expected inheritance alters your cash-flow buffer and long-term solvency.',
          features: [
            {
              title: 'Three Event Categories with Individual On/Off Toggles',
              description:
                '(1) Lump-Sum Inflows (tax-free inheritances or taxable bonuses/exits—surplus fills TFSA room first, then Non-Reg); (2) Discrete Cash Outflows (single-year or multi-year, nominal or inflation-indexed); and (3) Temporary Income Shocks (percentage salary reduction for Primary, Spouse, or Both with optional taxable EI/severance offset).'
            },
            {
              title: 'Customizable Cash-Flow Buffer Waterfall',
              description:
                'Choose the exact order Strata taps liquid accounts if an outflow or layoff creates a cash-flow deficit (default: Non-Registered → TFSA → RRSP last resort).'
            }
          ],
          dynamicFlows: [
            {
              input: 'Add a $40,000 Renovation at Age 45',
              mechanism: 'Deducts $40,000 (inflated if indexed) from Year-45 cash flow; pauses savings first, then taps liquid buffer accounts if still short.',
              ledgerImpact: 'Appears in Cash Flow Ledger outflows & Strategic Notes, Simulation Ledger milestone notes, and the exact account withdrawal row in Retirement Accounts.'
            }
          ]
        },
        tech: {
          summary:
            'Managed by LifeEventsTab.tsx and LifeEventsManager.tsx; evaluated annually by src/utils/engine/calculateLifeEvents.ts.',
          architectureOverview:
            'evaluateLifeEventsForYear() aggregates all active enabled events whose age window covers the current simulation age, adjusting earned income before tax calculation and routing net lump-sum surpluses or shortfalls into depositWindfallToAccounts() / fundLiquidCashDeficit().',
          components: [
            { name: 'LifeEventsTab & LifeEventsManager', path: 'src/components/InputTabs/LifeEventsTab.tsx & src/components/LifeEventsManager.tsx', role: 'Quick preset templates, custom event builder, per-event active toggle, and buffer waterfall order configurator.' }
          ],
          functions: [
            {
              name: 'evaluateLifeEventsForYear',
              location: 'src/utils/engine/calculateLifeEvents.ts',
              inputs: 'age, inputs, inflationFactor, isCouple, basePrimaryIncome, baseSpouseIncome',
              output: 'Active event income adjustments, taxable/tax-free windfalls, discrete outflows, and formatted year audit notes'
            },
            {
              name: 'depositWindfallToAccounts / fundLiquidCashDeficit',
              location: 'src/utils/engine/calculateLifeEvents.ts',
              inputs: 'amount, balances, bufferOrder, taxContext, yearFraction',
              output: 'Updates account balances and returns categorized inflows/buffer draws for penny-exact ledger tracking'
            },
            {
              name: 'resolveCashflowBufferOrder',
              location: 'src/utils/engine/calculateLifeEvents.ts',
              inputs: 'order?: CashflowBufferAccount[]',
              output: 'Validated 3-account drawdown priority array defaulting to [nonReg, tfsa, rrsp]'
            }
          ]
        }
      },

      // 2.4 Primary Accounts
      {
        id: 'in_accounts',
        label: 'Primary Accounts',
        icon: PiggyBank,
        keywords:
          'primary accounts rrsp tfsa fhsa non registered custom accounts gic employer match contribution allocation dynamic waterfall statutory limits',
        appTarget: { view: 'inputs', inputTab: 'accounts' },
        help: {
          summary:
            'Configure starting balances, annual contributions, Employer RRSP Matching, FHSA intent/rollover rules, Dynamic Waterfall vs. Fixed allocation, and unlimited Custom Non-Registered / GIC accounts.',
          philosophyOrPurpose:
            'Account location matters enormously in Canada because RRSPs defer tax, TFSAs eliminate tax and OAS clawback, FHSAs combine both for first-time buyers, and Non-Registered accounts incur annual yield tax drag.',
          features: [
            {
              title: 'CRA Statutory Room Enforcement',
              description:
                'Respects Canadian annual limits: RRSP (18% of earned income up to indexed CRA maximum), TFSA ($7,000/yr indexed), and FHSA ($8,000/yr up to $40,000 lifetime cap, with automatic tax-free rollover into RRSP at the 15-year participation limit if unused for a home).'
            },
            {
              title: 'Employer RRSP Match & Contribution Allocation Modes',
              description:
                'Configure employer matching by % of salary (with match rate %) or fixed annual dollar amount. Choose Fixed Dollar contributions or Dynamic Waterfall priority ordering (e.g., RRSP → TFSA → FHSA → Non-Reg) with optional custom caps.'
            },
            {
              title: 'Custom Non-Registered & GIC Accounts',
              description:
                'Track multiple separate taxable accounts (e.g., Margin ETFs, High-Interest Cash, Locked-In GICs with a target maturity year) each with its own balance, annual contribution, and expected return rate.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Add Employer 4% RRSP Match',
              mechanism: 'Deposits employer matching dollars directly into RRSP each working year (prorated by yearFraction in Year 1) without consuming personal after-tax cash flow.',
              ledgerImpact: 'Increases RRSP starting/closing balances and annotates Employer Match directly in the Retirement Accounts RRSP ledger.'
            }
          ]
        },
        tech: {
          summary:
            'Built in PrimaryAccountsTab.tsx and NonRegAccountsManager.tsx, driven by calculateContributionsForYear() and calculateEmployerRrspMatch().',
          architectureOverview:
            'Contribution limits, planned contributions, employer matches, and custom waterfall caps are prorated by yearFraction on Year 1 while preserving full annualized salary state for clean Year 2+ wage growth.',
          components: [
            { name: 'PrimaryAccountsTab', path: 'src/components/InputTabs/PrimaryAccountsTab.tsx', role: 'RRSP/TFSA/FHSA/Non-Reg balance & contribution controls, Employer Match setup, and Dynamic Waterfall editor.' },
            { name: 'NonRegAccountsManager', path: 'src/components/NonRegAccountsManager.tsx', role: 'CRUD manager for individual taxable accounts and maturity-tracked GICs.' }
          ],
          functions: [
            {
              name: 'calculateContributionsForYear',
              location: 'src/utils/engine/calculateContributions.ts',
              inputs: 'age, yearIndex, inputs, state, isPrimaryRetired, isSpouseRetired, inflationFactor, lifeEventIncomeAdj, yearFraction, baseCalendarYear, wageGrowthYears',
              output: 'Earned incomes, capped RRSP/TFSA/FHSA/Non-Reg contributions, employer match, and prorated working-year CRA tax'
            },
            {
              name: 'calculateEmployerRrspMatch',
              location: 'src/utils/employerMatch.ts',
              inputs: 'config: EmployerMatchConfig | undefined, annualSalary: number, employeeRrspContrib: number, yearFraction = 1',
              output: 'number — prorated annual employer RRSP match dollars'
            }
          ]
        }
      },

      // 2.5 Real Estate / Future Home
      {
        id: 'in_realestate',
        label: 'Real Estate / Future Home',
        icon: Home,
        keywords:
          'real estate future home purchase mortgage amortization land transfer tax cmhc property tax condo fees downsizing sale rental properties hbp fhsa',
        appTarget: { view: 'inputs', inputTab: 'realestate' },
        help: {
          summary:
            'Models existing homeownership, future Canadian home purchases (including Land Transfer Tax, legal/closing costs, FHSA & HBP funding), scheduled downsizing/home sales, and additional investment/rental properties.',
          philosophyOrPurpose:
            'Real estate is often the single largest line item on a Canadian household balance sheet—yet home equity is illiquid until sold. Strata models exact Canadian semi-annual mortgage compounding, closing friction, property taxes, condo fees, and Principal Residence Exemption (PRE) vs. taxable rental property capital gains.',
          features: [
            {
              title: 'Current Home or Future Purchase Modeling',
              description:
                'For existing homes, calculates remaining mortgage balance from start year, rate, and amortization term. For future purchases, lets you pick purchase age, down payment %, and funding waterfall (FHSA → RRSP HBP → TFSA → Non-Reg) alongside Canadian Land Transfer Tax (including Toronto municipal LTT and First-Time Buyer rebates).'
            },
            {
              title: 'Realtor-Grade Monthly Ownership Cost Card',
              description:
                'Estimates exact monthly mortgage, property taxes, and condo fees, syncing directly with Living Expenses when Auto-Sync is enabled.'
            },
            {
              title: 'Home Sale / Downsizing & Additional Investment Properties',
              description:
                'Schedule selling your primary residence at any target age (deducting realtor/legal selling costs and reinvesting tax-free PRE equity into your portfolio), and add unlimited rental/vacation properties with independent mortgages, rental income, and operating costs.'
            }
          ],
          formulas: [
            {
              label: 'Canadian Semi-Annual Mortgage Rate Conversion',
              formula: 'effectiveMonthlyRate = (1 + nominalAnnualRate / 2)^(1/6) − 1',
              explanation: 'Follows Canadian Bank Act semi-annual compounding rules for fixed-rate mortgages.'
            }
          ]
        },
        tech: {
          summary:
            'Implemented in RealEstateTab.tsx, RealtorHomeCostCard.tsx, and AdditionalPropertiesManager.tsx, backed by calculateMortgageAndHousing.ts, mortgage.ts, and canadianRealEstate.ts.',
          architectureOverview:
            'initializeMortgageAndHousingParams() precomputes baseline amortization schedules and baseCalendarYear. Each year, calculateMortgageAndHousingForYear() advances mortgage principal/interest over periodMonths = 12 × yearFraction, executes future purchase or sale cash flows, and tracks net home equity.',
          components: [
            { name: 'RealEstateTab & RealtorHomeCostCard', path: 'src/components/InputTabs/RealEstateTab.tsx & src/components/RealtorHomeCostCard.tsx', role: 'Primary/future home configuration and live Realtor-style monthly cost card.' },
            { name: 'AdditionalPropertiesManager', path: 'src/components/AdditionalPropertiesManager.tsx', role: 'Manages rental and secondary investment properties.' }
          ],
          functions: [
            {
              name: 'initializeMortgageAndHousingParams / calculateMortgageAndHousingForYear',
              location: 'src/utils/engine/calculateMortgageAndHousing.ts',
              inputs: 'inputs, isCouple, baseCalendarYear / age, yearIndex, state, balances, yearFraction, elapsedYears',
              output: 'Annual rent/mortgage outflow, property tax, condo fees, net rental cash flow, home purchase/sale events, and ending home equity'
            },
            {
              name: 'calculateCanadianLandTransferTax / calculateEstimatedCashNeededToBuy',
              location: 'src/utils/canadianRealEstate.ts',
              inputs: 'price, province, municipality, isFirstTimeHomeBuyer, downPayment, closingFees',
              output: 'Exact provincial + municipal LTT, rebates, and total cash required at closing'
            }
          ]
        }
      },

      // 2.6 Debts & Loans
      {
        id: 'in_debts',
        label: 'Debts & Loans',
        icon: CreditCard,
        keywords:
          'debts loans car loan student loan line of credit credit card amortization interest tax deductible early payoff comparison debt free',
        appTarget: { view: 'inputs', inputTab: 'debts' },
        help: {
          summary:
            'Tracks consumer debts, auto loans, student loans, lines of credit, or future planned loans—modeling monthly interest amortization, tax-deductible interest, and early-payoff interest savings.',
          philosophyOrPurpose:
            'High-interest consumer debt quietly competes with retirement savings. Modeling debts explicitly captures both the monthly cash-flow drag until payoff and the exact age you become Debt-Free.',
          features: [
            {
              title: 'Multi-Loan Amortization & Tax-Deductible Flag',
              description:
                'Add current or future-dated loans with balance, APR, and monthly payment. Interest on investment loans marked tax-deductible automatically reduces taxable income.'
            },
            {
              title: 'Early Payoff Savings Comparison',
              description:
                'Quantifies total lifetime interest paid and how many months/dollars can be saved by accelerating payments.'
            }
          ],
          dynamicFlows: [
            {
              input: 'Increase Monthly Debt Payment',
              mechanism: 'Accelerates principal reduction each month (including fractional month stepping in partial Year 1).',
              ledgerImpact: 'Pulls forward the Debt-Free milestone, frees up cash flow sooner for investment contributions, and lowers liabilities on the Net Worth Over Time Visualizer.'
            }
          ]
        },
        tech: {
          summary:
            'Managed by DebtsTab.tsx and DebtsManager.tsx, calculated by src/utils/debtCalculator.ts.',
          architectureOverview:
            'calculateDebtsForYear() advances each active loan month-by-month across Math.floor(12 * yearFraction) full months plus one fractional month step on partial first years so Year 1 debt service and ending balance remain exact.',
          components: [
            { name: 'DebtsTab & DebtsManager', path: 'src/components/InputTabs/DebtsTab.tsx & src/components/DebtsManager.tsx', role: 'Debt CRUD list, interest calculator, and early payoff comparison panel.' }
          ],
          functions: [
            {
              name: 'initializeDebtStates / calculateDebtsForYear',
              location: 'src/utils/debtCalculator.ts',
              inputs: 'debts, currentAge / debtStates, age, yearFraction = 1',
              output: '{ totalDebtPayment, totalInterestPaid, deductibleInterest, remainingDebtBalance, newlyPaidOffNames }'
            },
            {
              name: 'calculateEarlyPayoffComparison',
              location: 'src/utils/debtCalculator.ts',
              inputs: 'debts: DebtItem[], extraMonthlyPayment: number',
              output: 'Months saved and cumulative interest saved by accelerated payoff'
            }
          ]
        }
      },

      // 2.7 Spouse Profile
      {
        id: 'in_spouse',
        label: 'Spouse Profile',
        icon: Heart,
        keywords:
          'spouse profile couple married partner dob income accounts rrsp tfsa fhsa pension splitting age 65',
        appTarget: { view: 'inputs', inputTab: 'spouse' },
        help: {
          summary:
            'Configures your spouse or common-law partner’s Date of Birth, salary, retirement age, separate RRSP/TFSA/FHSA/Non-Reg accounts, and independent CPP/OAS timing—unlocking CRA Pension Income Splitting.',
          philosophyOrPurpose:
            'Canadian tax law taxes individuals, not couples jointly—except for eligible pension income splitting at age 65+. Modeling both partners separately captures exact dual progressive tax brackets, dual TFSA/RRSP contribution limits, dual OAS clawback thresholds (~$186k combined), and §70(6) spousal rollovers at death.',
          features: [
            {
              title: 'Independent Accounts, Age & Retirement Horizon',
              description:
                'Supports staggered retirement ages (e.g., Primary retires at 62 while Spouse works until 65) with separate tracking in the Retirement Accounts tab.'
            },
            {
              title: 'Automatic CRA Age 65+ Pension Income Splitting',
              description:
                'Once eligible RRIF/pension income begins at age 65+, Strata automatically splits up to 50% of eligible pension income between spouses to equalize marginal tax brackets and minimize combined OAS clawbacks.'
            }
          ]
        },
        tech: {
          summary:
            'Rendered conditionally when inputs.maritalStatus === "married" in SpouseProfileTab.tsx; processed across all engine modules via isCouple flags.',
          architectureOverview:
            'Every simulation sub-routine maintains parallel Primary (p*) and Spouse (s*) balances, taxable incomes, CPP/OAS benefits, and RRIF minimums, outputting distinct spouseRrsp / spouseTfsa / spouseFhsa / spouseNonReg roll-forwards in YearAccountLedgers.',
          components: [
            { name: 'SpouseProfileTab', path: 'src/components/InputTabs/SpouseProfileTab.tsx', role: 'Partner DOB, income, accounts, and CPP/OAS configuration.' }
          ],
          functions: [
            {
              name: 'calculateRetirementTaxesAndCashflow',
              location: 'src/utils/engine/calculatePensionsAndTaxes.ts',
              inputs: 'primaryTaxable, spouseTaxable, isCouple, eligiblePensionIncome, province, inflationFactor, ages, yearFraction',
              output: 'Optimizes up-to-50% CRA pension income split and returns combined household taxes and net OAS clawbacks'
            }
          ]
        }
      },

      // 2.8 CPP & OAS Pensions
      {
        id: 'in_pensions',
        label: 'CPP & OAS Pensions',
        icon: Landmark,
        keywords:
          'cpp oas pensions service canada statement of contributions dilution early 60 delay 70 clawback recovery tax age 75 boost',
        appTarget: { view: 'inputs', inputTab: 'pensions' },
        help: {
          summary:
            'Models Canada Pension Plan (CPP) and Old Age Security (OAS) benefits—supporting both % of maximum and direct Service Canada Statement estimates with early-retirement dilution and age 60–70 actuarial adjustments.',
          philosophyOrPurpose:
            'Deciding whether to claim CPP/OAS at 60, 65, or 70 is one of the highest-leverage financial choices Canadians make. Delaying CPP from 65 to 70 adds a guaranteed, CPI-indexed +42% lifetime boost, while delaying OAS adds +36%.',
          features: [
            {
              title: 'Two CPP Estimation Methods (Including Service Canada Statement)',
              description:
                'Estimate CPP either as a percentage of the 2025/2026 maximum OR enter your exact monthly age-65 estimate from your My Service Canada Account Statement of Contributions—automatically adjusting for missing contributory years if you retire before age 65 (after CRA’s 17% drop-out provision).'
            },
            {
              title: 'OAS Residency Rules, Clawback & Age-75 +10% Boost',
              description:
                'Scales OAS by eligible years in Canada (out of 40), applies the 0.6%/month delay bonus up to age 70 (+36%), triggers the permanent +10% statutory OAS increase at age 75, and calculates exact 15% OAS Recovery Tax (clawback) when net world income exceeds the indexed ~$93,208 threshold.'
            }
          ],
          formulas: [
            {
              label: 'CPP Actuarial Timing Factor (Age 60–70)',
              formula: 'Age < 65: 1 − (65 − StartAge) × 7.2%  (−36% at 60)  |  Age > 65: 1 + (StartAge − 65) × 8.4%  (+42% at 70)',
              explanation: 'Applied permanently to your base age-65 CPP entitlement and indexed annually to CPI.'
            },
            {
              label: 'OAS Recovery Tax (Clawback)',
              formula: 'Clawback = min(GrossOAS, max(0, 0.15 × (NetWorldIncome − IndexedThreshold)))',
              explanation: 'TFSA withdrawals are excluded from NetWorldIncome and never trigger OAS clawback.'
            }
          ]
        },
        tech: {
          summary:
            'Configured in PensionsTab.tsx and computed by src/utils/cppCalculator.ts, src/utils/canadianTax.ts, and src/utils/engine/calculatePensionsAndTaxes.ts.',
          architectureOverview:
            'calculateGovernmentPensionsForYear() runs on every year where primaryAge or spouseAge ≥ startAge, scaling Year 1 pensions by yearFraction and passing gross OAS into calculateProratedOasClawback().',
          components: [
            { name: 'PensionsTab', path: 'src/components/InputTabs/PensionsTab.tsx', role: 'CPP calculation mode switcher, Service Canada statement helper, start age sliders (60–70 / 65–70), and OAS years-in-Canada input.' }
          ],
          functions: [
            {
              name: 'calculatePersonCppAnnualBenefit / calculateAdjustedServiceCanadaCpp',
              location: 'src/utils/cppCalculator.ts',
              inputs: 'age, startAge, method, percentOfMax, serviceCanadaEst, retirementAge, currentAge, inflationFactor',
              output: 'Exact CPI-indexed annual CPP benefit reflecting timing factor and 39-year contributory dilution'
            },
            {
              name: 'calculateGovernmentPensionsForYear',
              location: 'src/utils/engine/calculatePensionsAndTaxes.ts',
              inputs: 'pAge, sAge, inputs, isCouple, inflationFactor, yearFraction = 1',
              output: 'GovernmentPensionsResult { pCpp, sCpp, pOasGross, sOasGross, totalCpp, totalOasGross }'
            }
          ]
        }
      },

      // 2.9 Returns & Inflation
      {
        id: 'in_market',
        label: 'Returns & Inflation',
        icon: TrendingUp,
        keywords:
          'returns inflation per account return rates pre retirement post retirement non reg yield tax drag cpi compounding',
        appTarget: { view: 'inputs', inputTab: 'market' },
        help: {
          summary:
            'Sets expected annual investment return rates—either portfolio-wide or individually per account (RRSP, TFSA, FHSA, Non-Reg) for both pre-retirement and post-retirement phases—plus Non-Registered yield tax drag and CPI inflation.',
          philosophyOrPurpose:
            'Holding high-growth equities inside a tax-free TFSA and conservative fixed income in an RRSP produces very different long-term outcomes than a single blended return. Per-account returns let you reflect your actual asset location.',
          features: [
            {
              title: 'Per-Account Pre- and Post-Retirement Return Rates',
              description:
                'Model a de-risked retirement glidepath automatically (e.g., 7.0% TFSA / 6.5% RRSP while working, stepping down to 5.5% / 5.0% in retirement).'
            },
            {
              title: 'Non-Registered Yield Tax Drag & CPI Inflation',
              description:
                'Applies annual tax friction (dividends, interest, realized distributions) against Non-Registered returns, while CPI Inflation indexes living expenses, tax brackets, CPP/OAS, and statutory contribution limits.'
            }
          ],
          formulas: [
            {
              label: 'Net Period Compounding Rate',
              formula: 'periodRate = (1 + (annualReturn − yieldTaxDrag))^yearFraction − 1',
              explanation: 'For full years (yearFraction = 1), equals annualReturn − yieldTaxDrag; for partial Year 1, compounds strictly for remaining days.'
            }
          ]
        },
        tech: {
          summary:
            'Configured in ReturnsInflationTab.tsx and executed inside calculateInvestmentReturnsForYear().',
          architectureOverview:
            'calculateInvestmentReturnsForYear() selects pre- or post-retirement rates per account, checks GIC maturity years against baseCalendarYear + yearIndex, overrides rates on Stress Test shock years without proration, and converts normal annual rates via Math.pow(1 + r, yearFraction) - 1.',
          components: [
            { name: 'ReturnsInflationTab', path: 'src/components/InputTabs/ReturnsInflationTab.tsx', role: 'Per-account pre/post return sliders, CPI inflation rate, and non-reg yield drag inputs.' }
          ],
          functions: [
            {
              name: 'calculateInvestmentReturnsForYear',
              location: 'src/utils/engine/calculateInvestmentReturns.ts',
              inputs: 'age, retirementAge, yearIndex, inputs, balances, contributions, isRetired, isPrimaryRetired, stressTest?, yearFraction = 1, baseCalendarYear',
              output: 'InvestmentReturnsResult { totalGrowth, pRrspGrowth, pTfsaGrowth, pFhsaGrowth, pNonRegGrowth, s*Growth, notes }'
            }
          ]
        }
      },

      // 2.10 Drawdown Strategy
      {
        id: 'in_strategy',
        label: 'Drawdown Strategy',
        icon: ArrowRightLeft,
        keywords:
          'drawdown strategy decumulation tax efficient rrsp meltdown proportional tfsa first rrif mandatory minimum bracket ceiling',
        appTarget: { view: 'inputs', inputTab: 'strategy' },
        help: {
          summary:
            'Controls the exact order in which your retirement accounts are drawn down to fund spending—including proactive RRSP Meltdown bracket-filling before mandatory age-72 RRIF conversion.',
          philosophyOrPurpose:
            'How you withdraw money in retirement can easily change lifetime CRA taxes by six figures. Strata gives you four institutional Canadian drawdown strategies so you can compare them directly in the Simulation Ledger and RRSP Break-Even Module.',
          features: [
            {
              title: '1. Tax-Efficient Waterfall (Default)',
              description:
                'Satisfies CRA Age 72+ RRIF minimums first, then exhausts taxable Non-Registered accounts before drawing RRSP/RRIF, preserving tax-free TFSA compounding for last (and for late-life OAS clawback protection).'
            },
            {
              title: '2. RRSP Meltdown (Tax Bracket Arbitrage)',
              description:
                'Deliberately draws down RRSP during lower-income years prior to age 71 up to your chosen tax bracket ceiling (e.g., Federal Bracket 1), reinvesting any unneeded after-tax proceeds into TFSA and Non-Reg to defuse massive forced RRIF withdrawals and OAS clawback after age 72.'
            },
            {
              title: '3. Proportional (Pro-Rata) & 4. TFSA-First',
              description:
                'Proportional draws evenly across all funded accounts by balance weight; TFSA-First prioritizes tax-free withdrawals early to keep taxable income minimal and maximize OAS/GIS preservation.'
            }
          ]
        },
        tech: {
          summary:
            'Configured in DrawdownStrategyTab.tsx and executed by src/utils/engine/calculateDecumulation.ts.',
          architectureOverview:
            'calculateDecumulationForYear() returns zero withdrawals immediately when yearFraction <= 0 (Dec 31 snapshot). Otherwise it computes prorated RRIF minimums, solves required gross withdrawals iteratively against progressive CRA brackets and OAS clawback, and records categorized meltdown/retirement withdrawals.',
          components: [
            { name: 'DrawdownStrategyTab', path: 'src/components/InputTabs/DrawdownStrategyTab.tsx', role: 'Strategy cards, RRSP Meltdown start age & bracket ceiling selectors.' }
          ],
          functions: [
            {
              name: 'calculateDecumulationForYear',
              location: 'src/utils/engine/calculateDecumulation.ts',
              inputs: 'age, sAge, inputs, isCouple, balances, netTargetNeeded, pensions, inflationFactor, yearFraction = 1, baseCalendarYear',
              output: 'Exact per-account withdrawals (RRSP/RRIF, TFSA, Non-Reg, Custom), mandatory RRIF floor, meltdown reinvestment, and final retirement tax'
            }
          ]
        }
      },

      // 2.11 Expat Relocation (Input Tab)
      {
        id: 'in_expat',
        label: 'Expat Relocation',
        icon: Globe,
        keywords:
          'expat relocation emigration input tab destination country departure age residency severing',
        appTarget: { view: 'inputs', inputTab: 'expat' },
        help: {
          summary:
            'Appears when "Plan to Emigrate / Retire Abroad" is toggled on in Primary Profile—letting you configure destination country, emigration age, and cross-border residency assumptions.',
          philosophyOrPurpose:
            'Feeds directly into the dedicated Expat Planning workspace so you can model leaving Canada without losing sight of your baseline Canadian trajectory.',
          features: [
            {
              title: 'Destination Country & Emigration Age',
              description:
                'Choose from curated global retirement destinations (Portugal, Mexico, Costa Rica, Spain, USA, Thailand, Panama, etc.) with pre-researched Canadian bilateral tax treaty rates and cost-of-living indices.'
            }
          ]
        },
        tech: {
          summary:
            'Conditional input tab rendered by ExpatRelocationTab.tsx, reading country treaty tables from src/utils/expatCountries.ts.',
          architectureOverview:
            'Writes to inputs.expat (planToEmigrate, emigrationAge, destinationCountry, costOfLivingAdjustment) which immediately feeds calculateExpatRetirementPlan() in the Expat Planning view.',
          components: [
            { name: 'ExpatRelocationTab', path: 'src/components/InputTabs/ExpatRelocationTab.tsx', role: 'Emigration age, destination picker, and foreign cost-of-living controls.' }
          ],
          functions: [
            {
              name: 'EXPAT_COUNTRIES (dataset)',
              location: 'src/utils/expatCountries.ts',
              inputs: 'Country key lookup',
              output: 'Treaty Part XIII withholding rates on RRSP/RRIF/CPP/OAS, local income tax rules, and PPP cost-of-living index'
            }
          ]
        }
      }
    ]
  },

  // =========================================================================
  // VERTICAL 3: ESTATE PLANNING
  // =========================================================================
  {
    id: 'estate',
    helpLabel: 'Estate Planning',
    techLabel: 'Estate Planning',
    subtitleHelp: 'Death taxes & probate',
    subtitleTech: 'CRA §70(5), probate & ledger',
    icon: Landmark,
    appView: 'estate',
    tabs: [
      {
        id: 'estate_tax',
        label: 'Terminal Tax (§70(5))',
        icon: Landmark,
        keywords:
          'estate planning deemed disposition section 70(5) terminal t1 tax rrsp rrif capital gains inclusion rate funeral cpp death benefit',
        appTarget: { view: 'estate' },
        help: {
          summary:
            'Models what happens financially at death under Canada’s Income Tax Act Section 70(5): deemed disposition of registered and non-registered assets, terminal T1 income taxes, and net wealth transferred to heirs.',
          philosophyOrPurpose:
            'Canada has no formal inheritance tax—instead, CRA treats you as having sold every asset at fair market value on the day of death. For a single retiree (or on the second spouse’s passing), 100% of remaining RRSP/RRIF balances are added to final-year taxable income at top marginal brackets (up to ~53.5% in ON/BC/QC).',
          features: [
            {
              title: 'RRSP / RRIF Full Fair-Market-Value Inclusion',
              description:
                'Models the terminal tax spike when remaining RRSP/RRIF balances collapse into final-year income (unless rolled over tax-free to a surviving spouse under §70(6)).'
            },
            {
              title: 'Non-Registered Capital Gains & Principal Residence Exemption',
              description:
                'Applies Canadian capital gains inclusion rules to unrealized Non-Registered and investment property gains while keeping TFSA and your Principal Residence 100% exempt from terminal income tax.'
            },
            {
              title: 'Funeral Expenses & $2,500 CPP Death Benefit',
              description:
                'Accounts for estate settlement and funeral costs partially offset by the statutory lump-sum $2,500 CPP Death Benefit.'
            }
          ],
          formulas: [
            {
              label: 'Terminal Estate Net Inheritance',
              formula: 'NetToHeirs = GrossEstateValue − TerminalT1Tax(§70(5)) − ProvincialProbate − SettlementCosts + CPP_DeathBenefit',
              explanation: 'Evaluated at life expectancy and across milestone ages to show how RRSP Meltdown or gifting reduces terminal tax leakage.'
            }
          ]
        },
        tech: {
          summary:
            'Computed in src/utils/estatePlanning.ts and presented via EstatePlanningModule.tsx.',
          architectureOverview:
            'calculateEstatePlan() reads your live simulation output at target/terminal age, applies provincial progressive brackets via calculateCanadianTax() to the deemed disposition income spike, and models both first-death spousal rollover and final-estate scenarios.',
          components: [
            { name: 'EstatePlanningModule', path: 'src/components/EstatePlanningModule.tsx', role: 'Interactive terminal tax breakdown, probate waterfall, spousal rollover toggle, and Estate Milestone Ledger.' }
          ],
          functions: [
            {
              name: 'calculateEstatePlan',
              location: 'src/utils/estatePlanning.ts',
              inputs: 'inputs: RetirementInputs, yearlyResults: YearSimulationResult[], options?: EstateOptions',
              output: 'EstatePlanResult { grossEstate, terminalTax, probateFee, netToHeirs, effectiveEstateTaxRate, assetBreakdown }'
            }
          ]
        }
      },
      {
        id: 'estate_probate_ledger',
        label: 'Probate, §70(6) & Ledger',
        icon: Scale,
        keywords:
          'probate estate administration tax provincial spousal rollover 70(6) beneficiary designation estate milestone ledger excel',
        appTarget: { view: 'estate' },
        help: {
          summary:
            'Calculates province-specific Probate Fees (Estate Administration Tax), models CRA Section 70(6) Spousal Rollovers, and provides the age-by-age Estate Milestone Ledger (also exported in Master Excel).',
          philosophyOrPurpose:
            'Probate fees vary dramatically across Canada—from flat caps in Alberta ($525 max) and zero/nominal in Quebec notarial wills, to ~1.5% in Ontario and ~1.4% in British Columbia. Named beneficiaries on RRSPs/TFSAs bypass probate altogether.',
          features: [
            {
              title: 'All-Province Probate Fee Calculator',
              description:
                'Applies exact provincial probate tiers (e.g., Ontario’s $15 per $1,000 above $50,000; BC’s tiered schedule; Alberta’s capped brackets) only to probatable estate assets.'
            },
            {
              title: 'CRA §70(6) Spousal Rollover & Estate Milestone Ledger',
              description:
                'Compares immediate tax deferral when assets roll to a surviving spouse against final distribution to children/heirs, with an age-by-age Estate Ledger showing Gross Estate, Terminal Tax, Probate, and Net Inheritance every year (included in Export All Excel).'
            }
          ]
        },
        tech: {
          summary:
            'Powered by calculateProvincialProbate(), generateEstateMilestoneLedger(), EstateMilestoneLedger.tsx, and populateEstateLedgerSheet().',
          architectureOverview:
            'generateEstateMilestoneLedger() iterates across simulation rows to compute hypothetical death-at-age-X estate outcomes with exact calendar years and generation timestamps.',
          components: [
            { name: 'EstateMilestoneLedger', path: 'src/components/EstateMilestoneLedger.tsx', role: 'Interactive age-by-age estate ledger with Excel export and calendar year alignment.' }
          ],
          functions: [
            {
              name: 'calculateProvincialProbate',
              location: 'src/utils/estatePlanning.ts',
              inputs: 'probatableEstateValue: number, province: CanadianProvince',
              output: 'number — exact statutory provincial probate / Estate Administration Tax'
            },
            {
              name: 'generateEstateMilestoneLedger',
              location: 'src/utils/estatePlanning.ts',
              inputs: 'inputs: RetirementInputs, yearlyResults: YearSimulationResult[]',
              output: 'EstateMilestoneRow[] covering all modeled simulation years'
            },
            {
              name: 'populateEstateLedgerSheet / exportEstateLedgerToExcel',
              location: 'src/utils/excelExport.ts',
              inputs: 'options: EstateExcelExportOptions',
              output: 'Appends Estate Ledger tab to Master Workbook or downloads standalone Estate Excel file'
            }
          ]
        }
      }
    ]
  },

  // =========================================================================
  // VERTICAL 4: EXPAT PLANNING
  // =========================================================================
  {
    id: 'expat',
    helpLabel: 'Expat Planning',
    techLabel: 'Expat Planning',
    subtitleHelp: 'Departure tax & treaties',
    subtitleTech: 'CRA §128.1 & expat simulator',
    icon: Globe,
    appView: 'expat',
    tabs: [
      {
        id: 'expat_departure',
        label: 'Departure Tax & Part XIII',
        icon: Plane,
        keywords:
          'expat emigration departure tax section 128.1 part xiii withholding non resident rrsp tfsa non reg capital gains',
        appTarget: { view: 'expat' },
        help: {
          summary:
            'Models severing Canadian tax residency under CRA Section 128.1—calculating deemed Departure Tax on non-registered capital property and ongoing Part XIII non-resident withholding taxes (15%–25%) on Canadian pension & RRSP/RRIF withdrawals.',
          philosophyOrPurpose:
            'Retiring abroad can cut living expenses substantially, but leaving Canada triggers specific CRA rules: Non-Registered portfolios face deemed disposition at departure, TFSAs lose local tax-free status in many destination countries, and RRSP/RRIF/CPP/OAS payments become subject to non-resident Part XIII withholding taxes (often reduced by bilateral tax treaties).',
          features: [
            {
              title: 'CRA §128.1 Deemed Departure Tax',
              description:
                'Calculates departure capital gains tax on taxable Non-Registered investments at your emigration age while excluding exempt Canadian real property and registered accounts (RRSP/RRIF/TFSA).'
            },
            {
              title: 'Part XIII Non-Resident Withholding Taxes',
              description:
                'Applies statutory 25% non-resident withholding—or the lower treaty-reduced rate (typically 15% on periodic RRIF/pension payments)—depending on your destination country.'
            }
          ],
          formulas: [
            {
              label: 'Section 128.1 Departure Tax',
              formula: 'DepartureTax = MarginalTaxOn(UnrealizedNonRegGains × CapitalGainsInclusionRate)',
              explanation: 'Triggered in the calendar year you become a non-resident of Canada.'
            }
          ]
        },
        tech: {
          summary:
            'Engineered in src/utils/expatSimulator.ts and src/utils/expatCountries.ts, rendered by ExpatRetirementModule.tsx.',
          architectureOverview:
            'calculateExpatRetirementPlan() takes the user’s baseline simulation up to emigrationAge, applies the §128.1 departure tax hit, and transitions subsequent years to destination-country cost-of-living adjustments and Part XIII / treaty withholding rules.',
          components: [
            { name: 'ExpatRetirementModule', path: 'src/components/ExpatRetirementModule.tsx', role: 'Destination selector, departure tax breakdown, treaty comparison cards, and Expat Milestone Ledger.' }
          ],
          functions: [
            {
              name: 'calculateExpatRetirementPlan',
              location: 'src/utils/expatSimulator.ts',
              inputs: 'inputs: RetirementInputs, baselineResults: YearSimulationResult[]',
              output: 'ExpatSimulationResult { departureTax, treatyWithholdingRate, annualRows, lifetimeSavingsVsCanada, purchasingPowerGain }'
            }
          ]
        }
      },
      {
        id: 'expat_treaty_ledger',
        label: 'Treaties & Expat Ledger',
        icon: ShieldCheck,
        keywords:
          'tax treaties purchasing power parity cost of living expat milestone ledger excel export',
        appTarget: { view: 'expat' },
        help: {
          summary:
            'Compares Canadian bilateral tax treaties, Purchasing Power Parity (PPP) cost-of-living savings, and provides the full year-by-year Expat Milestone Ledger (included as the final tab in Export All Excel).',
          philosophyOrPurpose:
            'Helps weigh lower local living costs against departure taxes, foreign healthcare/residency requirements, and treaty withholding rates so you can compare staying in Canada vs. emigrating side by side.',
          features: [
            {
              title: 'Purchasing Power Parity & Net Longevity Gain',
              description:
                'Shows how relocating to a lower-cost destination extends portfolio longevity or raises real lifestyle spending.'
            },
            {
              title: 'Year-by-Year Expat Milestone Ledger',
              description:
                'Displays Age, Calendar Year (with partial Year 1 labeling), Residency Status, Departure Tax, Part XIII Withholding, Adjusted Living Cost, and Net Worth across all modeled years.'
            }
          ]
        },
        tech: {
          summary:
            'Rendered by ExpatMilestoneLedger.tsx and exported via populateExpatLedgerSheet() in excelExport.ts.',
          architectureOverview:
            'ExpatMilestoneLedger aligns every row with calendarYear and partial-year proration metadata and integrates into both standalone Expat Excel export and the Master Export All workbook.',
          components: [
            { name: 'ExpatMilestoneLedger', path: 'src/components/ExpatMilestoneLedger.tsx', role: 'Interactive cross-border schedule with partial-year indicators and Excel export.' }
          ],
          functions: [
            {
              name: 'populateExpatLedgerSheet / exportExpatLedgerToExcel',
              location: 'src/utils/excelExport.ts',
              inputs: 'options: ExpatExcelExportOptions',
              output: 'Appends Expat Ledger tab into Master Workbook or downloads standalone Expat .xlsx'
            }
          ]
        }
      }
    ]
  },

  // =========================================================================
  // VERTICAL 5: GLOBAL TOOLS, EXPORTS & AI ASSISTANT
  // =========================================================================
  {
    id: 'tools',
    helpLabel: 'Tools, Exports & AI',
    techLabel: 'Tools, Exports & Backend API',
    subtitleHelp: 'AI chat, Excel, PDF & keys',
    subtitleTech: 'API routes, crypto & shortcuts',
    icon: Sparkles,
    tabs: [
      // 5.1 AI Plan Insights & Q&A Popup
      {
        id: 'tools_ai_chat',
        label: 'AI Insights & Q&A Popup',
        icon: MessageSquare,
        keywords:
          'ai narrative insights plan qa chat popup bottom right support chat executive briefing red flags action plan gemini',
        help: {
          summary:
            'Accessible anytime from the floating chat launcher at the bottom-right corner of the screen—delivering a plain-English executive briefing of your live plan and interactive multi-turn Q&A.',
          philosophyOrPurpose:
            'Not everyone wants to audit 50 rows of tax brackets to know whether their plan is healthy. Click the bottom-right AI Plan Insights button from any tab to get a grounded, plain-English CFP-style summary highlighting your retirement timing, red flags (such as early account depletion, OAS clawbacks, or savings gaps), strengths, prioritized action steps, and a chat box to ask follow-up questions about your exact numbers.',
          features: [
            {
              title: 'Grounded Strictly in Your Live Simulation Numbers',
              description:
                'Before answering, Strata packages a live digest of your exact balances, DOB/ages, early depletion alerts, earliest sustainable retirement age, milestones, and tax metrics so every response cites your real plan—never generic boilerplate.'
            },
            {
              title: 'Multi-Turn Plan Q&A & Suggested Prompts',
              description:
                'Click any tailored follow-up prompt or type your own question (e.g., "Why do I have early account depletion at age 40?" or "What happens if I delay CPP to 70?") inside the support-style popup without leaving your current tab.'
            }
          ]
        },
        tech: {
          summary:
            'Built in ProfileNarrativeInsights.tsx (docked in App.tsx) + src/utils/profileNarrativeContext.ts, backed by POST /api/profile-narrative and POST /api/profile-narrative-qa in server.ts.',
          architectureOverview:
            'buildProfileNarrativeDigest() extracts a compact, deterministic JSON digest (including computeEarliestSustainableRetirementAge() via fastSimulator) and computes a content fingerprint via computeNarrativeFingerprint() so stale briefings auto-detect when user inputs change.',
          components: [
            { name: 'ProfileNarrativeInsights', path: 'src/components/ProfileNarrativeInsights.tsx', role: 'Floating bottom-right launcher button and expandable popup drawer hosting the structured executive briefing and multi-turn Q&A thread.' },
            { name: 'Profile Context Builder', path: 'src/utils/profileNarrativeContext.ts', role: 'Serializes live RetirementInputs + SimulationSummary + sampled ledger milestones into a strictly grounded JSON digest.' }
          ],
          functions: [
            {
              name: 'buildProfileNarrativeDigest / computeNarrativeFingerprint',
              location: 'src/utils/profileNarrativeContext.ts',
              inputs: 'inputs, summary, yearlyResults, optimisticSummary',
              output: 'ProfileNarrativeDigest JSON + deterministic change-detection fingerprint string'
            },
            {
              name: 'computeEarliestSustainableRetirementAge',
              location: 'src/utils/profileNarrativeContext.ts',
              inputs: 'inputs: RetirementInputs',
              output: 'number | null — earliest retirement age keeping portfolio solvent through life expectancy'
            }
          ],
          endpoints: [
            {
              method: 'POST',
              path: '/api/profile-narrative',
              payload: '{ profileDigest: ProfileNarrativeDigest }',
              behavior: 'Calls gemini-4-hydrogen with strict JSON responseSchema returning { headline, healthStatus, executiveSummary, retirementTimingAnalysis, redFlags, strengths, actionPlan, suggestedQuestions }.'
            },
            {
              method: 'POST',
              path: '/api/profile-narrative-qa',
              payload: '{ question: string, history: ChatMessage[], profileDigest }',
              behavior: 'Calls gemini-4-hydrogen with last 10 turns of sanitized history and live profileDigest for strictly grounded multi-turn plan Q&A.'
            }
          ]
        }
      },

      // 5.2 Master Excel & Branded PDF Exports
      {
        id: 'tools_exports',
        label: 'Excel & Branded PDF',
        icon: FileSpreadsheet,
        keywords:
          'export all excel workbook tab order pdf themes preview password protection aes-256 ooxml officecrypto generated date',
        help: {
          summary:
            'Export a formula-driven Master Excel Workbook containing every ledger for all modeled years in exact audit order, or generate a custom-branded Executive PDF report—both with optional password encryption.',
          philosophyOrPurpose:
            'Every number in Strata can be taken offline for your accountant, spouse, or personal records. Every exported ledger stamps the exact Generation Date at the top, includes actual Calendar Years alongside Ages, and always exports ALL modeled years.',
          features: [
            {
              title: 'Export All (Excel) — Exact 6-Section Workbook Tab Order',
              description:
                'Generates a single multi-sheet .xlsx workbook with native SUM/IF formulas in this exact sequence: (1) Annual Simulation Ledger, (2) Cash Flow Ledger, (3) Individual Account Ledgers (one tab per tracked Primary, Spouse, and Custom account), (4) Stress Test Ledgers, (5) Estate Ledger, and (6) Expat Ledger.'
            },
            {
              title: '6 Executive PDF Branding Themes & Built-In Canvas Previewer',
              description:
                'Choose from Strata Green, Wealthsimple Gold, Minimalist Slate, High Contrast, Royal Navy, or Maple Crimson. Reports open in Strata’s built-in PDF.js Canvas Previewer (immune to browser iframe blocking) with zoom, print, fullscreen, and live theme switching.'
            },
            {
              title: 'Optional Password Protection (AES-256 Excel & Native PDF)',
              description:
                'Every export lets you optionally lock the file with a confirmed open password—using native PDF encryption for PDFs and genuine ECMA-376 Agile AES-256 OOXML encryption for Excel workbooks.'
            }
          ]
        },
        tech: {
          summary:
            'Implemented across excelExport.ts, accountsExcelExport.ts, excelExportRunner.ts, pdfExport.ts, pdfThemes.ts, PdfPreviewModal.tsx, ExportPasswordModal.tsx, and POST /api/encrypt-excel.',
          architectureOverview:
            'excelExportRunner.ts streams timestamped ExcelExportLogEntry messages to ExcelExportOverlay during workbook assembly. If a password is provided via the Promise-based exportPasswordPrompt.ts bridge, downloadWorkbook() posts the raw .xlsx ArrayBuffer to POST /api/encrypt-excel where server.ts encrypts it using officecrypto-tool with Cache-Control: no-store. PDF previews render onto HiDPI HTML5 <canvas> elements via pdfjs-dist and a same-origin Vite worker.',
          components: [
            { name: 'PdfPreviewModal & ExportPasswordModal', path: 'src/components/PdfPreviewModal.tsx & src/components/ExportPasswordModal.tsx', role: 'PDF.js canvas previewer with live theme switcher + Promise-bridged password prompt modal.' },
            { name: 'ExcelExportOverlay', path: 'src/components/ExcelExportOverlay.tsx', role: '3-phase progress bar and real-time timestamped export log overlay.' }
          ],
          functions: [
            {
              name: 'exportMasterComprehensiveExcel',
              location: 'src/utils/excelExport.ts',
              inputs: '{ inputs, yearlyResults, summary, stressScenarios, generatedDate }',
              output: 'Builds & downloads 6-section Master .xlsx (Simulation → CashFlow → Account Ledgers → Stress Tests → Estate → Expat) for all modeled years'
            },
            {
              name: 'buildRetirementPdfDocument / createRetirementPdfPreview',
              location: 'src/utils/pdfExport.ts',
              inputs: 'inputs, yearlyResults, summary, themeId, password?',
              output: 'jsPDF document & ArrayBuffer rendered in PdfPreviewModal'
            },
            {
              name: 'runWithExcelExportOverlay / requestExportPassword',
              location: 'src/utils/excelExportRunner.ts & src/utils/exportPasswordPrompt.ts',
              inputs: 'async exporter callback / modal options',
              output: 'Coordinates UI overlay progress logging and user password confirmation'
            }
          ],
          endpoints: [
            {
              method: 'POST',
              path: '/api/encrypt-excel',
              payload: 'Raw application/octet-stream .xlsx buffer (up to 50 MB) + x-export-password-b64 header',
              behavior: 'Encrypts buffer via officeCrypto.encrypt(buf, { password }), verifies isEncrypted(), and returns AES-256 OOXML bytes with Cache-Control: no-store.'
            }
          ]
        }
      },

      // 5.3 Scenarios, Snapshots & Personas
      {
        id: 'tools_scenarios',
        label: 'Scenarios & Personas',
        icon: Users,
        keywords:
          'compare ages compare snapshots plan history version switcher ai persona standard presets canadian wealth guide',
        help: {
          summary:
            'Save unlimited versioned plan snapshots, compare retirement ages or saved scenarios side-by-side, synthesize realistic Canadian profiles from natural language via AI Personas, or browse the 7-topic CRA Rules & Wealth Guide.',
          philosophyOrPurpose:
            'Great planning is comparative. Save your "Current Path" in Plan History, tweak housing or retirement age, save "Early Retirement at 58", and compare both plans side by side in seconds.',
          features: [
            {
              title: 'Plan History & Instant Scenario Switcher',
              description:
                'Save immutable snapshots of your entire configuration with custom labels and jump between saved scenarios from the top bar or sidebar.'
            },
            {
              title: 'Compare Retirement Ages & Compare Snapshots',
              description:
                'Launch side-by-side comparison tables contrasting nest egg, monthly retirement cash flow, CPP/OAS, taxes, and solvency across candidate retirement ages or any two saved snapshots.'
            },
            {
              title: 'Standard & AI Personas + CRA Wealth Guide',
              description:
                'Load curated Canadian benchmark profiles or describe any household in plain English (e.g., "34yo married nurses in Calgary with $90k TFSA and a $550k townhouse") to auto-populate a complete, CRA-valid profile.'
            }
          ]
        },
        tech: {
          summary:
            'Implemented in ScenarioComparisonModal.tsx, SnapshotComparisonModal.tsx, SimulationHistoryPanel.tsx, AIPersonaModal.tsx, CanadianWealthGuideModal.tsx, and POST /api/generate-persona.',
          architectureOverview:
            'All tool modals are lazily imported in App.tsx via lazyWithRetry() and toggled by boolean flags in useSimulationStore. POST /api/generate-persona uses gemini-3.8-flash with a strict sanitizePersona() normalizer and deterministic heuristic fallback.',
          components: [
            { name: 'ScenarioComparisonModal & SnapshotComparisonModal', path: 'src/components/ScenarioComparisonModal.tsx & src/components/SnapshotComparisonModal.tsx', role: 'Side-by-side age and saved-snapshot comparison matrices.' },
            { name: 'AIPersonaModal & SimulationHistoryPanel', path: 'src/components/AIPersonaModal.tsx & src/components/SimulationHistoryPanel.tsx', role: 'Natural-language persona generator, preset selector, and versioned snapshot drawer.' }
          ],
          functions: [
            {
              name: 'sanitizePersona / generateRuleBasedFallbackPersona',
              location: 'server.ts',
              inputs: 'rawParsedJson, userPrompt: string',
              output: 'Validated CRA-compliant RetirementInputs JSON with synchronized DOB and provincial bounds'
            }
          ],
          endpoints: [
            {
              method: 'POST',
              path: '/api/generate-persona',
              payload: '{ prompt: string }',
              behavior: 'Calls gemini-3.8-flash to synthesize a Canadian RetirementInputs JSON profile; enforces 30-minute 429 quota circuit breaker with automatic heuristic fallback.'
            }
          ]
        }
      },

      // 5.4 Keyboard Shortcuts & Focus Mode
      {
        id: 'tools_shortcuts',
        label: 'Shortcuts & Focus Mode',
        icon: Keyboard,
        keywords:
          'keyboard shortcuts focus mode command palette arrow keys accessibility hotkeys mouse free navigation',
        help: {
          summary:
            'Navigate every vertical view, all 7 Dashboard tabs, all 11 Input tabs, sliders, and modals completely mouse-free using Focus Mode and the Command Palette.',
          philosophyOrPurpose:
            'Designed for power users and full keyboard accessibility—press F to activate Focus Mode (arrow-key spatial navigation) or ⌘K / Ctrl+K to jump straight to any tab, input field, or action.',
          features: [
            {
              title: 'Focus Mode Spatial Arrow Navigation',
              description:
                'Use Left/Right arrows to glide across horizontal tabs, Down/Up arrows to enter and move through input controls, Alt+Arrows to switch tabs or primary views from anywhere inside a form, and Esc to pop back up to the tab bar or exit.'
            },
            {
              title: 'Command Palette & Direct Hotkeys',
              description:
                'Open the Command Palette anytime with ⌘K / Ctrl+K (or /) to fuzzy-search every view, tab, modal, or export command.'
            }
          ],
          showKeyboardCheatSheet: true
        },
        tech: {
          summary:
            'Powered by useGlobalKeyboardShortcuts.ts, useFocusModeNavigation.ts, FocusModeHUD.tsx, CommandPaletteModal.tsx, and src/utils/keyboardShortcuts.ts.',
          architectureOverview:
            'useGlobalKeyboardShortcuts registers a single document-level keydown listener respecting editable element focus and modal stacking, while useFocusModeNavigation inspects [data-focus-zone] attributes to coordinate deterministic keyboard traversal.',
          components: [
            { name: 'CommandPaletteModal & FocusModeHUD', path: 'src/components/CommandPaletteModal.tsx & src/components/FocusModeHUD.tsx', role: 'Fuzzy command search palette and floating Focus Mode guidance HUD.' },
            { name: 'Keyboard Hooks', path: 'src/hooks/useGlobalKeyboardShortcuts.ts & src/hooks/useFocusModeNavigation.ts', role: 'Global hotkey dispatcher and arrow-key spatial focus manager.' }
          ],
          functions: [
            {
              name: 'isMacPlatform / formatShortcut',
              location: 'src/utils/keyboardShortcuts.ts',
              inputs: 'key: string, options?: { shift?, alt? }',
              output: 'OS-aware formatted shortcut string (⌘ / Ctrl)'
            }
          ]
        }
      }
    ]
  }
];
