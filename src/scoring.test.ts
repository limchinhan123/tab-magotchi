import { describe, expect, it } from "vitest";
import {
  ANCIENT_MS,
  HEALTHY_TAB_FLOOR,
  OPEN_PENALTY_BY_MOOD,
  SOFT_STALE_MS,
  STALE_MS,
  careForClose,
  classifyStaleLevel,
  isStreak,
  scoreTabs
} from "./scoring";
import type { TabSnapshot } from "./types";

const now = new Date("2026-05-10T12:00:00Z").getTime();

describe("stale classification", () => {
  it("uses the 2h / 12h / 48h thresholds", () => {
    expect(classifyStaleLevel(now - SOFT_STALE_MS, now)).toBe("soft");
    expect(classifyStaleLevel(now - STALE_MS, now)).toBe("stale");
    expect(classifyStaleLevel(now - ANCIENT_MS, now)).toBe("ancient");
  });
});

describe("mood scoring", () => {
  it("keeps 0-5 tabs healthy even when some are inactive", () => {
    const tabs = Array.from({ length: HEALTHY_TAB_FLOOR }, (_, index) =>
      makeTab(index + 1, now - ANCIENT_MS - index)
    );

    const result = scoreTabs(tabs, now);

    expect(result.tabCount).toBe(5);
    expect(result.staleTabs).toHaveLength(5);
    expect(result.mood).toBe("happy");
    expect(result.stressScore).toBe(0);
  });

  it("shows every stale tab and does not cap the dataset", () => {
    const tabs = Array.from({ length: 9 }, (_, index) => makeTab(index + 1, now - STALE_MS - index));

    const result = scoreTabs(tabs, now);

    expect(result.staleTabs).toHaveLength(9);
  });

  it("does not add open penalty when already exhausted", () => {
    expect(OPEN_PENALTY_BY_MOOD.exhausted).toBe(0);
  });
});

describe("rewards", () => {
  it("rewards older inactive tabs more than soft stale tabs", () => {
    expect(careForClose("soft")).toBe(1);
    expect(careForClose("stale")).toBe(2);
    expect(careForClose("ancient")).toBe(3);
  });

  it("detects streak windows", () => {
    expect(isStreak([now - 30_000, now - 20_000, now - 10_000], now).three).toBe(true);
    expect(isStreak([now - 170_000, now - 140_000, now - 90_000, now - 50_000, now - 5_000], now).five).toBe(true);
  });
});

function makeTab(id: number, lastActiveAt: number): TabSnapshot {
  return {
    id,
    title: `Tab ${id}`,
    url: `https://example${id}.com`,
    domain: `example${id}.com`,
    lastActiveAt,
    staleLevel: "fresh"
  };
}
