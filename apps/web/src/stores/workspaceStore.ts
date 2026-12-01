import { create } from "zustand";
import { persist } from "zustand/middleware";

export const widgetKinds = ["overview", "chart", "analysis", "prediction", "composition", "markets", "orderbook", "pulse", "news", "calculator", "cryptoIntel", "whaleRadar"] as const;
export type WidgetKind = typeof widgetKinds[number];
export type RightRailTab = "live" | "orderbook" | "composition";
export type OverviewDeckTab = "analysis" | "markets" | "news";

const defaults: WidgetKind[] = ["overview", "chart", "analysis", "prediction", "composition", "markets", "calculator"];
const rightRailTabs: RightRailTab[] = ["live", "orderbook", "composition"];
const overviewDeckTabs: OverviewDeckTab[] = ["analysis", "markets", "news"];

interface WorkspaceState {
  tabs: WidgetKind[];
  active: WidgetKind;
  focus: boolean;
  leftRailOpen: boolean;
  rightRailOpen: boolean;
  rightRailTab: RightRailTab;
  overviewDeckTab: OverviewDeckTab;
  showTickerTape: boolean;
  open: (kind: WidgetKind) => void;
  close: (kind: WidgetKind) => void;
  toggleFocus: () => void;
  toggleLeftRail: () => void;
  toggleRightRail: () => void;
  setRightRailTab: (tab: RightRailTab) => void;
  setOverviewDeckTab: (tab: OverviewDeckTab) => void;
  toggleTickerTape: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(persist((set) => ({
  tabs: defaults,
  active: "overview",
  focus: false,
  leftRailOpen: true,
  rightRailOpen: true,
  rightRailTab: "live",
  overviewDeckTab: "analysis",
  showTickerTape: true,
  open: (kind) => set((state) => ({ tabs: state.tabs.includes(kind) ? state.tabs : [...state.tabs, kind], active: kind })),
  close: (kind) => set((state) => {
    if (kind === "overview") return state;
    const index = state.tabs.indexOf(kind);
    const tabs = state.tabs.filter((tab) => tab !== kind);
    return { tabs, active: state.active === kind ? tabs[Math.max(0, index - 1)] : state.active };
  }),
  toggleFocus: () => set((state) => ({ focus: !state.focus })),
  toggleLeftRail: () => set((state) => ({ leftRailOpen: !state.leftRailOpen, focus: false })),
  toggleRightRail: () => set((state) => ({ rightRailOpen: !state.rightRailOpen, focus: false })),
  setRightRailTab: (rightRailTab) => set({ rightRailTab }),
  setOverviewDeckTab: (overviewDeckTab) => set({ overviewDeckTab }),
  toggleTickerTape: () => set((state) => ({ showTickerTape: !state.showTickerTape })),
}), {
  name: "gi-workspace-v2",
  skipHydration: true,
  partialize: (state) => ({
    tabs: state.tabs,
    active: state.active,
    focus: state.focus,
    leftRailOpen: state.leftRailOpen,
    rightRailOpen: state.rightRailOpen,
    rightRailTab: state.rightRailTab,
    overviewDeckTab: state.overviewDeckTab,
    showTickerTape: state.showTickerTape,
  }),
  merge: (persisted, current) => {
    if (!persisted || typeof persisted !== "object") return current;
    const saved = persisted as Partial<WorkspaceState>;
    const tabs = Array.isArray(saved.tabs) ? [...new Set<WidgetKind>(["overview", ...saved.tabs.filter((kind) => widgetKinds.includes(kind))])] : defaults;
    return {
      ...current,
      tabs,
      active: saved.active && tabs.includes(saved.active) ? saved.active : "overview",
      focus: saved.focus === true,
      leftRailOpen: typeof saved.leftRailOpen === "boolean" ? saved.leftRailOpen : true,
      rightRailOpen: typeof saved.rightRailOpen === "boolean" ? saved.rightRailOpen : true,
      rightRailTab: saved.rightRailTab && rightRailTabs.includes(saved.rightRailTab) ? saved.rightRailTab : "live",
      overviewDeckTab: saved.overviewDeckTab && overviewDeckTabs.includes(saved.overviewDeckTab) ? saved.overviewDeckTab : "analysis",
      showTickerTape: typeof saved.showTickerTape === "boolean" ? saved.showTickerTape : true,
    };
  },
}));
