import type { Account, Entry } from '../../../../data/db';
import type { BudgetPace, NetWorth, UpcomingItem } from '../../../../data/db/queries';
import type { LedgerDebt } from '../../../../data/db/queries/balances';
import type { GoalWithTotal } from '../../../../services';
import type { DuesInsight } from '../../liveData';
import { buildHomeSummary, type HomeSummaryInput } from '../homeSummary';
import { changeOver, pointsFor } from '../NetWorthTile';
import { relativeDay } from '../SmallTiles';

const NOW = new Date(2026, 9, 24, 12).getTime();
const at = (m: number, d: number, h = 10): number => new Date(2026, m, d, h).getTime();

let seq = 0;
function e(p: Partial<Entry> & { amountPaise: number; at: number }): Entry {
  seq += 1;
  return {
    id: `e${seq}`,
    updatedAt: 0,
    direction: 'out',
    merchant: 'Shop',
    categoryId: null,
    accountId: null,
    method: 'upi',
    sources: [],
    status: 'confirmed',
    aiAdded: false,
    ...p,
  } as Entry;
}

const NET: NetWorth = { ownPaise: 1_000_000, owePaise: 0, netPaise: 1_000_000, ownBy: { bank: 1_000_000, cash: 0, mf: 0, nps: 0 }, debts: [] };

function input(over: Partial<HomeSummaryInput> = {}): HomeSummaryInput {
  return {
    now: NOW,
    entries: [],
    net: NET,
    accounts: [],
    debts: [],
    categoryNames: new Map(),
    budgets: [],
    budgetNames: new Map(),
    overallBudgetPaise: 0,
    goals: [],
    upcoming: [],
    dues: null,
    ...over,
  };
}

function pace(budgetId: string, limitPaise: number, spentPaise: number): BudgetPace {
  return { budgetId, categoryId: budgetId, limitPaise, spentPaise, leftPaise: limitPaise - spentPaise, usedRatio: spentPaise / limitPaise, expectedPaise: 0, projectedPaise: 0, daysLeft: 7, perDayPaise: 0 } as BudgetPace;
}

function account(id: string, kind: Account['kind'], balancePaise = 0, name = id): Account {
  return { id, updatedAt: 0, name, kind, balancePaise, icon: 'x' } as Account;
}

function goal(id: string, savedPaise: number, targetPaise: number, targetDate: string | null = null): GoalWithTotal {
  return {
    goal: { id, updatedAt: 0, name: id, icon: 'flag', targetPaise, targetDate },
    total: { goalId: id, savedPaise, targetPaise, remainingPaise: targetPaise - savedPaise, pct: 0, parts: [] },
  } as GoalWithTotal;
}

function item(atMs: number, direction: 'in' | 'out', title: string, accountId: string | null = null, noAmount = false): UpcomingItem {
  return { date: '', atMs, title, icon: 'x', amountPaise: 300000, direction, kind: 'bill', recurringId: null, accountId, noAmount } as UpcomingItem;
}

const DUES: DuesInsight = { count: 1, totalPaise: 2_000_000, days: 5, bankName: 'HDFC', bankPaise: 5_000_000 };

describe('buildHomeSummary: kept', () => {
  it('keeps income minus out and the rate', () => {
    const s = buildHomeSummary(input({ entries: [e({ amountPaise: 100_000, at: at(9, 1), direction: 'in' }), e({ amountPaise: 30_000, at: at(9, 5) })] }));
    expect(s.kept).toEqual({ inPaise: 100_000, outPaise: 30_000, keptPaise: 70_000, rate: 0.7 });
  });
  it('floors the rate at 0 when more went out', () => {
    const s = buildHomeSummary(input({ entries: [e({ amountPaise: 10_000, at: at(9, 1), direction: 'in' }), e({ amountPaise: 30_000, at: at(9, 5) })] }));
    expect(s.kept.keptPaise).toBe(-20_000);
    expect(s.kept.rate).toBe(0);
  });
  it('has no rate without income', () => {
    const s = buildHomeSummary(input({ entries: [e({ amountPaise: 30_000, at: at(9, 5) })] }));
    expect(s.kept.rate).toBeNull();
  });
  it('ignores moves between your own accounts and last month', () => {
    const s = buildHomeSummary(
      input({
        entries: [
          e({ amountPaise: 50_000, at: at(9, 2), direction: 'in', transferToAccountId: 'b2' }),
          e({ amountPaise: 50_000, at: at(9, 2), transferToAccountId: 'b2' }),
          e({ amountPaise: 9_000, at: at(8, 20) }),
        ],
      }),
    );
    expect(s.kept).toEqual({ inPaise: 0, outPaise: 0, keptPaise: 0, rate: null });
  });
});

describe('buildHomeSummary: budget', () => {
  it('is ahead when the used share passes the share of the month gone', () => {
    const s = buildHomeSummary(input({ budgets: [pace('b1', 10_000, 9_000)] }));
    expect(s.budget.has).toBe(true);
    expect(s.budget.usedRatio).toBeCloseTo(0.9);
    expect(s.budget.monthRatio).toBeCloseTo(24 / 31);
    expect(s.budget.daysLeft).toBe(7);
    expect(s.budget.leftPaise).toBe(1_000);
    expect(s.budget.ahead).toBe(true);
  });
  it('is not ahead when behind the month', () => {
    const s = buildHomeSummary(input({ budgets: [pace('b1', 10_000, 2_000), pace('b2', 10_000, 3_000)] }));
    expect(s.budget.limitPaise).toBe(20_000);
    expect(s.budget.spentPaise).toBe(5_000);
    expect(s.budget.ahead).toBe(false);
  });
  it('uses the overall budget and all of the month\'s spending when set', () => {
    const s = buildHomeSummary(input({ overallBudgetPaise: 100_000, budgets: [pace('b1', 10_000, 9_000)], entries: [e({ amountPaise: 50_000, at: at(9, 3) })] }));
    expect(s.budget.limitPaise).toBe(100_000);
    expect(s.budget.spentPaise).toBe(50_000);
    expect(s.budget.usedRatio).toBe(0.5);
    expect(s.budget.ahead).toBe(false);
  });
  it('has no budget with nothing set', () => {
    const s = buildHomeSummary(input());
    expect(s.budget.has).toBe(false);
    expect(s.budget.ahead).toBe(false);
  });
});

describe('buildHomeSummary: spending', () => {
  const cats = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];
  const names = new Map(cats.map((c) => [c, `Cat ${c}`] as const));
  const entries = [
    ...cats.map((c, i) => e({ amountPaise: (7 - i) * 10_000, at: at(9, 2 + i), categoryId: c })),
    e({ amountPaise: 20_000, at: at(8, 10), categoryId: 'c1' }),
    e({ amountPaise: 50_000, at: at(8, 28), categoryId: 'c1' }),
  ];
  const s = buildHomeSummary(input({ entries, categoryNames: names }));

  it('shows the top five and the rest together', () => {
    expect(s.spending.slices).toHaveLength(6);
    expect(s.spending.slices.slice(0, 5).map((x) => x.id)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
    expect(s.spending.slices[5]).toMatchObject({ id: '__rest', paise: 30_000 });
    expect(s.spending.slices[0].name).toBe('Cat c1');
    expect(s.spending.slices.reduce((t, x) => t + x.share, 0)).toBeCloseTo(1);
    expect(s.spending.totalPaise).toBe(280_000);
  });
  it('compares the biggest category with last month by the same day', () => {
    expect(s.spending.biggest).toEqual({ name: 'Cat c1', paise: 70_000, deltaPaise: 50_000 });
  });
  it('has no rest slice with five or fewer categories', () => {
    const few = buildHomeSummary(input({ entries: [e({ amountPaise: 100, at: at(9, 1), categoryId: 'a' })] }));
    expect(few.spending.slices.map((x) => x.id)).toEqual(['a']);
    expect(buildHomeSummary(input()).spending.biggest).toBeNull();
  });
  it('splits the month by day, in and out, without moves', () => {
    const d = buildHomeSummary(
      input({
        entries: [
          e({ amountPaise: 500, at: at(9, 3) }),
          e({ amountPaise: 1_000, at: at(9, 3), direction: 'in' }),
          e({ amountPaise: 9_999, at: at(9, 3), transferToAccountId: 'b2' }),
        ],
      }),
    ).spending;
    expect(d.days).toHaveLength(31);
    expect(d.days[2]).toEqual({ day: 3, outPaise: 500, inPaise: 1_000, future: false });
    expect(d.days[23].future).toBe(false);
    expect(d.days[24].future).toBe(true);
    expect(d.totalPaise).toBe(500);
    expect(d.inPaise).toBe(1_000);
    expect(d.averagePaise).toBe(Math.round(500 / 24));
    expect(d.today).toBe(24);
    expect(d.daysInMonth).toBe(31);
  });
});

describe('buildHomeSummary: cash flow', () => {
  it('covers six months ending this month with what was kept', () => {
    const s = buildHomeSummary(
      input({
        entries: [
          e({ amountPaise: 1_000, at: at(5, 10), direction: 'in' }),
          e({ amountPaise: 400, at: at(5, 12) }),
          e({ amountPaise: 777, at: at(5, 12), transferToAccountId: 'x' }),
          e({ amountPaise: 99_999, at: at(3, 12) }),
        ],
      }),
    );
    expect(s.cashFlow).toHaveLength(6);
    expect(s.cashFlow[0].atMs).toBe(new Date(2026, 4, 1).getTime());
    expect(s.cashFlow[5].atMs).toBe(new Date(2026, 9, 1).getTime());
    expect(s.cashFlow[1]).toEqual({ atMs: new Date(2026, 5, 1).getTime(), inPaise: 1_000, outPaise: 400, keptPaise: 600 });
    expect(s.cashFlow.reduce((t, m) => t + m.outPaise, 0)).toBe(400);
  });
});

describe('buildHomeSummary: own and owe', () => {
  const accounts = [account('c1', 'card', 0, 'ICICI'), account('m1', 'mf', 200_000, 'Funds'), account('b1', 'bank', 500_000, 'HDFC')];
  const debts = [{ id: 'd1', updatedAt: 0, accountId: 'c1', dueDay: 5, outstandingPaise: 14_820, limitPaise: 2_000_000 } as LedgerDebt];
  const net: NetWorth = { ownPaise: 700_000, owePaise: 14_820, netPaise: 685_180, ownBy: { bank: 500_000, cash: 0, mf: 200_000, nps: 0 }, debts: [] };
  const s = buildHomeSummary(
    input({
      net,
      accounts,
      debts,
      entries: [
        e({ amountPaise: 1_000, at: at(9, 2), accountId: 'b1' }),
        e({ amountPaise: 2_000, at: at(9, 3), accountId: 'c1' }),
        e({ amountPaise: 500, at: at(9, 4), accountId: 'c1' }),
        e({ amountPaise: 800_000, at: at(9, 5), accountId: 'b1', transferToAccountId: 'm1' }),
        e({ amountPaise: 300, at: at(9, 6) }),
      ],
    }),
  ).ownOwe;

  it('splits what you own by class, largest first', () => {
    expect(s.classes.map((c) => c.id)).toEqual(['bank', 'mf']);
    expect(s.classes[0].share).toBeCloseTo(500 / 700);
  });
  it('sums this month\'s spends by account', () => {
    expect(s.spentByAccount).toEqual([
      { id: 'c1', name: 'ICICI', kind: 'card', paise: 2_500 },
      { id: 'b1', name: 'HDFC', kind: 'bank', paise: 1_000 },
      { id: null, name: '', kind: null, paise: 300 },
    ]);
    expect(s.spentTotalPaise).toBe(3_800);
  });
  it('lists accounts bank first and cards with what is owed', () => {
    expect(s.accounts.map((a) => a.id)).toEqual(['b1', 'm1', 'c1']);
    const card = s.accounts[2];
    expect(card).toMatchObject({ owedPaise: 14_820, limitPaise: 2_000_000, dueDay: 5, balancePaise: 0, spentPaise: 2_500 });
    expect(s.accounts[0]).toMatchObject({ balancePaise: 500_000, owedPaise: 0, spentPaise: 1_000, dueDay: null });
    expect(s.accounts[1].addedPaise).toBe(800_000);
  });
});

describe('buildHomeSummary: goals', () => {
  it('shows four, nearest deadline first, reached and open pots last', () => {
    const s = buildHomeSummary(
      input({
        goals: [
          goal('open', 731, 0),
          goal('done', 100, 100, '2026-11-01'),
          goal('late', 10, 100, '2027-06-01'),
          goal('nodate', 10, 100, 'someday'),
          goal('soon', 50, 100, '2026-12-01'),
        ],
      }),
    ).goals;
    expect(s.count).toBe(5);
    expect(s.shown.map((g) => g.id)).toEqual(['soon', 'late', 'nodate', 'done']);
    expect(s.shown[0].ratio).toBe(0.5);
    expect(s.shown[3].open).toBe(false);
  });
  it('gives an open pot a zero ratio', () => {
    const s = buildHomeSummary(input({ goals: [goal('open', 731, 0)] })).goals;
    expect(s.shown[0]).toMatchObject({ open: true, ratio: 0, savedPaise: 731 });
  });
});

describe('buildHomeSummary: notices', () => {
  const usual = Array.from({ length: 5 }, (_, i) => e({ amountPaise: 10_000, at: at(8, 5 + i) }));
  const big = e({ amountPaise: 300_000, at: at(9, 23), merchant: 'Croma' });

  it('orders budget over, then dues, then an unusual spend', () => {
    const s = buildHomeSummary(
      input({ budgets: [pace('b1', 1_000, 1_500)], budgetNames: new Map([['b1', 'Eating out']]), dues: DUES, entries: [...usual, big] }),
    );
    expect(s.notices.map((n) => n.kind)).toEqual(['budgetOver', 'dues', 'unusual']);
    expect(s.notices[0].params).toEqual({ name: 'Eating out', over: 500 });
    expect(s.notices[2].params).toMatchObject({ amount: 300_000, merchant: 'Croma', usual: 10_000 });
    expect(s.dues).toBe(DUES);
  });
  it('drops dues more than two weeks away', () => {
    const s = buildHomeSummary(input({ dues: { ...DUES, days: 20 } }));
    expect(s.notices).toEqual([]);
  });
  it('needs five usual spends before calling one unusual', () => {
    const s = buildHomeSummary(input({ entries: [...usual.slice(0, 4), big] }));
    expect(s.notices).toEqual([]);
  });
  it('does not call a normal-sized spend unusual', () => {
    const s = buildHomeSummary(input({ entries: [...usual, e({ amountPaise: 30_000, at: at(9, 23) })] }));
    expect(s.notices).toEqual([]);
  });
  it('puts the bigger overspend first', () => {
    const s = buildHomeSummary(input({ budgets: [pace('a', 1_000, 1_100), pace('b', 1_000, 3_000)] }));
    expect(s.notices.map((n) => n.params.over)).toEqual([2_000, 100]);
  });
});

describe('buildHomeSummary: coming up', () => {
  const accounts = [account('sbi', 'bank', 0, 'SBI Salary')];
  it('picks the next item leaving an account on or after today', () => {
    const s = buildHomeSummary(
      input({
        accounts,
        upcoming: [item(at(9, 23), 'out', 'Past'), item(at(9, 24, 8), 'in', 'Pay'), item(at(9, 27), 'out', 'SIP', 'sbi')],
      }),
    );
    expect(s.upcoming).toMatchObject({ inDays: 3, accountName: 'SBI Salary' });
    expect(s.upcoming?.item.title).toBe('SIP');
  });
  it('counts today as zero days', () => {
    const s = buildHomeSummary(input({ upcoming: [item(at(9, 24, 9), 'out', 'Rent')] }));
    expect(s.upcoming).toMatchObject({ inDays: 0, accountName: null });
  });
  it('prefers an amount, then any out, then anything', () => {
    expect(buildHomeSummary(input({ upcoming: [item(at(9, 25), 'out', 'Date', null, true), item(at(9, 26), 'out', 'Bill')] })).upcoming?.item.title).toBe('Bill');
    expect(buildHomeSummary(input({ upcoming: [item(at(9, 25), 'out', 'Date', null, true)] })).upcoming?.item.title).toBe('Date');
    expect(buildHomeSummary(input({ upcoming: [item(at(9, 25), 'in', 'Pay')] })).upcoming?.item.title).toBe('Pay');
    expect(buildHomeSummary(input()).upcoming).toBeNull();
  });
});

describe('buildHomeSummary: net worth', () => {
  it('has one point per month from the earliest entry, ending on today\'s figure', () => {
    const s = buildHomeSummary(
      input({ entries: [e({ amountPaise: 5_000, at: at(8, 15), direction: 'in' }), e({ amountPaise: 1_000, at: at(9, 2) }), e({ amountPaise: 100, at: at(7, 5) })] }),
    ).netWorth;
    expect(s.monthly).toHaveLength(3);
    expect(s.monthly[2]).toEqual({ atMs: NOW, paise: 1_000_000 });
    expect(s.monthly[1].paise).toBe(1_001_000);
    expect(s.monthly[0].paise).toBe(996_000);
    expect(s.monthly[0].atMs).toBe(new Date(2026, 8, 1).getTime() - 1);
    expect(s).toMatchObject({ netPaise: 1_000_000, ownPaise: 1_000_000, owePaise: 0 });
  });
  it('has two flat points with no entries', () => {
    const s = buildHomeSummary(input()).netWorth;
    expect(s.monthly.map((p) => p.paise)).toEqual([1_000_000, 1_000_000]);
  });
  it('uses the sample curve when given', () => {
    const s = buildHomeSummary(input({ sampleSeries: { values: [1, 2, 3], atMs: [10, 20, 30] } })).netWorth;
    expect(s.monthly).toEqual([
      { atMs: 10, paise: 1 },
      { atMs: 20, paise: 2 },
      { atMs: 30, paise: 3 },
    ]);
  });
});

describe('net worth ranges', () => {
  const monthly = Array.from({ length: 20 }, (_, i) => ({ atMs: i, paise: 100 + i }));
  it('slices 6M, 1Y and All', () => {
    expect(pointsFor(monthly, '6M')).toHaveLength(7);
    expect(pointsFor(monthly, '1Y')).toHaveLength(13);
    expect(pointsFor(monthly, 'All')).toHaveLength(20);
    expect(pointsFor(monthly.slice(0, 3), '1Y')).toHaveLength(3);
  });
  it('measures change from the first point', () => {
    expect(changeOver([{ atMs: 0, paise: 100 }, { atMs: 1, paise: 150 }])).toEqual({ deltaPaise: 50, ratio: 0.5 });
    expect(changeOver([{ atMs: 0, paise: 0 }, { atMs: 1, paise: 150 }])).toEqual({ deltaPaise: 150, ratio: null });
    expect(changeOver([{ atMs: 0, paise: 100 }])).toEqual({ deltaPaise: 0, ratio: null });
  });
});

describe('relativeDay', () => {
  it('says today, tomorrow or in n days', () => {
    expect(relativeDay(0)).toBe('Today');
    expect(relativeDay(-1)).toBe('Today');
    expect(relativeDay(1)).toBe('Tomorrow');
    expect(relativeDay(5)).toBe('In 5 days');
  });
});
