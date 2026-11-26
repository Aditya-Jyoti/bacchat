/**
 * Shared chart frame for the Home tiles: a fixed y scale with labels on the left, dashed grid
 * lines, an optional axis title above ("\u20B9 lakh") and a plot area the chart draws into. Every
 * tile uses it so axis text and rules look the same everywhere.
 */
import React, { useState } from 'react';
import { Text, View, type LayoutChangeEvent, type TextStyle } from 'react-native';

import type { Scale } from '../../lib/chartScale';
import { useTheme } from '../../theme';

export type AxisFrameProps = {
  scale: Scale;
  /** Plot height in dp. */
  height: number;
  format: (v: number) => string;
  /** Small title above the labels, e.g. the unit. */
  title?: string;
  labelWidth?: number;
  /** Draws the plot. Gets the plot width once it is known (0 before the first layout). */
  children: (plot: { width: number; height: number; y: (v: number) => number }) => React.ReactNode;
  /** Rows under the plot (x labels, kept row), aligned with the plot area. */
  footer?: (plot: { width: number }) => React.ReactNode;
  testID?: string;
  /** Colour of the dashed grid lines (default outlineVariant); the base line uses outline. */
  gridColor?: string;
};

/** Axis text style shared by every Home chart. */
export function useAxisText(): TextStyle {
  const { colors, typography } = useTheme();
  return { ...typography.labelSmall, fontSize: 10, lineHeight: 12, color: colors.onSurfaceVariant };
}

/** Value to y (top = max). */
export function yFor(scale: Scale, height: number, v: number): number {
  const span = scale.max - scale.min || 1;
  return height * (1 - (v - scale.min) / span);
}

export function AxisFrame({ scale, height, format, title, labelWidth = 34, children, footer, testID, gridColor }: AxisFrameProps): React.JSX.Element {
  const { colors } = useTheme();
  const axisText = useAxisText();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent): void => setWidth(Math.round(e.nativeEvent.layout.width));
  const y = (v: number): number => yFor(scale, height, v);
  return (
    <View testID={testID}>
      {title ? <Text style={[axisText, { marginBottom: 4 }]}>{title}</Text> : null}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: labelWidth, height }}>
          {scale.ticks.map((v) => (
            <Text key={v} numberOfLines={1} style={[axisText, { position: 'absolute', right: 6, top: y(v) - 6 }]}>
              {format(v)}
            </Text>
          ))}
        </View>
        <View style={{ flex: 1, height }} onLayout={onLayout}>
          {scale.ticks.map((v) => (
            <View
              key={v}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: y(v),
                borderTopWidth: 1,
                borderStyle: v === scale.min ? 'solid' : 'dashed',
                borderColor: v === scale.min ? colors.outline : gridColor ?? colors.outlineVariant,
              }}
            />
          ))}
          {children({ width, height, y })}
        </View>
      </View>
      {footer ? <View style={{ marginLeft: labelWidth }}>{footer({ width })}</View> : null}
    </View>
  );
}

/** Labels under a plot, each centred at a fraction (0..1) of the plot width. */
export function XLabels({ width, items }: { width: number; items: { at: number; text: string; strong?: boolean }[] }): React.JSX.Element {
  const { colors } = useTheme();
  const axisText = useAxisText();
  const W = 44;
  return (
    <View style={{ height: 16, marginTop: 4 }}>
      {width > 0
        ? items.map((it, i) => (
            <Text
              key={`${it.text}-${i}`}
              numberOfLines={1}
              style={[
                axisText,
                { position: 'absolute', width: W, textAlign: 'center', left: Math.min(width - W / 2 - 12, Math.max(-W / 2 + 12, it.at * width - W / 2)) },
                it.strong ? { color: colors.onSurface, fontWeight: '700' } : null,
              ]}
            >
              {it.text}
            </Text>
          ))
        : null}
    </View>
  );
}
