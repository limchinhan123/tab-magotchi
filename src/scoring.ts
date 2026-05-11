import type { PetMood, StaleLevel, TabMagotchiState, TabSnapshot } from "./types";

export const HEALTHY_TAB_FLOOR = 5;
export const SOFT_STALE_MS = 2 * 60 * 60 * 1000;
export const STALE_MS = 12 * 60 * 60 * 1000;
export const ANCIENT_MS = 48 * 60 * 60 * 1000;

export const OPEN_PENALTY_BY_MOOD: Record<PetMood, number> = {
  happy: 8,
  normal: 4,
  stressed: 2,
  exhausted: 0
};

export function classifyStaleLevel(lastActiveAt: number, now = Date.now()): StaleLevel {
  const age = Math.max(0, now - lastActiveAt);
  if (age >= ANCIENT_MS) return "ancient";
  if (age >= STALE_MS) return "stale";
  if (age >= SOFT_STALE_MS) return "soft";
  return "fresh";
}

export function careForClose(level: StaleLevel): number {
  if (level === "ancient") return 3;
  if (level === "stale") return 2;
  return 1;
}

export function scoreTabs(tabs: TabSnapshot[], now = Date.now(), openMood?: PetMood) {
  const hydrated = tabs.map((tab) => ({
    ...tab,
    staleLevel: classifyStaleLevel(tab.lastActiveAt, now)
  }));
  const staleTabs = hydrated
    .filter((tab) => tab.staleLevel !== "fresh" && !isInternalTab(tab.url))
    .sort((a, b) => staleRank(b.staleLevel) - staleRank(a.staleLevel) || a.lastActiveAt - b.lastActiveAt);

  const tabCount = hydrated.length;
  const staleCount = staleTabs.filter((tab) => tab.staleLevel === "stale").length;
  const ancientCount = staleTabs.filter((tab) => tab.staleLevel === "ancient").length;
  const softCount = staleTabs.filter((tab) => tab.staleLevel === "soft").length;

  let stressScore = Math.max(0, tabCount - HEALTHY_TAB_FLOOR) * 4;
  if (tabCount > HEALTHY_TAB_FLOOR) {
    stressScore += softCount * 1 + staleCount * 5 + ancientCount * 9;
  }
  if (openMood) {
    stressScore += OPEN_PENALTY_BY_MOOD[openMood];
  }

  const mood = moodFromScore(tabCount, stressScore);

  return {
    tabs: hydrated,
    staleTabs,
    tabCount,
    staleCount,
    ancientCount,
    stressScore,
    mood
  };
}

export function moodFromScore(tabCount: number, score: number): PetMood {
  if (tabCount <= HEALTHY_TAB_FLOOR) {
    return score > 14 ? "normal" : "happy";
  }
  if (score >= 76) return "exhausted";
  if (score >= 38) return "stressed";
  if (score >= 14) return "normal";
  return "happy";
}

export function isStreak(closeEvents: number[], now = Date.now()) {
  const inOneMinute = closeEvents.filter((at) => now - at <= 60_000).length;
  const inThreeMinutes = closeEvents.filter((at) => now - at <= 180_000).length;
  return {
    three: inOneMinute >= 3,
    five: inThreeMinutes >= 5
  };
}

export function makeInitialState(now = Date.now()): TabMagotchiState {
  return {
    tabs: [],
    staleTabs: [],
    tabCount: 0,
    staleCount: 0,
    ancientCount: 0,
    stressScore: 0,
    mood: "happy",
    carePoints: 0,
    closeEvents: [],
    lastReaction: { kind: null, at: now },
    soundEnabled: false,
    updatedAt: now
  };
}

function staleRank(level: StaleLevel) {
  return { fresh: 0, soft: 1, stale: 2, ancient: 3 }[level];
}

function isInternalTab(url?: string) {
  return !url || url.startsWith("chrome://") || url.startsWith("chrome-extension://") || url === "about:blank";
}
