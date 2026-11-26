/**
 * Small round charts for the Home tiles: a progress ring, a half-circle gauge and a donut. Each
 * takes theme colours from the caller and puts optional content in its centre.
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/** SVG arc path on a circle centred at (cx, cy), angles in radians, clockwise from +x. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const sweep = to - from;
  const x1 = cx + r * Math.cos(from);
  const y1 = cy + r * Math.sin(from);
  const x2 = cx + r * Math.cos(to);
  const y2 = cy + r * Math.sin(to);
  const large = Math.abs(sweep) > Math.PI ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export type RingProps = {
  /** 0..1 (clamped). */
  value: number;
  size: number;
  stroke: number;
  color: string;
  track: string;
  children?: React.ReactNode;
  testID?: string;
};

/** A full ring that fills clockwise from the top. */
export function Ring({ value, size, stroke, color, track, children, testID }: RingProps): React.JSX.Element {
  const v = Math.min(1, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = size / 2;
  const start = -Math.PI / 2;
  return (
    <View testID={testID} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {v >= 0.999 ? (
          <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={stroke} fill="none" />
        ) : v > 0 ? (
          <Path d={arcPath(c, c, r, start, start + v * 2 * Math.PI)} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

export type GaugeProps = { value: number; width: number; stroke: number; color: string; track: string; children?: React.ReactNode; testID?: string };

/** A half circle (from the left end over the top to the right end) that fills left to right. */
export function Gauge({ value, width, stroke, color, track, children, testID }: GaugeProps): React.JSX.Element {
  const v = Math.min(1, Math.max(0, value));
  const r = (width - stroke) / 2;
  const cx = width / 2;
  const cy = r + stroke / 2;
  const h = cy + stroke / 2;
  return (
    <View testID={testID} style={{ width, height: h }}>
      <Svg width={width} height={h} style={{ position: 'absolute' }}>
        <Path d={arcPath(cx, cy, r, Math.PI, 2 * Math.PI)} stroke={track} strokeWidth={stroke} fill="none" />
        {v > 0 ? <Path d={arcPath(cx, cy, r, Math.PI, Math.PI + v * Math.PI)} stroke={color} strokeWidth={stroke} fill="none" /> : null}
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>{children}</View>
    </View>
  );
}

export type DonutSlice = { value: number; color: string };

/** Donut with a small gap between slices. Slices with no value are skipped. */
export function Donut({ slices, size, stroke, gapColor, children, testID }: { slices: DonutSlice[]; size: number; stroke: number; gapColor: string; children?: React.ReactNode; testID?: string }): React.JSX.Element {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  const r = (size - stroke) / 2;
  const c = size / 2;
  const parts = total > 0 ? slices.filter((s) => s.value > 0) : [];
  let at = -Math.PI / 2;
  const arcs = parts.map((s) => {
    const from = at;
    at += (s.value / total) * 2 * Math.PI;
    return { from, to: at, color: s.color };
  });
  const inner = r - stroke / 2 - 1;
  const outer = r + stroke / 2 + 1;
  return (
    <View testID={testID} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {parts.length === 1 ? <Circle cx={c} cy={c} r={r} stroke={parts[0].color} strokeWidth={stroke} fill="none" /> : null}
        {parts.length > 1 ? arcs.map((a, i) => <Path key={`a${i}`} d={arcPath(c, c, r, a.from, a.to)} stroke={a.color} strokeWidth={stroke} fill="none" />) : null}
        {parts.length > 1
          ? arcs.map((a, i) => (
              <Path
                key={`g${i}`}
                d={`M ${(c + inner * Math.cos(a.from)).toFixed(2)} ${(c + inner * Math.sin(a.from)).toFixed(2)} L ${(c + outer * Math.cos(a.from)).toFixed(2)} ${(c + outer * Math.sin(a.from)).toFixed(2)}`}
                stroke={gapColor}
                strokeWidth={2.5}
              />
            ))
          : null}
      </Svg>
      {children}
    </View>
  );
}
