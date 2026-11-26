/** k1 Spending tile: legend, biggest-category callout, clamped outlier day, empty month. */
import { fireEvent } from '@testing-library/react-native';
import React from 'react';

import { renderWithTheme } from '../../../../testUtils';
import type { HomeSummary } from '../homeSummary';
import { SpendingTile, dailyCap, dayLabels } from '../SpendingTile';

const NOW = new Date(2026, 9, 24, 18, 0).getTime();

function summary(over: Partial<HomeSummary['spending']> = {}): HomeSummary {
  const days = Array.from({ length: 31 }, (_, i) => ({
    day: i + 1,
    outPaise: i + 1 <= 24 && (i + 1) % 2 === 0 ? 150000 + i * 1000 : 0,
    inPaise: i + 1 === 1 ? 12600000 : 0,
    future: i + 1 > 24,
  }));
  return {
    now: NOW,
    spending: {
      totalPaise: 3124000,
      inPaise: 12864900,
      averagePaise: 130200,
      today: 24,
      daysInMonth: 31,
      slices: [
        { id: 'eat', name: 'Eating out', paise: 664000, share: 0.21 },
        { id: 'groc', name: 'Groceries', paise: 620000, share: 0.2 },
        { id: '__rest', name: '', paise: 500000, share: 0.16 },
      ],
      biggest: { name: 'Eating out', paise: 664000, deltaPaise: 82000 },
      days,
      ...over,
    },
  } as unknown as HomeSummary;
}

describe('SpendingTile (k1)', () => {
  it.each(['light', 'dark'] as const)('shows legend, callout and clamps the salary day (%s)', (mode) => {
    const onPress = jest.fn();
    const { getByTestId, getByText } = renderWithTheme(<SpendingTile data={summary()} onPress={onPress} onLongPress={() => undefined} />, mode);
    expect(getByText('October so far')).toBeTruthy();
    expect(getByTestId('spend-legend-Eating out')).toBeTruthy();
    expect(getByTestId('spend-legend-Everything else')).toBeTruthy();
    expect(getByText('21%')).toBeTruthy();
    expect(getByText(/is your biggest category at \u20B96,640, \u20B9820 more than September by this point\./)).toBeTruthy();
    expect(getByText(/Day 1 \(\u20B91,26,000\) runs off the top\./)).toBeTruthy();
    fireEvent.press(getByTestId('spend-see-all'));
    expect(onPress).toHaveBeenCalled();
  });

  it('draws a break mark on the clamped day once laid out', () => {
    const { getByTestId, UNSAFE_root } = renderWithTheme(<SpendingTile data={summary()} onPress={() => undefined} onLongPress={() => undefined} />);
    const plot = UNSAFE_root.findAll((n) => typeof n.props.onLayout === 'function').pop();
    expect(plot).toBeTruthy();
    fireEvent(plot as never, 'layout', { nativeEvent: { layout: { width: 300, height: 110 } } });
    expect(getByTestId('day-break-1')).toBeTruthy();
  });

  it('says nothing was spent in an empty month', () => {
    const days = Array.from({ length: 31 }, (_, i) => ({ day: i + 1, outPaise: 0, inPaise: 0, future: i + 1 > 24 }));
    const { getByText, queryByTestId } = renderWithTheme(
      <SpendingTile data={summary({ totalPaise: 0, inPaise: 0, slices: [], biggest: null, days })} onPress={() => undefined} onLongPress={() => undefined} />,
    );
    expect(getByText('Nothing spent this month yet.')).toBeTruthy();
    expect(queryByTestId('spend-donut')).toBeNull();
    expect(queryByTestId('spend-days')).toBeNull();
  });

  it('caps near the 95th percentile and labels the right days', () => {
    expect(dailyCap(summary().spending.days)).toBeLessThan(12600000);
    expect(dayLabels(24, 31).map((l) => l.day)).toEqual([1, 5, 10, 15, 20, 24, 31]);
    expect(dayLabels(21, 31).map((l) => l.day)).toEqual([1, 5, 10, 15, 21, 31]);
    expect(dayLabels(30, 31).map((l) => l.day)).toEqual([1, 5, 10, 15, 20, 30]);
  });
});
