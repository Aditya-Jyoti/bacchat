/**
 * HomeSummary: everything the Home tiles show, computed in one pass over the entries so the tiles
 * do not each query the database. buildHomeSummary is pure (tested on its own); useHomeSummaryQuery
 * loads its inputs once per database change and HomeSummaryContext hands the result to the tiles.
 */
import { createContext, useContext } from 'react';

import type { Account, AccountKind, Entry } from '../../../data/db';
import { addMonths, dayOfMonth, daysInMonth, startOfDay, startOfMonth } from '../../../data/db/dates';
import { budgetPace, netWorth as netWorthQuery, upcoming as upcomingQuery, type BudgetPace, type NetWorth, type UpcomingItem } from '../../../data/db/queries';
import { goalTotals } from '../../../data/db/queries/goals';
import { ledger, type LedgerDebt } from '../../../data/db/queries/balances';
import { percentile } from '../../../lib/chartScale';
import { useDbQuery, useServices, type GoalWithTotal, type QueryResult } from '../../../services';
import { isOpenEnded, isReached } from '../../goals/goalTypes';
import { useBudget } from '../../you/budgetStore';
import { duesInsight, sampleSeriesFor, valuesAt, type DuesInsight } from '../liveData';

const DAY_MS = 86_400_000;
/** "All" never reaches further back than this many months. */
const MAX_MONTHS = 120;
/** Dues further away than this are not worth a heads-up yet. */
export const DUES_WINDOW_DAYS = 14;
/** A spend this many times the usual size (and at least BIG_PAISE) is called out. */
const UNUSUAL_FACTOR = 4;
const UNUSUAL_MIN_PAISE = 200000;
/** Days back that count as "just now" for the unusual spend rule. */
const UNUSUAL_RECENT_DAYS = 3;

export type HomeSummaryInput = {
  now: number;
  /** Every live entry, any date. */
  entries: readonly Entry[];
  net: NetWorth;
  accounts: readonly Account[];
  debts: readonly LedgerDebt[];
  categoryNames: ReadonlyMap<string, string>;
  budgets: readonly BudgetPace[];
  /** Budget id to the name it shows with (a named budget, or its category's name). */
  budgetNames: ReadonlyMap<string, string>;
  /** The overall monthly budget (k16) when set; it replaces the sum of the separate budgets. */
  overallBudgetPaise: number;
  goals: readonly GoalWithTotal[];
  upcoming: readonly UpcomingItem[];
  dues: DuesInsight | null;
  /** Sample mode: the design's net worth curve, one point per month. */
  sampleSeries?: { values: number[]; atMs: number[] } | null;
};

export type NetPoint = { atMs: number; paise: number };
export type CategorySlice = { id: string | null; name: string; paise: number; share: number };
export type DayFlow = { day: number; outPaise: number; inPaise: number; future: boolean };
export type MonthFlow = { atMs: number; inPaise: number; outPaise: number; keptPaise: number };
export type AccountRow = {
  id: string;
  name: string;
  kind: AccountKind;
  icon: string;
  note: string | null;
  /** What you own in it (bank, cash, funds, NPS); 0 for cards and loans. */
  balancePaise: number;
  /** What is owed on it (cards and loans). */
  owedPaise: number;
  limitPaise: number;
  dueDay: number | null;
  /** Spent from it this month (bank, cash, card). */
  spentPaise: number;
  /** Moved into it this month (SIPs into funds or NPS). */
  addedPaise: number;
};
export type Notice = { kind: 'budgetOver' | 'dues' | 'unusual'; priority: number; text: string; params: Record<string, string | number> };

export type HomeSummary = {
  now: number;
  netWorth: { netPaise: number; ownPaise: number; owePaise: number; monthly: NetPoint[] };
  budget: { has: boolean; limitPaise: number; spentPaise: number; leftPaise: number; usedRatio: number; monthRatio: number; daysLeft: number; ahead: boolean };
  kept: { inPaise: number; outPaise: number; keptPaise: number; rate: number | null };
  spending: {
    totalPaise: number;
    inPaise: number;
    averagePaise: number;
    today: number;
    daysInMonth: number;
    slices: CategorySlice[];
    /** The biggest category with its change against last month by the same day. */
    biggest: { name: string; paise: number; deltaPaise: number } | null;
    days: DayFlow[];
  };
  upcoming: { item: UpcomingItem; inDays: number; accountName: string | null } | null;
  notices: Notice[];
  /** Card dues facts behind the 'dues' notice (its words come from duesCopy or the AI). */
  dues: DuesInsight | null;
  cashFlow: MonthFlow[];
  ownOwe: {
    classes: { id: 'mf' | 'bank' | 'nps' | 'cash'; paise: number; share: number }[];
    spentByAccount: { id: string | null; name: string; kind: AccountKind | null; paise: number }[];
    spentTotalPaise: number;
    accounts: AccountRow[];
  };
  goals: { count: number; shown: { id: string; name: string; ratio: number; open: boolean; savedPaise: number }[] };
};

const isSpend = (e: Entry): boolean => e.direction === 'out' && !e.transferToAccountId;
const isIncome = (e: Entry): boolean => e.direction === 'in' && !e.transferToAccountId;

/** Month-end instants from the month of `fromMs` to the month of `now` (the last point is now). */
function monthEnds(fromMs: number, now: number): number[] {
  const first = startOfMonth(fromMs);
  const n = Math.min(MAX_MONTHS, Math.max(2, (new Date(now).getFullYear() - new Date(first).getFullYear()) * 12 + new Date(now).getMonth() - new Date(first).getMonth() + 1));
  const out: number[] = [];
  for (let k = n - 1; k >= 0; k--) out.push(k === 0 ? now : addMonths(now, -k + 1) - 1);
  return out;
}

const KIND_ORDER: Record<AccountKind, number> = { bank: 0, cash: 1, mf: 2, nps: 3, card: 4, loan: 5 };

function goalDeadline(g: GoalWithTotal): number {
  const d = g.goal.targetDate;
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return new Date(`${d}T12:00:00`).getTime();
  return Number.POSITIVE_INFINITY;
}

export function buildHomeSummary(input: HomeSummaryInput): HomeSummary {
  const { now, entries, net } = input;
  const monthStart = startOfMonth(now);
  const lastStart = addMonths(now, -1);
  const today = dayOfMonth(now);
  const nDays = daysInMonth(now);
  const flowStart = addMonths(now, -5);
  const recentFrom = startOfDay(now) - (UNUSUAL_RECENT_DAYS - 1) * DAY_MS;
  const usualFrom = startOfDay(now) - 90 * DAY_MS;

  // One pass: this month by day, category and account; last month to the same day by category;
  // six months of in and out; recent spends and the usual spend size.
  const outByDay = new Array<number>(nDays).fill(0);
  const inByDay = new Array<number>(nDays).fill(0);
  const byCat = new Map<string | null, number>();
  const lastByCat = new Map<string | null, number>();
  const byAccount = new Map<string | null, number>();
  const addedTo = new Map<string, number>();
  const flows = new Map<number, { in: number; out: number }>();
  const usualSizes: number[] = [];
  let recentBig: Entry | null = null;
  let monthOut = 0;
  let monthIn = 0;
  let earliest = now;
  for (const e of entries) {
    if (e.at < earliest) earliest = e.at;
    if (e.at > now) continue;
    if (e.at >= flowStart) {
      const key = startOfMonth(e.at);
      const f = flows.get(key) ?? { in: 0, out: 0 };
      if (isSpend(e)) f.out += e.amountPaise;
      else if (isIncome(e)) f.in += e.amountPaise;
      flows.set(key, f);
    }
    if (isSpend(e) && e.at >= usualFrom && e.at < recentFrom) usualSizes.push(e.amountPaise);
    if (isSpend(e) && e.at >= recentFrom && (!recentBig || e.amountPaise > recentBig.amountPaise)) recentBig = e;
    if (e.at >= monthStart) {
      const d = dayOfMonth(e.at) - 1;
      if (isSpend(e)) {
        outByDay[d] += e.amountPaise;
        monthOut += e.amountPaise;
        byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + e.amountPaise);
        byAccount.set(e.accountId ?? null, (byAccount.get(e.accountId ?? null) ?? 0) + e.amountPaise);
      } else if (isIncome(e)) {
        inByDay[d] += e.amountPaise;
        monthIn += e.amountPaise;
      } else if (e.transferToAccountId) {
        addedTo.set(e.transferToAccountId, (addedTo.get(e.transferToAccountId) ?? 0) + e.amountPaise);
      }
    } else if (e.at >= lastStart && isSpend(e) && dayOfMonth(e.at) <= today) {
      lastByCat.set(e.categoryId, (lastByCat.get(e.categoryId) ?? 0) + e.amountPaise);
    }
  }

  // Net worth, one point per month end, rebuilt backwards from today.
  const monthly: NetPoint[] = input.sampleSeries
    ? input.sampleSeries.values.map((paise, i) => ({ atMs: input.sampleSeries?.atMs[i] ?? now, paise }))
    : (() => {
        const points = monthEnds(earliest, now);
        const values = valuesAt(entries as Entry[], net.netPaise, points);
        return points.map((atMs, i) => ({ atMs, paise: values[i] }));
      })();

  // Budget: the overall budget when set, otherwise the budgeted categories and named budgets.
  const monthRatio = today / nDays;
  const limitPaise = input.overallBudgetPaise > 0 ? input.overallBudgetPaise : input.budgets.reduce((s, b) => s + b.limitPaise, 0);
  const budgetSpent = input.overallBudgetPaise > 0 ? monthOut : input.budgets.reduce((s, b) => s + b.spentPaise, 0);
  const usedRatio = limitPaise > 0 ? budgetSpent / limitPaise : 0;

  // Spending: top five categories and the rest together.
  const name = (id: string | null): string => (id ? input.categoryNames.get(id) : undefined) ?? '';
  const cats = [...byCat.entries()].map(([id, paise]) => ({ id, paise })).sort((a, b) => b.paise - a.paise);
  const slices: CategorySlice[] = cats.slice(0, 5).map((c) => ({ id: c.id, name: name(c.id), paise: c.paise, share: monthOut > 0 ? c.paise / monthOut : 0 }));
  const restPaise = cats.slice(5).reduce((s, c) => s + c.paise, 0);
  if (restPaise > 0) slices.push({ id: '__rest', name: '', paise: restPaise, share: restPaise / monthOut });
  const top = cats[0];
  const biggest = top ? { name: name(top.id), paise: top.paise, deltaPaise: top.paise - (lastByCat.get(top.id) ?? 0) } : null;

  // Coming up: the next thing leaving an account, on or after today.
  const dayStart = startOfDay(now);
  const ahead = input.upcoming.filter((u) => u.atMs >= dayStart);
  const nextOut = ahead.find((u) => u.direction === 'out' && !u.noAmount) ?? ahead.find((u) => u.direction === 'out') ?? ahead[0];
  const accountName = new Map(input.accounts.map((a) => [a.id, a.name] as const));

  // Noticed: rule results, highest priority first.
  const notices: Notice[] = [];
  for (const b of input.budgets) {
    if (b.spentPaise > b.limitPaise && b.limitPaise > 0) {
      notices.push({ kind: 'budgetOver', priority: 4 + (b.spentPaise - b.limitPaise) / b.limitPaise, text: 'noticeOver', params: { name: input.budgetNames.get(b.budgetId) ?? '', over: b.spentPaise - b.limitPaise } });
    }
  }
  if (input.dues && input.dues.days <= DUES_WINDOW_DAYS) notices.push({ kind: 'dues', priority: 3, text: 'dues', params: {} });
  if (recentBig && usualSizes.length >= 5) {
    const usual = percentile(usualSizes, 0.5);
    if (recentBig.amountPaise >= UNUSUAL_MIN_PAISE && recentBig.amountPaise >= usual * UNUSUAL_FACTOR) {
      notices.push({ kind: 'unusual', priority: 2, text: 'noticeUnusual', params: { amount: recentBig.amountPaise, merchant: recentBig.merchant, at: recentBig.at, usual: Math.round(usual) } });
    }
  }
  notices.sort((a, b) => b.priority - a.priority);

  // Six months of money in and out.
  const cashFlow: MonthFlow[] = [];
  for (let k = 5; k >= 0; k--) {
    const at = addMonths(now, -k);
    const f = flows.get(at) ?? { in: 0, out: 0 };
    cashFlow.push({ atMs: at, inPaise: f.in, outPaise: f.out, keptPaise: f.in - f.out });
  }

  // Own and owe.
  const classes = (['mf', 'bank', 'nps', 'cash'] as const)
    .map((id) => ({ id, paise: Math.max(0, net.ownBy[id]), share: net.ownPaise > 0 ? Math.max(0, net.ownBy[id]) / net.ownPaise : 0 }))
    .filter((c) => c.paise > 0)
    .sort((a, b) => b.paise - a.paise);
  const kindOf = new Map(input.accounts.map((a) => [a.id, a.kind] as const));
  const spentByAccount = [...byAccount.entries()]
    .map(([id, paise]) => ({ id, name: id ? accountName.get(id) ?? '' : '', kind: id ? kindOf.get(id) ?? null : null, paise }))
    .sort((a, b) => b.paise - a.paise);
  const debtOf = new Map(input.debts.map((d) => [d.accountId, d] as const));
  const rows: AccountRow[] = [...input.accounts]
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || b.balancePaise - a.balancePaise)
    .map((a) => {
      const debt = debtOf.get(a.id);
      const owes = a.kind === 'card' || a.kind === 'loan';
      return {
        id: a.id,
        name: a.name,
        kind: a.kind,
        icon: a.icon,
        note: a.note ?? null,
        balancePaise: owes ? 0 : a.balancePaise,
        owedPaise: owes ? Math.max(0, debt?.outstandingPaise ?? 0) : 0,
        limitPaise: debt?.limitPaise ?? 0,
        dueDay: debt?.dueDay ?? null,
        spentPaise: byAccount.get(a.id) ?? 0,
        addedPaise: addedTo.get(a.id) ?? 0,
      };
    });

  // Goals: the four closest to their deadline, open pots and reached goals last.
  const ordered = [...input.goals].sort((x, y) => {
    const rank = (g: GoalWithTotal): number => (isOpenEnded(g.total) ? 2 : isReached(g.total) ? 1 : 0);
    return rank(x) - rank(y) || goalDeadline(x) - goalDeadline(y);
  });

  return {
    now,
    netWorth: { netPaise: net.netPaise, ownPaise: net.ownPaise, owePaise: net.owePaise, monthly },
    budget: {
      has: limitPaise > 0,
      limitPaise,
      spentPaise: budgetSpent,
      leftPaise: limitPaise - budgetSpent,
      usedRatio,
      monthRatio,
      daysLeft: nDays - today,
      ahead: limitPaise > 0 && usedRatio > monthRatio,
    },
    kept: { inPaise: monthIn, outPaise: monthOut, keptPaise: monthIn - monthOut, rate: monthIn > 0 ? Math.max(0, (monthIn - monthOut) / monthIn) : null },
    spending: {
      totalPaise: monthOut,
      inPaise: monthIn,
      averagePaise: today > 0 ? Math.round(monthOut / today) : 0,
      today,
      daysInMonth: nDays,
      slices,
      biggest,
      days: outByDay.map((o, i) => ({ day: i + 1, outPaise: o, inPaise: inByDay[i], future: i + 1 > today })),
    },
    upcoming: nextOut
      ? { item: nextOut, inDays: Math.round((startOfDay(nextOut.atMs) - dayStart) / DAY_MS), accountName: nextOut.accountId ? accountName.get(nextOut.accountId) ?? null : null }
      : null,
    notices,
    dues: input.dues,
    cashFlow,
    ownOwe: { classes, spentByAccount, spentTotalPaise: monthOut, accounts: rows },
    goals: {
      count: input.goals.length,
      shown: ordered.slice(0, 4).map((g) => ({
        id: g.goal.id,
        name: g.goal.name,
        open: isOpenEnded(g.total),
        savedPaise: g.total.savedPaise,
        ratio: g.total.targetPaise > 0 ? g.total.savedPaise / g.total.targetPaise : 0,
      })),
    },
  };
}

/** Loads every input once per database change and builds the summary. */
export function useHomeSummaryQuery(): QueryResult<HomeSummary> {
  const services = useServices();
  const overall = useBudget((s) => s.totalPaise);
  return useDbQuery(
    async (db, now) => {
      const [entries, net, led, cats, budgets, budgetRows, goals, totals, upcoming, dues] = await Promise.all([
        db.entries.between(0, Number.MAX_SAFE_INTEGER),
        netWorthQuery(db),
        ledger(db, now),
        db.categories.list(),
        budgetPace(db, now),
        db.budgets.list(),
        db.goals.list(),
        goalTotals(db),
        upcomingQuery(db, now, 45),
        duesInsight(db, now),
      ]);
      const categoryNames = new Map(cats.map((c) => [c.id, c.name] as const));
      const budgetNames = new Map(budgetRows.map((b) => [b.id, b.name || categoryNames.get(b.categoryId) || ''] as const));
      const byId = new Map(totals.map((x) => [x.goalId, x] as const));
      const goalList: GoalWithTotal[] = goals.map((goal) => ({
        goal,
        total: byId.get(goal.id) ?? { goalId: goal.id, savedPaise: 0, targetPaise: goal.targetPaise, remainingPaise: goal.targetPaise, pct: 0, parts: [] },
      }));
      let sampleSeries: HomeSummaryInput['sampleSeries'] = null;
      if (services.isSample()) {
        const s = sampleSeriesFor(net.netPaise);
        sampleSeries = { values: s.values, atMs: s.values.map((_, i) => (i === s.values.length - 1 ? now : addMonths(now, i - s.values.length + 2) - 1)) };
      }
      return buildHomeSummary({
        now,
        entries,
        net,
        accounts: led.accounts,
        debts: led.debts,
        categoryNames,
        budgets,
        budgetNames,
        overallBudgetPaise: overall,
        goals: goalList,
        upcoming,
        dues,
        sampleSeries,
      });
    },
    [overall],
  );
}

export const HomeSummaryContext = createContext<HomeSummary | null>(null);

/** The summary for the tiles; null while it loads. */
export function useHomeSummary(): HomeSummary | null {
  return useContext(HomeSummaryContext);
}
