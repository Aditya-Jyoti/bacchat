/**
 * Goals (wide). Answers "Am I on track?": up to four rings (the goals closest to their deadline)
 * with the share saved inside and the name below. Nothing else; tapping opens Goals.
 */
import React from 'react';
import { Text, View } from 'react-native';

import { Ring } from '../../../components/charts/Rings';
import { SkeletonLoader } from '../../../components/SkeletonLoader';
import { useTheme } from '../../../theme';
import { HomeTile, TileHeader } from './HomeTile';
import type { HomeSummary } from './homeSummary';
import { compact, percent, tt } from './tileFormat';

const RING = 64;

export function GoalsTile({ data, onPress, onLongPress }: { data: HomeSummary | null; onPress: () => void; onLongPress: () => void }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const g = data?.goals;
  const subtitle = !g ? undefined : g.count === 1 ? tt('oneGoal') : tt('nGoals', { n: g.count });
  return (
    <HomeTile testID="tile-goals" color={colors.surfaceContainer} onPress={onPress} onLongPress={onLongPress}>
      <TileHeader icon="flag" title={tt('goals')} subtitle={subtitle} large action={{ label: tt('seeAll'), onPress, testID: 'goals-see-all' }} />
      {!g ? (
        <View testID="tile-loading" style={{ marginTop: 14 }}>
          <SkeletonLoader height={RING} />
        </View>
      ) : g.shown.length === 0 ? (
        <Text style={[typography.bodyMedium, { color: colors.onSurfaceVariant, marginTop: 12 }]}>{tt('noGoals')}</Text>
      ) : (
        <View style={{ flexDirection: 'row', marginTop: 14 }}>
          {g.shown.map((goal) => {
            const inside = goal.open ? compact(goal.savedPaise) : percent(Math.min(1, goal.ratio));
            return (
              <View
                key={goal.id}
                testID={`goal-ring-${goal.id}`}
                accessible
                accessibilityLabel={tt('goalA11y', { name: goal.name, pct: inside })}
                style={{ flex: 1, alignItems: 'center', minWidth: 0, paddingHorizontal: 2 }}
              >
                <Ring value={goal.open ? 0 : goal.ratio} size={RING} stroke={7} color={colors.primary} track={colors.surfaceContainerHigh}>
                  <Text style={[typography.labelLarge, { color: colors.onSurface }]}>{inside}</Text>
                </Ring>
                <Text numberOfLines={1} style={[typography.bodySmall, { color: colors.onSurfaceVariant, marginTop: 6 }]}>
                  {goal.name}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </HomeTile>
  );
}
