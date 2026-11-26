/** k1 Home tiles: Money in & out and Goals, from hand-built summaries. */
import React from 'react';
import { fireEvent, within } from '@testing-library/react-native';

import { renderWithTheme } from '../../../../testUtils';
import { CashFlowTile, cashFlowSubtitle } from '../CashFlowTile';
import { GoalsTile } from '../GoalsTile';
import type { HomeSummary, MonthFlow } from '../homeSummary';

const L = 1e7; // one lakh in paise
const month = (m: number, inP: number, outP: number): MonthFlow => ({ atMs: new Date(2026, m, 1).getTime(), inPaise: inP, outPaise: outP, keptPaise: inP - outP });

function summary(over: Partial<HomeSummary>): HomeSummary {
  return { cashFlow: [], goals: { count: 0, shown: [] }, ...over } as unknown as HomeSummary;
}

const flows = [month(4, 1.1 * L, 0.82 * L), month(5, 1.1 * L, 0.89 * L), month(6, 1.16 * L, 0.77 * L), month(7, 1.1 * L, 1.0 * L), month(8, 1.1 * L, 0.86 * L), month(9, 1.26 * L, 0.74 * L)];

describe.each(['light', 'dark'] as const)('Home tiles: money in & out, goals (%s)', (mode) => {
  it('says the current month was the best for saving and shows kept per month', () => {
    const { getByText, getByTestId } = renderWithTheme(<CashFlowTile data={summary({ cashFlow: flows })} onPress={jest.fn()} onLongPress={jest.fn()} />, mode);
    expect(getByText('October was your best month for saving')).toBeTruthy();
    expect(within(getByTestId('kept-May')).getByText('\u20B928k')).toBeTruthy();
    expect(within(getByTestId('kept-Oct')).getByText('\u20B952k')).toBeTruthy();
    expect(getByText('Bottom row: what you kept each month (in minus out).')).toBeTruthy();
  });

  it('shows a plain minus for a month where more went out', () => {
    const { getByTestId } = renderWithTheme(<CashFlowTile data={summary({ cashFlow: [...flows.slice(0, 5), month(9, 0.5 * L, 0.6 * L)] })} onPress={jest.fn()} onLongPress={jest.fn()} />, mode);
    expect(within(getByTestId('kept-Oct')).getByText('-\u20B910k')).toBeTruthy();
  });

  it('shows four goal rings with percents and names, and opens Goals', () => {
    const onPress = jest.fn();
    const shown = [
      { id: 'a', name: 'Goa with friends', ratio: 0.63, open: false, savedPaise: 1 },
      { id: 'b', name: 'Emergency fund', ratio: 0.8, open: false, savedPaise: 1 },
      { id: 'c', name: 'Diwali gifts', ratio: 0.75, open: false, savedPaise: 1 },
      { id: 'd', name: 'New laptop', ratio: 0.25, open: false, savedPaise: 1 },
    ];
    const { getByText, getByTestId } = renderWithTheme(<GoalsTile data={summary({ goals: { count: 5, shown } })} onPress={onPress} onLongPress={jest.fn()} />, mode);
    expect(getByText('5 goals')).toBeTruthy();
    for (const [name, pct] of [['Goa with friends', '63%'], ['Emergency fund', '80%'], ['Diwali gifts', '75%'], ['New laptop', '25%']]) {
      expect(getByText(name)).toBeTruthy();
      expect(getByText(pct)).toBeTruthy();
    }
    fireEvent.press(getByTestId('goals-see-all'));
    expect(onPress).toHaveBeenCalled();
  });

  it('says there are no goals yet', () => {
    const { getByText } = renderWithTheme(<GoalsTile data={summary({})} onPress={jest.fn()} onLongPress={jest.fn()} />, mode);
    expect(getByText('No goals yet. Start one in Goals.')).toBeTruthy();
  });
});

describe('cashFlowSubtitle', () => {
  it('sums kept when this month is not the best', () => {
    expect(cashFlowSubtitle([month(8, 2 * L, L), month(9, L, 0.9 * L)])).toBe('You kept \u20B91,10,000 over six months');
  });
  it('says more went out when the total is negative', () => {
    expect(cashFlowSubtitle([month(8, L, 2 * L), month(9, L, L)])).toBe('More went out than came in over six months');
  });
});
