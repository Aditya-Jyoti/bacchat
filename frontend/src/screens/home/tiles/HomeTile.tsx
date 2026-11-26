/**
 * The shared Home tile and its header. Every tile is a rounded panel (24 corners, 16 padding) on
 * a tinted surface; the header is an icon in a soft square, a title, an optional subtitle and an
 * optional action on the right, so all tiles read alike.
 */
import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glyph } from '../../../components/Glyph';
import { t } from '../../../lib/i18n';
import { fontFamilies, useTheme } from '../../../theme';

export const TILE_RADIUS = 24;
export const TILE_PADDING = 16;

export type HomeTileProps = {
  /** Background colour (a theme role). */
  color: string;
  /** Optional wash over the background (a theme role at low opacity), for tiles with their own hue. */
  wash?: { color: string; opacity: number };
  onPress?: () => void;
  /** Long-press opens Arrange home. */
  onLongPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function HomeTile({ color, wash, onPress, onLongPress, accessibilityLabel, testID, style, children }: HomeTileProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={onLongPress ? t('homeUi.arrangeHint') : undefined}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: t('homeUi.arrangeHome') }] : undefined}
      onAccessibilityAction={onLongPress ? () => onLongPress() : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={[{ flexGrow: 1, borderRadius: TILE_RADIUS, backgroundColor: color, padding: TILE_PADDING, overflow: 'hidden' }, style]}
    >
      {wash ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: wash.color, opacity: wash.opacity }} /> : null}
      {children}
    </Pressable>
  );
}

export type TileHeaderProps = {
  icon: string;
  title: string;
  subtitle?: string;
  /** A text link on the right ("See all"), or any element (range chips). */
  action?: { label: string; onPress: () => void; testID?: string } | React.ReactNode;
  /** Colour behind the icon (defaults to secondaryContainer). */
  iconBackground?: string;
  /** Show the icon bare, without its square (for tiles on a coloured background). */
  bareIcon?: boolean;
  /** Larger title, for wide tiles with a subtitle. */
  large?: boolean;
};

function isLink(a: TileHeaderProps['action']): a is { label: string; onPress: () => void; testID?: string } {
  return !!a && typeof a === 'object' && 'label' in a && 'onPress' in a;
}

export function TileHeader({ icon, title, subtitle, action, iconBackground, bareIcon, large }: TileHeaderProps): React.JSX.Element {
  const { colors, typography } = useTheme();
  const size = large ? 40 : 32;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: size }}>
      {bareIcon ? (
        <Glyph name={icon} size={20} color={colors.onSurface} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: 10, backgroundColor: iconBackground ?? colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
          <Glyph name={icon} size={large ? 20 : 17} color={colors.onSecondaryContainer} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={[typography.bodyLarge, { fontFamily: fontFamilies.sansSemiBold, fontWeight: '600', fontSize: large ? 17 : 15, color: colors.onSurface }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} style={[typography.bodySmall, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {isLink(action) ? (
        <Pressable testID={action.testID} accessibilityRole="link" onPress={action.onPress} hitSlop={8} style={{ minHeight: 48, justifyContent: 'center', paddingLeft: 8 }}>
          <Text style={[typography.labelLarge, { color: colors.primary }]}>{action.label}</Text>
        </Pressable>
      ) : (
        (action as React.ReactNode) ?? null
      )}
    </View>
  );
}

/** Thin rule inside a tile. */
export function TileRule({ marginVertical = 12 }: { marginVertical?: number }): React.JSX.Element {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginVertical }} />;
}
