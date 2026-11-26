import { NavigationContext } from '@react-navigation/native';
import React from 'react';
import { act, fireEvent } from '@testing-library/react-native';

import { defaultHomeConfig, netWorth, useHomeConfig } from '../../../data';
import { tileRows } from '../../../data/homeConfig';
import { MAIN_ROUTE, ROUTES } from '../../../navigation/screenManifest';
import { renderWithTheme } from '../../../testUtils';
import K1_Home from '../K1_Home';
import K2_ArrangeHome from '../K2_ArrangeHome';
import { useBudget } from '../../you/budgetStore';

function fakeNav() {
  return { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
}
function withNav(ui: React.ReactElement, nav: ReturnType<typeof fakeNav>) {
  return <NavigationContext.Provider value={nav as never}>{ui}</NavigationContext.Provider>;
}

beforeEach(() => act(() => useHomeConfig.getState().reset()));

describe.each(['light', 'dark'] as const)('k1 Home (%s)', (mode) => {
  it('shows the net worth hero with own and owe, the privacy line and every default tile', async () => {
    const { getByText, getByTestId, findByTestId, findByText } = renderWithTheme(<K1_Home />, mode);
    expect(await findByText(netWorth.net.text)).toBeTruthy();
    expect(getByText('Good evening, Rahul')).toBeTruthy();
    expect((await findByTestId('networth-own')).props.children).toBe(netWorth.own.text);
    expect(getByTestId('networth-owe').props.children).toBe(netWorth.owe.text);
    expect(getByTestId('networth-change')).toBeTruthy();
    expect(getByText(/^up [\d.]+% in a year$/)).toBeTruthy();
    expect(getByTestId('networth-chart')).toBeTruthy();
    expect(getByText('Kept on this phone \u00B7 fund prices updated 9:30 am')).toBeTruthy();
    for (const id of ['budget', 'kept', 'spend', 'upcoming', 'insight', 'cashflow', 'accounts', 'goals']) expect(getByTestId(`section-${id}`)).toBeTruthy();
    expect((await findByTestId('banner-insight')).props.children).toMatch(/past its budget|card bill/);
    expect(await findByText('Axis Bluechip SIP')).toBeTruthy();
  });

  it('range chips switch selection and the change words follow', async () => {
    const { getByTestId, findByText } = renderWithTheme(<K1_Home />, mode);
    await findByText(/in a year$/);
    expect(getByTestId('range-1Y').props.accessibilityState.selected).toBe(true);
    fireEvent.press(getByTestId('range-6M'));
    expect(getByTestId('range-6M').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('range-1Y').props.accessibilityState.selected).toBe(false);
    expect(await findByText(/in six months$/)).toBeTruthy();
  });

  it('hides a tile disabled in the store; a lone half tile takes the whole row', () => {
    act(() => useHomeConfig.getState().setEnabled('budget', false));
    const { queryByTestId, getByTestId } = renderWithTheme(<K1_Home />, mode);
    expect(queryByTestId('section-budget')).toBeNull();
    expect(getByTestId('section-kept')).toBeTruthy();
  });

  it('pairs adjacent half tiles in one row', () => {
    expect(tileRows(['budget', 'kept', 'spend', 'upcoming', 'insight', 'cashflow'])).toEqual([['budget', 'kept'], ['spend'], ['upcoming', 'insight'], ['cashflow']]);
    expect(tileRows(['budget', 'spend', 'kept'])).toEqual([['budget'], ['spend'], ['kept']]);
  });

  it('Coming up shows the next payment with a relative day and its account', async () => {
    const { findByTestId, getByTestId } = renderWithTheme(<K1_Home />, mode);
    expect((await findByTestId('upcoming-name')).props.children).toBe('Axis Bluechip SIP');
    expect(getByTestId('upcoming-when').props.children).toBe('Tomorrow \u00B7 25 Oct');
  });

  it('over the overall budget the gauge says how much over, in the caution colour', async () => {
    const before = useBudget.getState().totalPaise;
    useBudget.setState({ totalPaise: 100000 });
    const { findByText, getByTestId, unmount } = renderWithTheme(<K1_Home />, mode);
    expect(await findByText(/^\u20B9[\d,]+ over$/)).toBeTruthy();
    expect(getByTestId('budget-pct').props.children).toMatch(/^\d+%$/);
    unmount();
    useBudget.setState({ totalPaise: before });
  });

  it('navigates: Ask pill, FAB, tiles, long-press arrange', async () => {
    const nav = fakeNav();
    const { getByTestId, findByTestId } = renderWithTheme(withNav(<K1_Home />, nav), mode);
    await findByTestId('upcoming-name');
    fireEvent.press(getByTestId('ask-pill'));
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k18);
    fireEvent.press(getByTestId('fab-add'));
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k5);
    fireEvent.press(getByTestId('tile-networth'));
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k10);
    fireEvent.press(getByTestId('tile-budget'));
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k15);
    fireEvent.press(getByTestId('tile-upcoming'));
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k17);
    fireEvent.press(getByTestId('tile-goals'));
    expect(nav.navigate).toHaveBeenLastCalledWith(MAIN_ROUTE, { screen: 'goals' });
    fireEvent(getByTestId('tile-spend'), 'longPress');
    expect(nav.navigate).toHaveBeenLastCalledWith(ROUTES.k2);
  });
});

describe.each(['light', 'dark'] as const)('k2 Arrange home (%s)', (mode) => {
  it('shows the pinned net worth row, eight tiles and the hidden count', () => {
    const { getByText, getAllByTestId } = renderWithTheme(<K2_ArrangeHome />, mode);
    expect(getByText('Arrange home')).toBeTruthy();
    expect(getByText('Always first')).toBeTruthy();
    expect(getByText('Noticed')).toBeTruthy();
    expect(getByText('Own & owe')).toBeTruthy();
    expect(getByText('Money in & out')).toBeTruthy();
    expect(getAllByTestId(/^drag-handle-/)).toHaveLength(8);
    expect(getByText('0 hidden')).toBeTruthy();
  });

  it('switches hide a section, reset restores', () => {
    const { getByTestId, getByText } = renderWithTheme(<K2_ArrangeHome />, mode);
    fireEvent(getByTestId('switch-goals'), 'valueChange', false);
    expect(useHomeConfig.getState().config.find((s) => s.id === 'goals')?.enabled).toBe(false);
    expect(getByText('1 hidden')).toBeTruthy();
    fireEvent.press(getByText('Reset to default'));
    expect(useHomeConfig.getState().config).toEqual(defaultHomeConfig());
    expect(getByText('0 hidden')).toBeTruthy();
  });

  it('reorders with the move actions and Done goes back', () => {
    const nav = fakeNav();
    const { getByTestId, getByText } = renderWithTheme(withNav(<K2_ArrangeHome />, nav), mode);
    fireEvent(getByTestId('drag-handle-budget'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(useHomeConfig.getState().config.map((s) => s.id).slice(0, 2)).toEqual(['kept', 'budget']);
    fireEvent.press(getByText('Done'));
    expect(nav.goBack).toHaveBeenCalled();
  });
});

describe('Home config v2', () => {
  it('moves an old stored list to the tile order, keeping what was hidden', async () => {
    const persist = (useHomeConfig as unknown as { persist: { getOptions: () => { migrate: (p: unknown, v: number) => { config: { id: string; enabled: boolean }[] } } } }).persist;
    const out = persist.getOptions().migrate({ config: [{ id: 'insight', enabled: true }, { id: 'goals', enabled: false }] }, 1);
    expect(out.config.map((c) => c.id)).toEqual(['budget', 'kept', 'spend', 'upcoming', 'insight', 'cashflow', 'accounts', 'goals']);
    expect(out.config.find((c) => c.id === 'goals')?.enabled).toBe(false);
    expect(out.config.find((c) => c.id === 'kept')?.enabled).toBe(true);
  });
});
