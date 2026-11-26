/**
 * The half-width Home tiles: Budget (gauge), Kept (ring), Coming up (next item leaving an account)
 * and Noticed (one rule-based heads-up).
 */
import React from 'react';
import { Text, View } from 'react-native';

import { Gauge, Ring } from '../../../components/charts/Rings';
import { Glyph } from '../../../components/Glyph';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import { fontFamilies, useTheme } from '../../../theme';
import { useAiInsightText } from '../aiInsight';
import { duesCopy } from '../liveData';
import { HomeTile, TileHeader } from './HomeTile';
import type { HomeSummary, Notice } from './homeSummary';
import { dayMonth, percent, rupees, tt, weekday } from './tileFormat';

type TileProps = { data: HomeSummary | null; onPress: () => void; onLongPress: () => void };

function Loading(): React.JSX.Element {
  return (
    <View testID="tile-loading" style={{ gap: 10, marginTop: 14 }}>
      <SkeletonLoader height={16} />
      <SkeletonLoader width="70%" height={16} />
    </View>
  );
}

const GAUGE_W = 120;

/** Budget: how much of the month's budget is gone, warm caution when spending runs ahead of the month. */
export function BudgetTile({ data, onPress, onLongPress }: TileProps): React.JSX.Element {
  const { colors, typography } = useTheme();
  const b = data?.budget;
  const over = !!b && b.leftPaise < 0;
  const arc = b?.ahead ? colors.caution : colors.primary;
  return (
    <HomeTile testID="tile-budget" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="account_balance_wallet" title={tt('budget')} />
      {!b ? (
        <Loading />
      ) : !b.has ? (
        <View style={{ marginTop: 14 }}>
          <Text style={[typography.bodyLarge, { color: colors.onSurface }]}>{tt('budgetNone')}</Text>
          <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 2 }]}>{tt('budgetNoneSub')}</Text>
        </View>
      ) : (
        <View
          accessible
          accessibilityLabel={tt('budgetA11y', { pct: percent(b.usedRatio), month: percent(b.monthRatio) })}
          style={{ alignItems: 'center', marginTop: 12 }}
        >
          <Gauge testID="budget-gauge" value={b.usedRatio} width={GAUGE_W} stroke={14} color={arc} track={colors.surfaceContainerHigh}>
            <Text testID="budget-pct" style={[typography.headlineSmall, { color: colors.onSurface }]}>{percent(b.usedRatio)}</Text>
          </Gauge>
          <View style={{ width: GAUGE_W + 16, flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
            <Text style={[typography.labelSmall, { fontSize: 10, color: colors.onSurfaceVariant }]}>{tt('zero')}</Text>
            <Text style={[typography.labelSmall, { fontSize: 10, color: colors.onSurfaceVariant }]}>{tt('hundred')}</Text>
          </View>
          <Text testID="budget-left" style={[typography.labelLarge, { color: over ? colors.onCaution : colors.onSurface, marginTop: 8 }]}>
            {over ? tt('budgetOver', { amount: rupees(-b.leftPaise) }) : tt('budgetLeft', { amount: rupees(b.leftPaise) })}
          </Text>
          <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>
            {b.daysLeft === 1 ? tt('budgetLastDay') : tt('budgetDays', { n: b.daysLeft })}
          </Text>
        </View>
      )}
    </HomeTile>
  );
}

const RING = 92;

/** Kept: the share of this month's income that is still yours. */
export function KeptTile({ data, onPress, onLongPress }: TileProps): React.JSX.Element {
  const { colors, typography } = useTheme();
  const k = data?.kept;
  return (
    <HomeTile testID="tile-kept" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="percent" title={tt('kept')} />
      {!k ? (
        <Loading />
      ) : (
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <Ring testID="kept-ring" value={k.rate ?? 0} size={RING} stroke={12} color={colors.chart2} track={colors.surfaceContainerHigh}>
            {k.rate === null ? (
              <Glyph name="hourglass_empty" size={24} color={colors.onSurfaceVariant} />
            ) : (
              <Text testID="kept-pct" style={[typography.headlineSmall, { color: colors.onSurface }]}>{percent(k.rate)}</Text>
            )}
          </Ring>
          {k.rate === null ? (
            <>
              <Text testID="kept-none" style={[typography.labelLarge, { color: colors.onSurface, marginTop: 10 }]}>{tt('keptNoIncome')}</Text>
              <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>{tt('keptNoIncomeSub', { amount: rupees(k.outPaise) })}</Text>
            </>
          ) : (
            <>
              <Text style={[typography.labelLarge, { color: colors.onSurface, marginTop: 10 }]}>
                {k.keptPaise >= 0 ? tt('keptSaved', { amount: rupees(k.keptPaise) }) : tt('keptOut', { amount: rupees(-k.keptPaise) })}
              </Text>
              <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>{tt('keptOf', { amount: rupees(k.inPaise) })}</Text>
            </>
          )}
        </View>
      )}
    </HomeTile>
  );
}

/** "Today", "Tomorrow" or "In 5 days". */
export function relativeDay(inDays: number): string {
  if (inDays <= 0) return tt('todayWord');
  if (inDays === 1) return tt('tomorrow');
  return tt('inDays', { n: inDays });
}

/** Coming up: the next thing leaving one of your accounts. */
export function ComingUpTile({ data, onPress, onLongPress }: TileProps): React.JSX.Element {
  const { colors, typography } = useTheme();
  const u = data?.upcoming;
  return (
    <HomeTile testID="tile-upcoming" color={colors.surfaceContainer} wash={{ color: colors.chart2, opacity: 0.22 }} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="event" title={tt('comingUp')} bareIcon />
      {!data ? (
        <Loading />
      ) : !u ? (
        <Text style={[typography.bodyMedium, { color: colors.onSurfaceVariant, marginTop: 12 }]}>{tt('nothingUp')}</Text>
      ) : (
        <View style={{ marginTop: 12 }}>
          <Text testID="upcoming-when" style={[typography.labelMedium, { color: colors.onSurface }]}>{`${relativeDay(u.inDays)} \u00B7 ${dayMonth(u.item.atMs)}`}</Text>
          <Text testID="upcoming-name" numberOfLines={2} style={[typography.bodyLarge, { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600', color: colors.onSurface, marginTop: 2 }]}>
            {u.item.title}
          </Text>
          {u.item.noAmount ? null : (
            <Text adjustsFontSizeToFit numberOfLines={1} style={[typography.headlineSmall, { color: colors.onSurface, marginTop: 8 }]}>
              {`${u.item.direction === 'in' ? '+' : ''}${rupees(u.item.amountPaise)}`}
            </Text>
          )}
          {u.accountName ? <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 8 }]}>{tt('fromAccount', { name: u.accountName })}</Text> : null}
        </View>
      )}
    </HomeTile>
  );
}

/** The words for one notice. */
export function noticeText(n: Notice, data: HomeSummary): string | null {
  if (n.kind === 'dues') return data.dues ? duesCopy(data.dues) : null;
  if (n.kind === 'budgetOver') return tt('noticeOver', { name: String(n.params.name), amount: rupees(Number(n.params.over)) });
  return tt('noticeUnusual', { amount: rupees(Number(n.params.amount)), merchant: String(n.params.merchant), day: weekday(Number(n.params.at)) });
}

/** Noticed: the single most useful heads-up from the rules (the AI may reword the dues one). */
export function NoticedTile({ data, onOpen, onLongPress }: { data: HomeSummary | null; onOpen: (kind: Notice['kind'] | null) => void; onLongPress: () => void }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const top = data?.notices[0];
  const aiText = useAiInsightText(top?.kind === 'dues' ? data?.dues : null);
  const text = !data ? null : top ? (top.kind === 'dues' && aiText ? aiText : noticeText(top, data)) : tt('noticeNone');
  return (
    <HomeTile testID="tile-insight" color={colors.tertiaryContainer} onPress={() => onOpen(top?.kind ?? null)} onLongPress={onLongPress}>
      <TileHeader icon="auto_awesome" title={tt('noticed')} bareIcon />
      {text === null ? (
        <Loading />
      ) : (
        <Text testID="banner-insight" style={[typography.bodyMedium, { color: colors.onTertiaryContainer, marginTop: 12 }]}>
          {text}
        </Text>
      )}
    </HomeTile>
  );
}
