/** Read-only questions over one decrypted snapshot. Pure: no I/O, so they are tested directly. */
import { accountLines, dayKey, dayStart, isIncome, isMove, isSpend, monthKeyOf, resolveAccount, rupees } from './ledger.js';
import type { Entry, Snapshot } from './model.js';

const DAY = 86_400_000;
type Kind = 'spent' | 'received' | 'moved';
const kindOf = (e: Entry): Kind => (isMove(e) ? 'moved' : e.direction === 'in' ? 'received' : 'spent');

function names(s: Snapshot) {
  const cat = new Map(s.categories.map((c) => [c.id, c.name]));
  const acc = new Map(s.accounts.map((a) => [a.id, a.name]));
  return { cat: (id: string | null) => (id ? (cat.get(id) ?? 'Other') : 'No category'), acc: (id: string | null | undefined) => (id ? (acc.get(id) ?? null) : null) };
}

/** Inclusive day range in India time; defaults to the last `days` days ending today. */
export function range(from: string | undefined, to: string | undefined, now: number, days = 90): { start: number; end: number; from: string; to: string } {
  const toDay = to ?? dayKey(now);
  const fromDay = from ?? dayKey(dayStart(toDay) - (days - 1) * DAY);
  for (const d of [fromDay, toDay]) if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(dayStart(d))) throw new Error(`Dates look like 2026-11-28, not "${d}".`);
  const start = dayStart(fromDay);
  const end = dayStart(toDay) + DAY - 1;
  if (end < start) throw new Error('from must be on or before to.');
  return { start, end, from: fromDay, to: toDay };
}

function row(e: Entry, s: Snapshot, n: ReturnType<typeof names>) {
  const k = kindOf(e);
  const account = n.acc(resolveAccount(e, s));
  return {
    date: dayKey(e.at),
    time: new Date(e.at + 330 * 60_000).toISOString().slice(11, 16),
    kind: k,
    amount: rupees(e.amountPaise),
    payee: k === 'moved' ? `To ${n.acc(e.transferToAccountId) ?? 'another account'}` : e.merchant,
    ...(k === 'moved' ? {} : { category: n.cat(e.categoryId) }),
    ...(account ? { account } : {}),
    ...(e.note ? { note: e.note } : {}),
    source: e.sources.map((x) => x.kind).join('+') || 'hand',
    ...(e.status === 'toReview' ? { toReview: true } : {}),
  };
}

export function overview(s: Snapshot, now: number) {
  const lines = accountLines(s);
  const own = lines.filter((l) => l.owedPaise === 0).reduce((t, l) => t + l.balancePaise, 0);
  const owe = lines.reduce((t, l) => t + l.owedPaise, 0);
  const m = monthKeyOf(now);
  const prevStart = new Date(`${m}-01T00:00:00+05:30`);
  prevStart.setUTCMonth(prevStart.getUTCMonth() - 1);
  const pm = monthKeyOf(prevStart.getTime() + DAY);
  const spentIn = (mk: string) => s.entries.filter((e) => isSpend(e) && monthKeyOf(e.at) === mk).reduce((t, e) => t + e.amountPaise, 0);
  const goalSaved = s.allocations.reduce((t, a) => t + a.amountPaise, 0);
  return {
    backedUpAt: s.backedUpAt,
    today: dayKey(now),
    netWorth: rupees(own - owe),
    youOwn: rupees(own),
    youOwe: rupees(owe),
    accounts: lines.map((l) => ({ name: l.name, kind: l.kind, ...(l.kind === 'card' || l.kind === 'loan' ? { owed: rupees(l.owedPaise) } : { balance: rupees(l.balancePaise) }) })),
    setAsideForGoals: rupees(goalSaved),
    spentThisMonth: { month: m, amount: rupees(spentIn(m)) },
    spentLastMonth: { month: pm, amount: rupees(spentIn(pm)) },
    entriesToReview: s.entries.filter((e) => e.status === 'toReview').length,
    entries: s.entries.length,
  };
}

export function accounts(s: Snapshot) {
  const lines = accountLines(s);
  return lines.map((l) => {
    const a = s.accounts.find((x) => x.id === l.id)!;
    const debt = s.debts.find((d) => d.accountId === l.id);
    const held = s.holdings.filter((h) => h.accountId === l.id);
    const goals = s.allocations.filter((x) => x.accountId === l.id && x.amountPaise > 0);
    return {
      name: l.name,
      kind: l.kind,
      ...(a.last4 ? { last4: a.last4 } : {}),
      ...(debt ? { owed: rupees(l.owedPaise), limit: rupees(debt.limitPaise), billDay: debt.statementDay ?? null, dueDay: debt.dueDay } : { balance: rupees(l.balancePaise) }),
      ...(goals.length ? { inGoals: goals.map((g) => ({ goal: s.goals.find((x) => x.id === g.goalId)?.name ?? 'Goal', amount: rupees(g.amountPaise) })) } : {}),
      ...(held.length
        ? { holdings: held.map((h) => ({ name: h.name, schemeCode: h.schemeCode, units: h.unitsMicro / 1e6, nav: h.lastNavMicro == null ? null : h.lastNavMicro / 1e6, navDate: h.lastNavDate ?? null })) }
        : l.kind === 'mf' || l.kind === 'nps'
          ? { valueNote: 'Amount typed in by hand, not a live value.' }
          : {}),
      ...(a.note ? { note: a.note } : {}),
    };
  });
}

export type FindArgs = {
  from?: string;
  to?: string;
  text?: string;
  category?: string;
  account?: string;
  kind?: Kind | 'any';
  minAmount?: number;
  maxAmount?: number;
  sort?: 'newest' | 'oldest' | 'largest';
  limit?: number;
};

export function findEntries(s: Snapshot, a: FindArgs, now: number) {
  const r = range(a.from, a.to, now, 90);
  const n = names(s);
  const text = a.text?.trim().toLowerCase();
  const cat = a.category?.trim().toLowerCase();
  const acc = a.account?.trim().toLowerCase();
  const found = s.entries.filter((e) => {
    if (e.at < r.start || e.at > r.end) return false;
    if (a.kind && a.kind !== 'any' && kindOf(e) !== a.kind) return false;
    if (a.minAmount != null && e.amountPaise < a.minAmount * 100) return false;
    if (a.maxAmount != null && e.amountPaise > a.maxAmount * 100) return false;
    if (cat && !n.cat(e.categoryId).toLowerCase().includes(cat)) return false;
    if (acc) {
      const names2 = [n.acc(resolveAccount(e, s)), n.acc(e.transferToAccountId)].filter(Boolean).map((x) => x!.toLowerCase());
      if (!names2.some((x) => x.includes(acc))) return false;
    }
    if (text && ![e.merchant, e.note ?? '', n.cat(e.categoryId)].some((f) => f.toLowerCase().includes(text))) return false;
    return true;
  });
  const sort = a.sort ?? 'newest';
  found.sort((x, y) => (sort === 'largest' ? y.amountPaise - x.amountPaise : sort === 'oldest' ? x.at - y.at : y.at - x.at));
  const limit = Math.min(Math.max(1, a.limit ?? 50), 300);
  const total = (k: Kind) => rupees(found.filter((e) => kindOf(e) === k).reduce((t, e) => t + e.amountPaise, 0));
  return {
    from: r.from,
    to: r.to,
    matched: found.length,
    shown: Math.min(limit, found.length),
    totals: { spent: total('spent'), received: total('received'), moved: total('moved') },
    entries: found.slice(0, limit).map((e) => row(e, s, n)),
  };
}

export type SpendArgs = { from?: string; to?: string; groupBy?: 'category' | 'payee' | 'account' | 'day' | 'month'; top?: number };

export function spending(s: Snapshot, a: SpendArgs, now: number) {
  const r = range(a.from, a.to, now, 30);
  const n = names(s);
  const by = a.groupBy ?? 'category';
  const key = (e: Entry): string =>
    by === 'category' ? n.cat(e.categoryId) : by === 'payee' ? e.merchant.trim() : by === 'account' ? (n.acc(resolveAccount(e, s)) ?? 'Unknown') : by === 'day' ? dayKey(e.at) : monthKeyOf(e.at);
  const groups = new Map<string, { total: number; count: number; biggest: Entry }>();
  let total = 0;
  for (const e of s.entries) {
    if (!isSpend(e) || e.at < r.start || e.at > r.end) continue;
    total += e.amountPaise;
    const k = key(e);
    const g = groups.get(k) ?? { total: 0, count: 0, biggest: e };
    g.total += e.amountPaise;
    g.count += 1;
    if (e.amountPaise > g.biggest.amountPaise) g.biggest = e;
    groups.set(k, g);
  }
  const ordered = [...groups.entries()].sort((x, y) => (by === 'day' || by === 'month' ? (x[0] < y[0] ? -1 : 1) : y[1].total - x[1].total));
  const top = Math.min(Math.max(1, a.top ?? 25), 200);
  return {
    from: r.from,
    to: r.to,
    groupBy: by,
    totalSpent: rupees(total),
    groups: ordered.slice(0, top).map(([k, g]) => ({
      [by]: k,
      amount: rupees(g.total),
      share: total ? Math.round((g.total * 1000) / total) / 10 : 0,
      entries: g.count,
      biggest: { payee: g.biggest.merchant, amount: rupees(g.biggest.amountPaise), date: dayKey(g.biggest.at), ...(g.biggest.note ? { note: g.biggest.note } : {}) },
    })),
    ...(ordered.length > top ? { more: ordered.length - top } : {}),
  };
}

export function cashFlow(s: Snapshot, months: number, now: number) {
  const out: { month: string; in: number; out: number; net: number }[] = [];
  const cur = new Date(`${monthKeyOf(now)}-15T00:00:00+05:30`);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(cur);
    d.setUTCMonth(d.getUTCMonth() - i);
    const mk = monthKeyOf(d.getTime());
    const inn = s.entries.filter((e) => isIncome(e) && monthKeyOf(e.at) === mk).reduce((t, e) => t + e.amountPaise, 0);
    const o = s.entries.filter((e) => isSpend(e) && monthKeyOf(e.at) === mk).reduce((t, e) => t + e.amountPaise, 0);
    out.push({ month: mk, in: rupees(inn), out: rupees(o), net: rupees(inn - o) });
  }
  return { months: out, note: 'Moves between your own accounts (card bill payments, transfers, investing) are not counted as in or out.' };
}

export function goals(s: Snapshot) {
  return s.goals.map((g) => {
    const saved = s.allocations.filter((a) => a.goalId === g.id).reduce((t, a) => t + a.amountPaise, 0);
    return {
      name: g.name,
      saved: rupees(saved),
      ...(g.targetPaise > 0 ? { target: rupees(g.targetPaise), remaining: rupees(Math.max(0, g.targetPaise - saved)), percent: Math.round((saved * 100) / g.targetPaise) } : { target: null }),
      ...(g.targetDate ? { by: g.targetDate } : {}),
      heldIn: s.accounts.find((a) => a.id === g.accountId)?.name ?? null,
    };
  });
}
