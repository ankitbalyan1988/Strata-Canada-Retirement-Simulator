import type { ComponentType } from 'react';
import type { AppView, DashboardTab, InputTab } from '../../store/useSimulationStore';

export type GuideMode = 'help' | 'tech';

export interface GuideFormulaBlock {
  label: string;
  formula: string;
  explanation: string;
}

export interface GuideDynamicFlowItem {
  input: string;
  mechanism: string;
  ledgerImpact: string;
}

export interface GuideModelExplanation {
  name: string;
  summary: string;
  steps: string[];
}

export interface GuideFunctionRef {
  name: string;
  location: string;
  inputs: string;
  output: string;
}

export interface GuideEndpointRef {
  method: 'GET' | 'POST';
  path: string;
  payload: string;
  behavior: string;
}

export interface GuideFeatureItem {
  title: string;
  description: string;
}

export interface HelpTabContent {
  summary: string;
  philosophyOrPurpose: string;
  features: GuideFeatureItem[];
  dynamicFlows?: GuideDynamicFlowItem[];
  formulas?: GuideFormulaBlock[];
  models?: GuideModelExplanation[];
  verificationTips?: string[];
  showKeyboardCheatSheet?: boolean;
}

export interface TechTabContent {
  summary: string;
  architectureOverview: string;
  components: Array<{
    name: string;
    path: string;
    role: string;
  }>;
  storeBindings?: string[];
  functions: GuideFunctionRef[];
  endpoints?: GuideEndpointRef[];
  invariants?: string[];
}

export interface GuideHorizontalTab {
  id: string;
  label: string;
  shortLabel?: string;
  icon: ComponentType<{ className?: string }>;
  keywords: string;
  appTarget?: {
    view: AppView;
    dashboardTab?: DashboardTab;
    inputTab?: InputTab;
  };
  help: HelpTabContent;
  tech: TechTabContent;
}

export interface GuideVerticalSection {
  id: string;
  helpLabel: string;
  techLabel: string;
  subtitleHelp: string;
  subtitleTech: string;
  icon: ComponentType<{ className?: string }>;
  appView?: AppView;
  tabs: GuideHorizontalTab[];
}
