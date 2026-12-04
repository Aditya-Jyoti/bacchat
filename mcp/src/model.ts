/** The app's records as they arrive in the backup (see frontend/src/data/db/models.ts). Money in integer paise. */
export type AccountKind = 'bank' | 'cash' | 'card' | 'loan' | 'mf' | 'nps' | 'other' | string;

export type Account = { id: string; name: string; kind: AccountKind; balancePaise: number; openingBalancePaise?: number | null; last4?: string | null; note?: string | null };
export type Debt = { id: string; accountId: string; dueDay: number; statementDay?: number | null; outstandingPaise: number; openingOutstandingPaise?: number | null; limitPaise: number };
export type Holding = { id: string; kind: 'mf' | 'nps'; accountId?: string | null; schemeCode: string; name: string; unitsMicro: number; lastNavMicro: number | null; lastNavDate?: string | null };
export type UpiId = { id: string; handle: string; label?: string | null; accountId?: string | null };
export type Entry = {
  id: string;
  amountPaise: number;
  direction: 'out' | 'in';
  at: number;
  merchant: string;
  note?: string | null;
  categoryId: string | null;
  accountId: string | null;
  transferToAccountId?: string | null;
  method: string;
  upiId?: string | null;
  sources: { kind: string }[];
  status: 'confirmed' | 'toReview';
  aiAdded?: boolean;
  budgetId?: string | null;
};
export type Category = { id: string; name: string; hidden?: boolean | null };
export type Goal = { id: string; name: string; targetPaise: number; targetDate?: string | null; accountId?: string | null };
export type Allocation = { id: string; goalId: string; accountId: string; amountPaise: number };
export type Budget = { id: string; categoryId: string; monthlyPaise: number; name?: string | null };

export type Snapshot = {
  accounts: Account[];
  debts: Debt[];
  holdings: Holding[];
  upiIds: UpiId[];
  entries: Entry[];
  categories: Category[];
  goals: Goal[];
  allocations: Allocation[];
  budgets: Budget[];
  /** Newest blob time: when the phone last backed up. */
  backedUpAt: string | null;
};
