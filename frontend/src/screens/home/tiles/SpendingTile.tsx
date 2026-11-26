/**
 * Spending (wide Home tile). Answers "Where did my money go, and when?". Top half: a donut of this
 * month's spending by category (top five and everything else) with a legend in percent and one
 * line naming the biggest category and its change against last month by the same day. Bottom
 * half, Day by day: out, in and the daily average, then one group per day of the month (a spend
 * bar, and an income bar only on days money came in). The y axis tops out near the 95th
 * percentile of daily amounts so one salary day does not flatten the rest; taller days are clamped
 * and carry a break mark. Tapping opens Money > Entries for this month.
 */
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';

import { AxisFrame, XLabels } from '../../../components/charts/AxisFrame';
import { Donut } from '../../../components/charts/Rings';
import { Glyph } from '../../../components/Glyph';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import { addMonths } from '../../../data/db/dates';
import { niceTop, percentile } from '../../../lib/chartScale';
import { fontFamilies, useTheme } from '../../../theme';
import { HomeTile, TileHeader, TileRule } from './HomeTile';
import type { DayFlow, HomeSummary } from './homeSummary';
import { compact, monthLong, percent, rupees, tt } from './tileFormat';

type Props = { data: HomeSummary | null; onPress: () => void; onLongPress: () => void };

const DONUT = 124;
const CHART_H = 110;
const FIXED_LABEL_DAYS = [1, 5, 10, 15, 20];

/** The y cap for the daily bars: a neat value near the 95th percentile of non-zero days. */
export function dailyCap(days: readonly DayFlow[]): number {
  const vals: number[] = [];
  for (const d of days) {
    if (d.future) continue;
    if (d.outPaise > 0) vals.push(d.outPaise);
    if (d.inPaise > 0) vals.push(d.inPaise);
  }
  return niceTop(percentile(vals, 0.95)).max;
}

/** Day labels under the bars: 1, 5, 10, 15, 20, today and the last day; fixed ones near today drop. */
export function dayLabels(today: number, last: number): { day: number; today: boolean }[] {
  const out = FIXED_LABEL_DAYS.filter((d) => d <= last && Math.abs(d - today) > 2 && d !== last).map((d) => ({ day: d, today: false }));
  out.push({ day: today, today: true });
  if (Math.abs(last - today) > 2) out.push({ day: last, today: false });
  return out.sort((a, b) => a.day - b.day);
}

function Bars({ days, width, height, y, cap, spent, received, bg }: { days: DayFlow[]; width: number; height: number; y: (v: number) => number; cap: number; spent: string; received: string; bg: string }): React.JSX.Element | null {
  if (width <= 0) return null;
  const slot = width / days.length;
  const barW = Math.max(2, Math.min(8, slot / 2 - 1));
  const bar = (key: string, left: number, paise: number, color: string, day: number): React.JSX.Element => {
    const clamped = paise > cap;
    const top = y(Math.min(paise, cap));
    return (
      <View key={key} pointerEvents="none" style={{ position: 'absolute', left, top, width: barW, height: Math.max(1, height - top), backgroundColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }}>
        {clamped ? (
          <View testID={`day-break-${day}`} style={{ position: 'absolute', top: 5, left: -1, right: -1, height: 5 }}>
            <View style={{ height: 1.5, backgroundColor: bg, transform: [{ rotate: '-20deg' }] }} />
            <View style={{ height: 1.5, marginTop: 1.5, backgroundColor: bg, transform: [{ rotate: '-20deg' }] }} />
          </View>
        ) : null}
      </View>
    );
  };
  return (
    <>
      {days.map((d) => {
        if (d.future || (d.outPaise <= 0 && d.inPaise <= 0)) return null;
        const centre = (d.day - 0.5) * slot;
        const both = d.outPaise > 0 && d.inPaise > 0;
        const parts: React.JSX.Element[] = [];
        if (d.outPaise > 0) parts.push(bar(`o${d.day}`, both ? centre - barW - 0.5 : centre - barW / 2, d.outPaise, spent, d.day));
        if (d.inPaise > 0) parts.push(bar(`i${d.day}`, both ? centre + 0.5 : centre - barW / 2, d.inPaise, received, d.day));
        return <React.Fragment key={d.day}>{parts}</React.Fragment>;
      })}
    </>
  );
}

function Swatch({ color }: { color: string }): React.JSX.Element {
  return <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />;
}

export function SpendingTile({ data, onPress, onLongPress }: Props): React.JSX.Element {
  const { colors, typography } = useTheme();
  const s = data?.spending;
  const palette = [colors.primary, colors.chart2, colors.chart3, colors.chart4, colors.outline];
  const slices = (s?.slices ?? []).map((x, i) => ({
    ...x,
    label: x.id === '__rest' ? tt('everythingElse') : x.name || tt('noCategory'),
    color: x.id === '__rest' ? colors.onSurfaceVariant : palette[i] ?? colors.onSurfaceVariant,
  }));
  const cap = useMemo(() => (s ? dailyCap(s.days) : 1), [s]);
  const scale = useMemo(() => niceTop(cap === 1 ? 1 : cap), [cap]);
  const month = data ? monthLong(data.now) : '';
  const prevMonth = data ? monthLong(addMonths(data.now, -1)) : '';
  const clamped = (s?.days ?? []).filter((d) => !d.future && (d.outPaise > cap || d.inPaise > cap));
  const bold = { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600' as const, color: colors.onSurface };
  const muted = [typography.bodySmall, { color: colors.onSurfaceVariant }];

  let callout: string | null = null;
  if (s?.biggest) {
    const b = s.biggest;
    const same = Math.abs(b.deltaPaise) < b.paise * 0.01;
    const key = same ? 'biggestSame' : b.deltaPaise > 0 ? 'biggestMore' : 'biggestLess';
    callout = tt(key, { amount: rupees(b.paise), diff: rupees(Math.abs(b.deltaPaise)), month: prevMonth });
  }

  const caption = [
    tt('dayCaption', { month }),
    clamped.length === 1 ? tt('offTopOne', { day: clamped[0].day, amount: rupees(Math.max(clamped[0].outPaise, clamped[0].inPaise)) }) : clamped.length > 1 ? tt('offTopMany') : '',
    tt('emptyDays'),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <HomeTile testID="tile-spend" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader
        icon="donut_small"
        title={tt('spending')}
        subtitle={data ? tt('spendingSub', { month }) : undefined}
        large
        action={{ label: tt('seeAll'), onPress, testID: 'spend-see-all' }}
      />
      {!s ? (
        <View style={{ gap: 10, marginTop: 14 }}>
          <SkeletonLoader height={16} />
          <SkeletonLoader width="70%" height={16} />
        </View>
      ) : s.totalPaise === 0 ? (
        <Text style={[typography.bodyMedium, { color: colors.onSurfaceVariant, marginTop: 12 }]}>{tt('noSpend')}</Text>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 }}>
            <Donut testID="spend-donut" slices={slices.map((x) => ({ value: x.paise, color: x.color }))} size={DONUT} stroke={22} gapColor={colors.surfaceContainer}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[typography.headlineSmall, { fontSize: 18, lineHeight: 22, color: colors.onSurface, maxWidth: DONUT - 50 }]}>
                {rupees(s.totalPaise)}
              </Text>
              <Text style={muted}>{tt('spent')}</Text>
            </Donut>
            <View style={{ flex: 1, gap: 6 }}>
              {slices.map((x) => (
                <View key={x.id ?? 'none'} testID={`spend-legend-${x.label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Swatch color={x.color} />
                  <Text numberOfLines={1} style={[typography.bodySmall, { color: colors.onSurface, flex: 1 }]}>
                    {x.label}
                  </Text>
                  <Text style={[typography.labelMedium, { color: colors.onSurface }]}>{percent(x.share)}</Text>
                </View>
              ))}
            </View>
          </View>
          {s.biggest && callout ? (
            <View testID="spend-callout" style={{ flexDirection: 'row', gap: 8, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainerLowest }}>
              <Glyph name="lightbulb" size={16} color={colors.onSurfaceVariant} />
              <Text style={[typography.bodySmall, { color: colors.onSurface, flex: 1, fontSize: 13, lineHeight: 18 }]}>
                <Text style={bold}>{s.biggest.name || tt('noCategory')}</Text>
                {callout}
              </Text>
            </View>
          ) : null}
        </>
      )}
      {s && s.totalPaise + s.inPaise > 0 ? (
        <>
          <TileRule marginVertical={14} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[typography.bodyMedium, bold, { flex: 1 }]}>{tt('dayByDay')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Swatch color={colors.primary} />
              <Text style={muted}>{tt('legendSpent')}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Swatch color={colors.chart2} />
              <Text style={muted}>{tt('legendReceived')}</Text>
            </View>
          </View>
          <Text testID="spend-day-summary" style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 4, marginBottom: 8 }]}>
            {`${tt('outLabel')} `}
            <Text style={bold}>{rupees(s.totalPaise)}</Text>
            {`   ${tt('inLabel')} `}
            <Text style={bold}>{rupees(s.inPaise)}</Text>
            {`   ${tt('avgLabel')} `}
            <Text style={bold}>{rupees(s.averagePaise)}</Text>
            {tt('perDay')}
          </Text>
          <View accessible accessibilityLabel={tt('dayA11y', { month, out: rupees(s.totalPaise), in: rupees(s.inPaise), avg: rupees(s.averagePaise) })}>
            <AxisFrame
              testID="spend-days"
              scale={scale}
              height={CHART_H}
              labelWidth={26}
              title={'\u20B9'}
              format={(v) => compact(v, false)}
              footer={({ width }) =>
                <XLabels
                  width={width}
                  items={dayLabels(s.today, s.daysInMonth).map((l) => ({ at: (l.day - 0.5) / s.daysInMonth, text: l.today ? tt('today') : String(l.day), strong: l.today }))}
                />
              }
            >
              {({ width, height, y }) => <Bars days={s.days} width={width} height={height} y={y} cap={scale.max} spent={colors.primary} received={colors.chart2} bg={colors.surfaceContainer} />}
            </AxisFrame>
          </View>
          <Text testID="spend-day-caption" style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 6 }]}>
            {caption}
          </Text>
        </>
      ) : null}
    </HomeTile>
  );
}
