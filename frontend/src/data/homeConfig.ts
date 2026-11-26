import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage, registerPersisted } from '../lib/persistence';

import type { HomeSectionId } from './types';

/** Net worth is pinned first and is not part of this list. */
export type HomeSectionConfig = { id: HomeSectionId; enabled: boolean };
export type HomeConfig = HomeSectionConfig[];

export const defaultHomeOrder: readonly HomeSectionId[] = ['budget', 'kept', 'spend', 'upcoming', 'insight', 'cashflow', 'accounts', 'goals'];

/** Half-width tiles; two in a row sit side by side, a lone one fills the row. */
export const HALF_TILES: ReadonlySet<HomeSectionId> = new Set<HomeSectionId>(['budget', 'kept', 'upcoming', 'insight']);

/** Rows of the tile grid: a pair of adjacent half tiles, or one tile on its own. */
export function tileRows(ids: readonly HomeSectionId[]): HomeSectionId[][] {
  const rows: HomeSectionId[][] = [];
  for (let i = 0; i < ids.length; i++) {
    if (HALF_TILES.has(ids[i]) && i + 1 < ids.length && HALF_TILES.has(ids[i + 1])) {
      rows.push([ids[i], ids[i + 1]]);
      i += 1;
    } else rows.push([ids[i]]);
  }
  return rows;
}

export function defaultHomeConfig(): HomeConfig {
  return defaultHomeOrder.map((id) => ({ id, enabled: true }));
}

export function moveSection(config: HomeConfig, from: number, to: number): HomeConfig {
  if (from === to || from < 0 || to < 0 || from >= config.length || to >= config.length) return config;
  const next = config.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function setSectionEnabled(config: HomeConfig, id: HomeSectionId, enabled: boolean): HomeConfig {
  return config.map((s) => (s.id === id ? { ...s, enabled } : s));
}

export function visibleSections(config: HomeConfig): HomeSectionId[] {
  return config.filter((s) => s.enabled).map((s) => s.id);
}

/** Repair stored data: drop unknown ids and duplicates, append missing sections enabled. */
export function normalizeHomeConfig(input: unknown): HomeConfig {
  const known = new Set<string>(defaultHomeOrder);
  const seen = new Set<string>();
  const out: HomeConfig = [];
  if (Array.isArray(input)) {
    for (const raw of input) {
      if (raw && typeof raw === 'object') {
        const { id, enabled } = raw as { id?: unknown; enabled?: unknown };
        if (typeof id === 'string' && known.has(id) && !seen.has(id)) {
          seen.add(id);
          out.push({ id: id as HomeSectionId, enabled: enabled !== false });
        }
      }
    }
  }
  for (const id of defaultHomeOrder) if (!seen.has(id)) out.push({ id, enabled: true });
  return out;
}

export function serializeHomeConfig(config: HomeConfig): string {
  return JSON.stringify(config);
}

export function deserializeHomeConfig(json: string | null | undefined): HomeConfig {
  if (!json) return defaultHomeConfig();
  try {
    return normalizeHomeConfig(JSON.parse(json));
  } catch {
    return defaultHomeConfig();
  }
}

type HomeConfigState = {
  config: HomeConfig;
  move: (from: number, to: number) => void;
  setEnabled: (id: HomeSectionId, enabled: boolean) => void;
  reset: () => void;
  /** Replace from a JSON string (import and tests). */
  hydrate: (json: string | null | undefined) => void;
};

export const useHomeConfig = registerPersisted(
  create<HomeConfigState>()(
    persist(
      (set) => ({
        config: defaultHomeConfig(),
        move: (from, to) => {
          set((s) => ({ config: moveSection(s.config, from, to) }));
        },
        setEnabled: (id, enabled) => {
          set((s) => ({ config: setSectionEnabled(s.config, id, enabled) }));
        },
        reset: () => {
          set({ config: defaultHomeConfig() });
        },
        hydrate: (json) => {
          set({ config: deserializeHomeConfig(json) });
        },
      }),
      {
        name: 'bacchat.home',
        // v2: the tile grid. The old list order paired half tiles badly, so the new default order
        // is used and only the shown or hidden choice of each old section is kept.
        version: 2,
        migrate: (persisted, version) => {
          const old = (persisted as { config?: unknown } | undefined)?.config;
          if (version >= 2 || !Array.isArray(old)) return persisted as { config: HomeConfig };
          const hidden = new Set(old.filter((s) => s && typeof s === 'object' && (s as { enabled?: unknown }).enabled === false).map((s) => (s as { id: string }).id));
          return { config: defaultHomeOrder.map((id) => ({ id, enabled: !hidden.has(id) })) };
        },
        storage: persistStorage<{ config: HomeConfig }>(),
        partialize: (s) => ({ config: s.config }),
        merge: (persisted, current) => ({
          ...current,
          config: normalizeHomeConfig((persisted as { config?: unknown } | undefined)?.config ?? current.config),
        }),
      },
    ),
  ),
);
