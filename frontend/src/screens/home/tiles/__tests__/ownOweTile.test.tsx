/** k1 Own & owe tile: folded shows only the split; opened adds spend per account and the account list. */
import React from 'react';
import { act, fireEvent } from '@testing-library/react-native';

import { renderWithTheme } from '../../../../testUtils';
import { useHomeCollapsed } from '../../sections/HomeSection';
import type { HomeSummary } from '../homeSummary';
import { OwnOweTile } from '../OwnOweTile';

const NOW = new Date(2026, 9, 24, 18, 0).getTime();

function summary(): HomeSummary {
  return {
    now: NOW,
    ownOwe: {
      classes: [
        { id: 'mf', paise: 98640000, share: 0.535 },
        { id: 'bank', paise: 53115000, share: 0.288 },
        { id: 'nps', paise: 31280000, share: 0.17 },
        { id: 'cash', paise: 1200000, share: 0.007 },
      ],
      spentByAccount: [
        { id: 'hdfc', name: 'HDFC Savings', kind: 'bank', paise: 1398000 },
        { id: 'icici', name: 'ICICI card', kind: 'card', paise: 918000 },
      ],
      spentTotalPaise: 2316000,
      accounts: [
        { id: 'hdfc', name: 'HDFC Savings', kind: 'bank', icon: 'account_balance', note: null, balancePaise: 31240000, owedPaise: 0, limitPaise: 0, dueDay: null, spentPaise: 1398000, addedPaise: 0 },
        { id: 'icici', name: 'ICICI Amazon Pay', kind: 'card', icon: 'credit_card', note: null, balancePaise: 0, owedPaise: 1482000, limitPaise: 20000000, dueDay: 31, spentPaise: 918000, addedPaise: 0 },
      ],
    },
  } as unknown as HomeSummary;
}

beforeEach(() => act(() => useHomeCollapsed.getState().reset()));

describe.each(['light', 'dark'] as const)('OwnOweTile (%s)', (mode) => {
  it('is folded by default: only how it is split', () => {
    const { getByTestId, queryByTestId, getByText } = renderWithTheme(<OwnOweTile data={summary()} onPress={jest.fn()} onLongPress={jest.fn()} />, mode);
    expect(getByTestId('ownowe-split')).toBeTruthy();
    expect(getByText('Mutual funds & SIPs')).toBeTruthy();
    expect(getByText(/more than half is in mutual funds/)).toBeTruthy();
    expect(queryByTestId('ownowe-list')).toBeNull();
    expect(queryByTestId('ownowe-spent')).toBeNull();
  });

  it('opens to show spend per account and every account, with card dues as minus amounts', () => {
    const { getByTestId, getByText } = renderWithTheme(<OwnOweTile data={summary()} onPress={jest.fn()} onLongPress={jest.fn()} />, mode);
    fireEvent.press(getByTestId('ownowe-toggle'));
    expect(getByTestId('ownowe-list')).toBeTruthy();
    expect(getByTestId('ownowe-spent')).toBeTruthy();
    expect(getByText('-\u20B914,820')).toBeTruthy();
    expect(getByText('7% of \u20B92,00,000 limit')).toBeTruthy();
    expect(getByTestId('ownowe-toggle').props.accessibilityState.expanded).toBe(true);
    fireEvent.press(getByTestId('ownowe-toggle'));
    expect(useHomeCollapsed.getState().collapsed['ownowe-open']).toBe(false);
  });

  it('All opens Accounts', () => {
    const onPress = jest.fn();
    const { getByTestId } = renderWithTheme(<OwnOweTile data={summary()} onPress={onPress} onLongPress={jest.fn()} />, mode);
    fireEvent.press(getByTestId('accounts-all'));
    expect(onPress).toHaveBeenCalled();
  });
});
