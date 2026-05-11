export type PetMood = "happy" | "normal" | "stressed" | "exhausted";

export type ReactionKind = "open" | "close" | "undo" | "streak" | null;

export type StaleLevel = "fresh" | "soft" | "stale" | "ancient";

export interface TabSnapshot {
  id: number;
  windowId?: number;
  title: string;
  url?: string;
  favIconUrl?: string;
  domain: string;
  lastActiveAt: number;
  active?: boolean;
  staleLevel: StaleLevel;
}

export interface ClosedTabRecord {
  id: number;
  title: string;
  url?: string;
  domain: string;
  favIconUrl?: string;
  windowId?: number;
  closedAt: number;
  careAwarded: number;
}

export interface TabMagotchiState {
  tabs: TabSnapshot[];
  staleTabs: TabSnapshot[];
  tabCount: number;
  staleCount: number;
  ancientCount: number;
  stressScore: number;
  mood: PetMood;
  carePoints: number;
  closeEvents: number[];
  lastReaction: {
    kind: ReactionKind;
    at: number;
    careDelta?: number;
    domain?: string;
  };
  undo?: ClosedTabRecord;
  soundEnabled: boolean;
  updatedAt: number;
}

export type RuntimeMessage =
  | { type: "STATE_UPDATED"; state: TabMagotchiState }
  | { type: "CLOSE_TAB"; tab: TabSnapshot }
  | { type: "UNDO_CLOSE" }
  | { type: "SET_SOUND"; enabled: boolean }
  | { type: "REFRESH_STATE" };
