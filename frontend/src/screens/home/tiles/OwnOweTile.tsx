/**
 * Own & owe (wide, k1). Answers "Where is my money, and which accounts am I spending from?".
 * Folded (the default, remembered on this phone) it shows only how what you own is split by
 * asset class. Opened it adds this month's spend per account and every account with its balance.
 * Tapping the tile opens Accounts (k10).
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAxisText } from '../../../components/charts/AxisFrame';
import { Glyph } from '../../../components/Glyph';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import type { AccountKind } from '../../../data/db';
import { nextDueDate } from '../../../data/db/queries/dueDate';
import { niceTop } from '../../../lib/chartScale';
import { t } from '../../../lib/i18n';
import { fontFamilies, useTheme, type BacchatColors } from '../../../theme';
import { useHomeCollapsed } from '../sections/HomeSection';
import { HomeTile, TileHeader, TileRule } from './HomeTile';
import type { AccountRow, HomeSummary } from './homeSummary';
import { compact, dayMonth, monthLong, monthShort, percent, rupees, tt } from './tileFormat';

/** Key in useHomeCollapsed; true means opened. */
export const OWNOWE_OPEN_KEY = 'ownowe-open';

type ClassId = HomeSummary['ownOwe']['classes'][number]['id'];
const CLASS_NAME: Record<ClassId, string> = { mf: 'allocFunds', bank: 'allocBank', nps: 'allocNps', cash: 'allocCash' };
const className = (id: ClassId): string => t(`homeLive.${CLASS_NAME[id]}`);
const classColor = (id: ClassId, c: BacchatColors): string => ({ mf: c.primary, bank: c.chart2, nps: c.chart3, cash: c.chart4 })[id];
const kindColor = (k: AccountKind | null, c: BacchatColors): string =>
  k === 'bank' ? c.primary : k === 'card' ? c.chart2 : k === 'cash' ? c.chart3 : c.onSurfaceVariant;
const KIND_KEY: Record<AccountKind, string> = { bank: 'kindBank', cash: 'kindCash', mf: 'kindMf', nps: 'kindNps', card: 'kindCard', loan: 'kindLoan' };

function Split({ classes }: { classes: HomeSummary['ownOwe']['classes'] }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const axis = useAxisText();
  return (
    <View testID="ownowe-split" style={{ marginTop: 14 }}>
      <Text style={[typography.bodyMedium, { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600', color: colors.onSurface }]}>{tt('howSplit')}</Text>
      <View
        accessible
        accessibilityLabel={classes.map((c) => `${className(c.id)} ${percent(c.share, 1)}`).join(', ')}
        style={{ flexDirection: 'row', gap: 2, height: 14, marginTop: 10, borderRadius: 7, overflow: 'hidden' }}
      >
        {classes.map((c) => (
          <View key={c.id} style={{ flex: c.share, backgroundColor: classColor(c.id, colors) }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={axis}>0%</Text>
        <Text style={axis}>50%</Text>
        <Text style={axis}>100%</Text>
      </View>
      <View style={{ marginTop: 8, gap: 6 }}>
        {classes.map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: classColor(c.id, colors) }} />
            <Text numberOfLines={1} style={[typography.bodyMedium, { color: colors.onSurface, flex: 1 }]}>{className(c.id)}</Text>
            <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, minWidth: 48, textAlign: 'right' }]}>{percent(c.share, 1)}</Text>
            <Text style={[typography.labelLarge, { color: colors.onSurface, minWidth: 92, textAlign: 'right' }]}>{rupees(c.paise)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const NAME_W = 96;

function SpentFrom({ data }: { data: HomeSummary }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const axis = useAxisText();
  const list = data.ownOwe.spentByAccount;
  const scale = niceTop(Math.max(1, ...list.map((a) => a.paise)), 4);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(scale.max * f));
  const legend: { kind: AccountKind; key: string }[] = [
    { kind: 'bank', key: 'kindBank' },
    { kind: 'card', key: 'kindCard' },
    { kind: 'cash', key: 'kindCash' },
  ];
  return (
    <View testID="ownowe-spent">
      <Text style={[typography.bodyMedium, { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600', color: colors.onSurface }]}>{tt('spentFrom')}</Text>
      <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>
        {tt('spentFromSub', { month: monthLong(data.now), amount: rupees(data.ownOwe.spentTotalPaise) })}
      </Text>
      <View style={{ marginTop: 10, gap: 8 }}>
        {list.map((a) => (
          <View key={a.id ?? 'none'} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text numberOfLines={1} style={[typography.bodySmall, { color: colors.onSurface, width: NAME_W, textAlign: 'right' }]}>
              {a.name || tt('noAccount')}
            </Text>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: `${Math.max(1, (a.paise / scale.max) * 75)}%`, height: 14, borderRadius: 4, backgroundColor: kindColor(a.kind, colors) }} />
              <Text numberOfLines={1} style={[typography.labelMedium, { color: colors.onSurface }]}>{rupees(a.paise)}</Text>
            </View>
          </View>
        ))}
      </View>
      {/* Bars use 75% of the row (room for the amount), so the scale spans the same 75%. */}
      <View style={{ marginLeft: NAME_W + 8, marginTop: 6 }}>
        <View style={{ width: '75%', flexDirection: 'row', justifyContent: 'space-between' }}>
          {ticks.map((v) => (
            <Text key={v} style={axis}>{compact(v, false)}</Text>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, marginTop: 8 }}>
        {legend.map((l) => (
          <View key={l.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: kindColor(l.kind, colors) }} />
            <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{tt(l.key)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function rowSubtitle(a: AccountRow, now: number): string {
  if (a.kind === 'card') return a.dueDay ? `${tt('kindCard')} \u00B7 ${tt('dueOn', { date: dayMonth(nextDueDate(a.dueDay, now)) })}` : tt('kindCard');
  if (a.kind === 'loan') return tt('kindLoan');
  if (a.kind === 'mf' || a.kind === 'nps') return a.note || tt(KIND_KEY[a.kind]);
  return a.note ? `${tt(KIND_KEY[a.kind])} \u00B7 ${a.note}` : tt(KIND_KEY[a.kind]);
}

function rowNote(a: AccountRow, now: number): string | null {
  const month = monthShort(now);
  if (a.kind === 'card') return a.limitPaise > 0 ? tt('limitUsed', { pct: percent(a.owedPaise / a.limitPaise), limit: rupees(a.limitPaise) }) : null;
  if (a.kind === 'mf' || a.kind === 'nps') return a.addedPaise > 0 ? tt('addedIn', { amount: rupees(a.addedPaise), month }) : tt('liveNav');
  if (a.kind === 'loan') return null;
  return a.spentPaise > 0 ? tt('spentIn', { amount: rupees(a.spentPaise), month }) : null;
}

function AccountList({ data }: { data: HomeSummary }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const rows = data.ownOwe.accounts;
  if (rows.length === 0) {
    return <Text style={[typography.bodyMedium, { color: colors.onSurfaceVariant }]}>{tt('noAccounts')}</Text>;
  }
  return (
    <View testID="ownowe-list">
      {rows.map((a, i) => {
        const owes = a.kind === 'card' || a.kind === 'loan';
        const note = rowNote(a, data.now);
        return (
          <View
            key={a.id}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.outlineVariant }}
          >
            <View
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: owes ? colors.surfaceContainerHigh : colors.secondaryContainer }}
            >
              <Glyph name={a.icon} size={20} color={owes ? colors.onSurface : colors.onSecondaryContainer} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={[typography.bodyLarge, { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600', fontSize: 15, color: colors.onSurface }]}>
                {a.name}
              </Text>
              <Text numberOfLines={1} style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{rowSubtitle(a, data.now)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[typography.labelLarge, { color: owes ? colors.error : colors.onSurface }]}>
                {owes ? `-${rupees(a.owedPaise)}` : rupees(a.balancePaise)}
              </Text>
              {note ? <Text style={[typography.bodySmall, { fontSize: 11, color: colors.onSurfaceVariant }]}>{note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function OwnOweTile({ data, onPress, onLongPress }: { data: HomeSummary | null; onPress: () => void; onLongPress: () => void }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const open = useHomeCollapsed((s) => !!s.collapsed[OWNOWE_OPEN_KEY]);
  const toggle = useHomeCollapsed((s) => s.toggle);
  const o = data?.ownOwe;
  const n = o?.accounts.length ?? 0;
  const top = o?.classes[0];
  const subtitle = o
    ? [
        n === 1 ? tt('oneAccount') : tt('nAccounts', { n }),
        top ? tt(top.share > 0.5 ? 'moreThanHalf' : 'mostIn', { name: className(top.id).toLowerCase() }) : null,
      ]
        .filter(Boolean)
        .join(' \u00B7 ')
    : undefined;
  return (
    <HomeTile testID="tile-accounts" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="account_balance" title={tt('ownOwe')} subtitle={subtitle} large action={{ label: tt('all'), onPress, testID: 'accounts-all' }} />
      {!data || !o ? (
        <View style={{ gap: 10, marginTop: 14 }}>
          <SkeletonLoader height={14} />
          <SkeletonLoader width="70%" height={14} />
        </View>
      ) : (
        <>
          {o.classes.length > 0 ? <Split classes={o.classes} /> : null}
          {open ? (
            <>
              {o.spentByAccount.length > 0 ? (
                <>
                  <TileRule marginVertical={14} />
                  <SpentFrom data={data} />
                </>
              ) : null}
              <TileRule marginVertical={14} />
              <AccountList data={data} />
            </>
          ) : null}
          <Pressable
            testID="ownowe-toggle"
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => toggle(OWNOWE_OPEN_KEY)}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 6, marginBottom: -8 }}
          >
            <Text style={[typography.labelLarge, { color: colors.primary }]}>{open ? tt('showLess') : tt('showMore')}</Text>
            <Glyph name={open ? 'expand_less' : 'expand_more'} size={20} color={colors.primary} />
          </Pressable>
        </>
      )}
    </HomeTile>
  );
}
