/**
 * Balances the way the app computes them (frontend/src/data/db/queries/balances.ts): an account is
 * its opening balance plus the effect of every live entry; a card or loan's dues are its opening
 * dues plus its entries. A fund account with holdings is worth units x NAV instead.
 */
import type { Account, Entry, Snapshot } from './model.js';

export const isDebt = (k: string): boolean => k === 'card' || k === 'loan';
const IST_OFFSET_MS = 330 * 60_000;

/** YYYY-MM-DD in India time. */
export const dayKey = (ms: number): string => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
export const monthKeyOf = (ms: number): string => dayKey(ms).slice(0, 7);
/** Start of an India-time day given as YYYY-MM-DD. */
export const dayStart = (day: string): number => Date.parse(`${day}T00:00:00+05:30`);
export const rupees = (paise: number): number => Math.round(paise) / 100;

/** The account an entry really moves: its own, else its UPI id's account, else the cash wallet for cash. */
export function resolveAccount(e: Entry, s: Pick<Snapshot, 'accounts' | 'upiIds'>): string | null {
  const ids = new Set(s.accounts.map((a) => a.id));
  if (e.accountId && ids.has(e.accountId)) return e.accountId;
  if (e.method === 'upi' && e.upiId) {
    const linked = s.upiIds.find((u) => u.id === e.upiId)?.accountId;
    if (linked && ids.has(linked)) return linked;
  }
  if (e.method === 'cash') return s.accounts.find((a) => a.kind === 'cash')?.id ?? null;
  return null;
}

/** Signed effect per account: balance change for assets, change in dues for cards and loans. */
export function sums(s: Pick<Snapshot, 'accounts' | 'upiIds' | 'entries'>): Map<string, number> {
  const kind = new Map(s.accounts.map((a) => [a.id, a.kind]));
  const out = new Map<string, number>();
  const add = (id: string, dir: 'in' | 'out', p: number): void => {
    const k = kind.get(id);
    if (!k) return;
    const sign = isDebt(k) ? (dir === 'out' ? 1 : -1) : dir === 'out' ? -1 : 1;
    out.set(id, (out.get(id) ?? 0) + sign * p);
  };
  for (const e of s.entries) {
    const from = resolveAccount(e, s);
    if (from) add(from, e.direction, e.amountPaise);
    if (e.transferToAccountId && kind.has(e.transferToAccountId)) add(e.transferToAccountId, 'in', e.amountPaise);
  }
  return out;
}

export type AccountLine = { id: string; name: string; kind: string; balancePaise: number; owedPaise: number; valuedFromHoldings: boolean };

export function accountLines(s: Snapshot): AccountLine[] {
  const d = sums(s);
  return s.accounts.map((a: Account) => {
    if (isDebt(a.kind)) {
      const debt = s.debts.find((x) => x.accountId === a.id);
      const owed = debt
        ? debt.openingOutstandingPaise == null
          ? debt.outstandingPaise
          : debt.openingOutstandingPaise + (d.get(a.id) ?? 0)
        : (a.openingBalancePaise ?? 0) + (d.get(a.id) ?? 0);
      return { id: a.id, name: a.name, kind: a.kind, balancePaise: 0, owedPaise: Math.max(0, owed), valuedFromHoldings: false };
    }
    const held = s.holdings.filter((h) => h.accountId === a.id && h.lastNavMicro != null);
    if (held.length) {
      const v = held.reduce((t, h) => t + holdingPaise(h.unitsMicro, h.lastNavMicro ?? 0), 0);
      return { id: a.id, name: a.name, kind: a.kind, balancePaise: v, owedPaise: 0, valuedFromHoldings: true };
    }
    const bal = a.openingBalancePaise == null ? a.balancePaise : a.openingBalancePaise + (d.get(a.id) ?? 0);
    return { id: a.id, name: a.name, kind: a.kind, balancePaise: bal, owedPaise: 0, valuedFromHoldings: false };
  });
}

/** units x NAV in paise, rounded half up; BigInt because micro-units times micro-rupees passes 2^53. */
export function holdingPaise(unitsMicro: number, navMicro: number): number {
  const num = BigInt(Math.round(unitsMicro)) * BigInt(Math.round(navMicro));
  const den = 10_000_000_000n;
  return Number((num + den / 2n) / den);
}

/** Spends: money out that is not a move between own accounts. Income: money in that is not a move. */
export const isMove = (e: Entry): boolean => !!e.transferToAccountId;
export const isSpend = (e: Entry): boolean => e.direction === 'out' && !isMove(e);
export const isIncome = (e: Entry): boolean => e.direction === 'in' && !isMove(e);
