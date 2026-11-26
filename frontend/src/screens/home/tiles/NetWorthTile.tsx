/**
 * Net worth hero (wide). Answers "Am I getting richer?": today's figure, the change over the
 * chosen range (6M, 1Y, All) in rupees and percent, own and owe side by side, and a month-end line
 * on a fixed, rounded y axis so small moves do not look dramatic. Tapping opens Accounts.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AxisFrame, XLabels } from '../../../components/charts/AxisFrame';
import { Glyph } from '../../../components/Glyph';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import { niceScale } from '../../../lib/chartScale';
import { formatRupees } from '../../../lib/format';
import { useTheme } from '../../../theme';
import { HomeTile, TileHeader } from './HomeTile';
import type { HomeSummary, NetPoint } from './homeSummary';
import { monthShort, percent, rupees, tt } from './tileFormat';

export const NET_RANGES = ['6M', '1Y', 'All'] as const;
export type NetRange = (typeof NET_RANGES)[number];
/** Month-end points per range: the start of the span plus one per month. */
const POINTS: Record<Exclude<NetRange, 'All'>, number> = { '6M': 7, '1Y': 13 };
const CHART_H = 112;
const LAKH = 1e7;
const THOUSAND = 1e5;

export function pointsFor(monthly: readonly NetPoint[], range: NetRange): NetPoint[] {
  return range === 'All' ? [...monthly] : monthly.slice(-POINTS[range]);
}

/** Change over the points: latest minus first, and that over the first (null when the first is not above zero). */
export function changeOver(points: readonly NetPoint[]): { deltaPaise: number; ratio: number | null } {
  if (points.length < 2) return { deltaPaise: 0, ratio: null };
  const first = points[0].paise;
  const deltaPaise = points[points.length - 1].paise - first;
  return { deltaPaise, ratio: first > 0 ? deltaPaise / first : null };
}

function spanText(range: NetRange, firstMs: number): string {
  if (range === '6M') return tt('span6M');
  if (range === '1Y') return tt('span1Y');
  return tt('spanSince', { date: `${monthShort(firstMs)} ${new Date(firstMs).getFullYear()}` });
}

function RangeChips({ value, onChange, color, onColor, text }: { value: NetRange; onChange: (r: NetRange) => void; color: string; onColor: string; text: string }): React.JSX.Element {
  const { typography } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={tt('rangeLabel')} style={{ flexDirection: 'row', gap: 2 }}>
      {NET_RANGES.map((r) => {
        const on = r === value;
        return (
          <Pressable
            key={r}
            testID={`range-${r}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(r)}
            hitSlop={{ top: 8, bottom: 8 }}
            style={{ minWidth: 36, minHeight: 32, justifyContent: 'center', alignItems: 'center' }}
          >
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: on ? color : 'transparent' }}>
              <Text style={[typography.labelMedium, { color: on ? onColor : text }]}>{r}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Line({ points, width, height, y, color }: { points: NetPoint[]; width: number; height: number; y: (v: number) => number; color: string }): React.JSX.Element | null {
  if (width <= 0 || points.length < 2) return null;
  const x = (i: number): number => 4 + (i / (points.length - 1)) * (width - 8);
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.paise).toFixed(1)}`).join(' ');
  const area = `${line} L ${x(points.length - 1).toFixed(1)} ${height} L ${x(0).toFixed(1)} ${height} Z`;
  const last = points[points.length - 1];
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d={area} fill={color} fillOpacity={0.2} />
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x(points.length - 1)} cy={y(last.paise)} r={4.5} fill={color} />
    </Svg>
  );
}

export function NetWorthTile({ data, onPress, onLongPress }: { data: HomeSummary | null; onPress: () => void; onLongPress: () => void }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const [range, setRange] = useState<NetRange>('1Y');
  const nw = data?.netWorth;
  const points = useMemo(() => (nw ? pointsFor(nw.monthly, range) : []), [nw, range]);
  const change = changeOver(points);
  const scale = useMemo(() => {
    const vals = points.length ? points.map((p) => p.paise) : [0];
    return niceScale(Math.min(...vals), Math.max(...vals), 3, 0.1);
  }, [points]);
  const big = Math.max(Math.abs(scale.min), Math.abs(scale.max)) >= LAKH;
  const unit = big ? LAKH : THOUSAND;
  const fmtAxis = (v: number): string => {
    const n = Math.round((v / unit) * 10) / 10;
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  };
  const ink = colors.onSurface;
  // Dividers and grid lines need more contrast than outlineVariant on the tinted hero.
  const rule = colors.outline;
  const showYear = points.length > 13;
  const every = Math.max(1, Math.ceil(points.length / 6));
  const xItems = points
    .map((p, i) => ({ i, p }))
    .filter(({ i }) => (points.length - 1 - i) % every === 0)
    .map(({ i, p }) => ({ at: points.length > 1 ? i / (points.length - 1) : 0, text: showYear ? `${monthShort(p.atMs)} ${String(new Date(p.atMs).getFullYear()).slice(2)}` : monthShort(p.atMs) }));
  const up = change.deltaPaise >= 0;
  const changeWords =
    change.ratio === null || points.length < 2
      ? null
      : Math.abs(change.ratio) < 0.0005
        ? tt('flat', { span: spanText(range, points[0].atMs) })
        : tt(up ? 'up' : 'down', { pct: percent(Math.abs(change.ratio), 1), span: spanText(range, points[0].atMs) });
  return (
    <HomeTile testID="tile-networth" color={colors.surfaceContainer} wash={{ color: colors.primary, opacity: 0.12 }} onPress={onPress} onLongPress={onLongPress} accessibilityLabel={nw ? `${tt('netWorth')} ${formatRupees(nw.netPaise)}` : tt('netWorth')}>
      <TileHeader
        icon="savings"
        title={tt('netWorth')}
        bareIcon
        action={<RangeChips value={range} onChange={setRange} color={colors.primary} onColor={colors.onPrimary} text={colors.onSurfaceVariant} />}
      />
      {nw ? (
        <Text testID="networth-amount" adjustsFontSizeToFit numberOfLines={1} style={[typography.displayMedium, { color: ink, marginTop: 6 }]}>
          {rupees(nw.netPaise)}
        </Text>
      ) : (
        <View testID="hero-loading" style={{ marginTop: 8 }}>
          <SkeletonLoader width="60%" height={40} />
        </View>
      )}
      {nw && points.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingLeft: 6, paddingRight: 10, paddingVertical: 3, borderRadius: 8 }}>
            <Glyph name={up ? 'north_east' : 'south_east'} size={15} color={colors.onPrimary} />
            <Text testID="networth-change" style={[typography.labelLarge, { fontSize: 13, color: colors.onPrimary }]}>
              {formatRupees(Math.round(change.deltaPaise / 100) * 100, { plus: true })}
            </Text>
          </View>
          {changeWords ? <Text style={[typography.bodyMedium, { color: ink }]}>{changeWords}</Text> : null}
        </View>
      ) : null}
      {nw ? (
        <View style={{ flexDirection: 'row', marginTop: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: rule }}>
          <View style={{ flex: 1, paddingVertical: 10 }}>
            <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{tt('own')}</Text>
            <Text testID="networth-own" style={[typography.labelLarge, { fontSize: 16, color: ink }]}>{rupees(nw.ownPaise)}</Text>
          </View>
          <View style={{ width: 1, backgroundColor: rule }} />
          <View style={{ flex: 1, paddingVertical: 10, paddingLeft: 14 }}>
            <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{tt('owe')}</Text>
            <Text testID="networth-owe" style={[typography.labelLarge, { fontSize: 16, color: ink }]}>{rupees(nw.owePaise)}</Text>
          </View>
        </View>
      ) : null}
      {points.length > 1 ? (
        <View style={{ marginTop: 14 }} accessible accessibilityLabel={`${tt('netWorth')}: ${formatRupees(points[0].paise)} to ${formatRupees(points[points.length - 1].paise)}`}>
          <AxisFrame
            testID="networth-chart"
            scale={scale}
            height={CHART_H}
            title={big ? tt('unitLakh') : tt('unitThousand')}
            format={fmtAxis}
            gridColor={rule}
            footer={({ width }) => <XLabels width={width} items={xItems} />}
          >
            {({ width, height, y }) => <Line points={points} width={width} height={height} y={y} color={colors.primary} />}
          </AxisFrame>
        </View>
      ) : nw ? null : (
        <View style={{ marginTop: 14 }}>
          <SkeletonLoader height={CHART_H} />
        </View>
      )}
    </HomeTile>
  );
}
