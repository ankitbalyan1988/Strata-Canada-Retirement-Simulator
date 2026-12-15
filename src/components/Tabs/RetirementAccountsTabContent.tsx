import React from 'react';
import { RetirementAccountsLedger } from '../RetirementAccountsLedger';

export const RetirementAccountsTabContent: React.FC = React.memo(() => {
  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      <RetirementAccountsLedger />
    </div>
  );
});

RetirementAccountsTabContent.displayName = 'RetirementAccountsTabContent';
