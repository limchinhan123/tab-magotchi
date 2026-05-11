import { makeInitialState, scoreTabs } from "./scoring";
import type { TabMagotchiState, TabSnapshot } from "./types";

const now = Date.now();

const mockTabs: TabSnapshot[] = [
  tab(1, "Inbox", "mail.google.com", now - 40 * 60 * 1000, "fresh"),
  tab(2, "Calendar", "calendar.google.com", now - 25 * 60 * 1000, "fresh"),
  tab(3, "Music", "spotify.com", now - 16 * 60 * 1000, "fresh"),
  tab(4, "Chrome Extensions tabs API", "developer.chrome.com", now - 13 * 60 * 60 * 1000, "stale"),
  tab(5, "Mushroom character palette", "coolors.co", now - 56 * 60 * 60 * 1000, "ancient"),
  tab(6, "Unread article about focus rituals", "longreads.com", now - 18 * 60 * 60 * 1000, "stale"),
  tab(7, "Design references for cozy game UI", "figma.com", now - 3 * 60 * 60 * 1000, "soft"),
  tab(8, "Recipe I forgot about", "bonappetit.com", now - 74 * 60 * 60 * 1000, "ancient"),
  tab(9, "Old docs thread", "notion.so", now - 28 * 60 * 60 * 1000, "stale"),
  tab(10, "Weekend tabs", "airbnb.com", now - 49 * 60 * 60 * 1000, "ancient")
];

export function makeMockState(): TabMagotchiState {
  const scored = scoreTabs(mockTabs, now);
  return {
    ...makeInitialState(now),
    ...scored,
    carePoints: 12,
    lastReaction: { kind: null, at: now },
    updatedAt: now
  };
}

function tab(id: number, title: string, domain: string, lastActiveAt: number, staleLevel: TabSnapshot["staleLevel"]): TabSnapshot {
  return {
    id,
    title,
    url: `https://${domain}/`,
    domain,
    lastActiveAt,
    staleLevel,
    favIconUrl: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
  };
}
