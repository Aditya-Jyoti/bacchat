/**
 * The Home tile grid: the tiles chosen in Arrange home (k2), in their order, two half tiles side
 * by side and wide tiles on their own row. 10 between tiles; the screen adds 12 at the edges.
 */
import React from 'react';
import { View } from 'react-native';

import { tileRows } from '../../../data/homeConfig';
import type { HomeSectionId } from '../../../data/types';
import type { KId } from '../../../navigation/screenManifest';
import { CashFlowTile } from './CashFlowTile';
import { GoalsTile } from './GoalsTile';
import type { HomeSummary, Notice } from './homeSummary';
import { OwnOweTile } from './OwnOweTile';
import { BudgetTile, ComingUpTile, KeptTile, NoticedTile } from './SmallTiles';
import { SpendingTile } from './SpendingTile';

export const TILE_GAP = 10;
export const GRID_EDGE = 12;

const NOTICE_TARGET: Record<Notice['kind'], KId> = { budgetOver: 'k15', dues: 'k10', unusual: 'k4' };

type Props = { ids: readonly HomeSectionId[]; data: HomeSummary | null; go: (kid: KId) => void; arrange: () => void };

function Tile({ id, data, go, arrange }: { id: HomeSectionId; data: HomeSummary | null; go: (kid: KId) => void; arrange: () => void }): React.JSX.Element {
  const common = { data, onLongPress: arrange };
  switch (id) {
    case 'budget':
      return <BudgetTile {...common} onPress={() => go('k15')} />;
    case 'kept':
      return <KeptTile {...common} onPress={() => go('k3')} />;
    case 'spend':
      return <SpendingTile {...common} onPress={() => go('k4')} />;
    case 'upcoming':
      return <ComingUpTile {...common} onPress={() => go('k17')} />;
    case 'insight':
      return <NoticedTile {...common} onOpen={(kind) => go(kind ? NOTICE_TARGET[kind] : 'k3')} />;
    case 'cashflow':
      return <CashFlowTile {...common} onPress={() => go('k3')} />;
    case 'accounts':
      return <OwnOweTile {...common} onPress={() => go('k10')} />;
    case 'goals':
      return <GoalsTile {...common} onPress={() => go('k12')} />;
  }
}

export function TileGrid({ ids, data, go, arrange }: Props): React.JSX.Element {
  return (
    <View testID="tile-grid" style={{ gap: TILE_GAP }}>
      {tileRows(ids).map((row) => (
        <View key={row.join('+')} style={{ flexDirection: 'row', gap: TILE_GAP, alignItems: 'stretch' }}>
          {row.map((id) => (
            <View key={id} testID={`section-${id}`} style={{ flex: 1, minWidth: 0 }}>
              <Tile id={id} data={data} go={go} arrange={arrange} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
