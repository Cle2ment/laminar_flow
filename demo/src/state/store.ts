/**
 * 共享状态（zustand）。字段与动作名由 CONTRACT.md 固定，不得改名。
 */

import { create } from "zustand";
import type { DemoData, LayerKey, Probe } from "../data/types";

export type { LayerKey, Probe };

export interface DemoState {
  data: DemoData | null;
  layers: Record<LayerKey, boolean>;
  probe: Probe | null;
  activeSection: number | null;
  loading: boolean;
  error: string | null;
  toggleLayer(k: LayerKey): void;
  setProbe(p: Probe | null): void;
  setActiveSection(i: number | null): void;
  setData(d: DemoData): void;
  setError(m: string): void;
}

export const useDemoStore = create<DemoState>((set) => ({
  data: null,
  layers: { temperature: true, velocity: true, wallFlux: true, sections: true },
  probe: null,
  activeSection: null,
  loading: true,
  error: null,
  toggleLayer: (k) =>
    set((state) => ({ layers: { ...state.layers, [k]: !state.layers[k] } })),
  setProbe: (p) => set({ probe: p }),
  setActiveSection: (i) => set({ activeSection: i }),
  setData: (d) => set({ data: d, loading: false, error: null }),
  setError: (m) => set({ error: m, loading: false }),
}));
