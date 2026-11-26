/**
 * Money in & out (wide). Answers "Am I saving month to month?": six months of money in and out
 * as paired columns on a fixed rupee axis, with what you kept (in minus out) under each month.
 */
import React from 'react';
import { Text, View } from 'react-native';

import { AxisFrame, useAxisText } from '../../../components/charts/AxisFrame';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import { niceTop } from '../../../lib/chartScale';
import { useTheme } from '../../../theme';
import { HomeTile, TileHeader } from './HomeTile';
import type { HomeSummary, MonthFlow } from './homeSummary';
import { compact, monthLong, monthShort, rupees, tt } from './tileFormat';

const CHART_H = 110;
const BAR_W = 12;

/** The tile's subtitle, generated from the six months. */
export function cashFlowSubtitle(months: readonly MonthFlow[]): string {
  if (months.length === 0) return '';
  const last = months[months.length - 1];
  const best = Math.max(...months.map((m) => m.keptPaise));
  if (last.keptPaise > 0 && last.keptPaise >= best) return tt('bestMonth', { month: monthLong(last.atMs) });
  const total = months.reduce((s, m) => s + m.keptPaise, 0);
  return total >= 0 ? tt('keptSix', { amount: rupees(total) }) : tt('shortSix');
}

/** Kept amount for the bottom row: compact, with a plain minus when more went out. */
export function keptText(paise: number): string {
  return paise < 0 ? `-${compact(-paise)}` : compact(paise);
}

function Swatch({ color, label }: { color: string; label: string }): React.JSX.Element {
  const { colors, typography } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: color }} />
      <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{label}</Text>
    </View>
  );
}

export function CashFlowTile({ data, onPress, onLongPress }: { data: HomeSummary | null; onPress: () => void; onLongPress: () => void }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const axisText = useAxisText();
  const months = data?.cashFlow ?? [];
  const scale = niceTop(Math.max(1, ...months.map((m) => Math.max(m.inPaise, m.outPaise))), 3);
  const lastIdx = months.length - 1;
  return (
    <HomeTile testID="tile-cashflow" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="bar_chart" title={tt('cashFlow')} subtitle={data ? cashFlowSubtitle(months) : undefined} large />
      {!data ? (
        <View testID="tile-loading" style={{ marginTop: 14 }}>
          <SkeletonLoader height={CHART_H} />
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginBottom: 4 }}>
            <Swatch color={colors.chart2} label={tt('inLabel')} />
            <Swatch color={colors.primary} label={tt('outLabel')} />
          </View>
          <AxisFrame
            testID="cashflow-chart"
            scale={scale}
            height={CHART_H}
            title={'\u20B9'}
            format={(v) => compact(v, false)}
            footer={() => (
              <View>
                <View style={{ flexDirection: 'row', marginTop: 4 }}>
                  {months.map((m, i) => (
                    <Text key={m.atMs} style={[axisText, { flex: 1, textAlign: 'center' }, i === lastIdx ? { color: colors.onSurface, fontWeight: '700' } : null]}>
                      {monthShort(m.atMs)}
                    </Text>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', marginTop: 2 }}>
                  {months.map((m) => (
                    <Text
                      key={m.atMs}
                      testID={`kept-${monthShort(m.atMs)}`}
                      style={[axisText, { flex: 1, textAlign: 'center', fontWeight: '700', color: m.keptPaise < 0 ? colors.onSurfaceVariant : colors.chart2 }]}
                    >
                      {keptText(m.keptPaise)}
                    </Text>
                  ))}
                </View>
              </View>
            )}
          >
            {({ height, y }) => (
              <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
                {months.map((m) => (
                  <View
                    key={m.atMs}
                    accessible
                    accessibilityLabel={tt('cashA11y', { month: monthLong(m.atMs), in: rupees(m.inPaise), out: rupees(m.outPaise), kept: keptText(m.keptPaise) })}
                    style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 3 }}
                  >
                    <View style={{ width: BAR_W, height: Math.max(0, height - y(m.inPaise)), backgroundColor: colors.chart2, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
                    <View style={{ width: BAR_W, height: Math.max(0, height - y(m.outPaise)), backgroundColor: colors.primary, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
                  </View>
                ))}
              </View>
            )}
          </AxisFrame>
          <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 8 }]}>{tt('cashFoot')}</Text>
        </View>
      )}
    </HomeTile>
  );
}
