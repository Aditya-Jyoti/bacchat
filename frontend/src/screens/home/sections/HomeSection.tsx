import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage, registerPersisted } from '../../../lib/persistence';

type CollapsedState = { collapsed: Record<string, boolean>; toggle: (id: string) => void; reset: () => void };

/** Which Home tile parts are folded or opened (Own & owe uses 'ownowe-open'). Kept on this phone. */
export const useHomeCollapsed = registerPersisted(
  create<CollapsedState>()(
    persist(
      (set) => ({
        collapsed: {},
        toggle: (id) => set((s) => ({ collapsed: { ...s.collapsed, [id]: !s.collapsed[id] } })),
        reset: () => set({ collapsed: {} }),
      }),
      {
        name: 'bacchat.homeCollapsed',
        version: 1,
        storage: persistStorage<{ collapsed: Record<string, boolean> }>(),
        partialize: (s) => ({ collapsed: s.collapsed }),
      },
    ),
  ),
);
