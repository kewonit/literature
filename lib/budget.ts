import { addCost } from '@/lib/jobs';

export type Budget = { jobId: string; capUsd: number };

export class BudgetExceeded extends Error {}

// Record spend on the job and stop it once it passes its cap.
export function charge(budget: Budget, usd: number) {
  const total = addCost(budget.jobId, usd);
  if (total > budget.capUsd) throw new BudgetExceeded(`Stopped at $${total.toFixed(2)}, over the $${budget.capUsd.toFixed(2)} cap`);
  return total;
}
