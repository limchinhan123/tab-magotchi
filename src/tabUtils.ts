import type { TabSnapshot } from "./types";
import { classifyStaleLevel } from "./scoring";

export function domainFromUrl(url?: string) {
  if (!url) return "new tab";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "local tab";
  }
}

export function formatAge(lastActiveAt: number, now = Date.now()) {
  const minutes = Math.max(1, Math.floor((now - lastActiveAt) / 60_000));
  if (minutes < 60) return `resting ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `resting ${hours}h`;
  return `resting ${Math.floor(hours / 24)}d`;
}

export function toSnapshot(tab: chrome.tabs.Tab, lastActiveAt: number, now = Date.now()): TabSnapshot | null {
  if (typeof tab.id !== "number") return null;
  return {
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || domainFromUrl(tab.url),
    url: tab.url,
    favIconUrl: tab.favIconUrl,
    domain: domainFromUrl(tab.url),
    lastActiveAt,
    active: tab.active,
    staleLevel: classifyStaleLevel(lastActiveAt, now)
  };
}
