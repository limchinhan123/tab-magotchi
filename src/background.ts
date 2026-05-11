import { careForClose, isStreak, makeInitialState, scoreTabs } from "./scoring";
import type { ClosedTabRecord, RuntimeMessage, TabMagotchiState, TabSnapshot } from "./types";
import { toSnapshot } from "./tabUtils";

const STATE_KEY = "tabMagotchiState";
const ACTIVE_KEY = "tabMagotchiLastActive";
const UNDO_MS = 8_000;

void refreshState();

chrome.action.onClicked.addListener(() => {
  void openTabMagotchi();
});

chrome.tabs.onCreated.addListener((tab) => {
  if (typeof tab.id === "number") {
    void markActive(tab.id);
  }
  void refreshState("open");
});

chrome.tabs.onRemoved.addListener(() => {
  void refreshState();
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  void markActive(activeInfo.tabId).then(() => refreshState());
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.status === "complete" || changeInfo.title || changeInfo.favIconUrl) {
    void refreshState();
  }
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type === "REFRESH_STATE") {
    refreshState().then(sendResponse);
    return true;
  }
  if (message.type === "CLOSE_TAB") {
    closeTab(message.tab).then(sendResponse);
    return true;
  }
  if (message.type === "UNDO_CLOSE") {
    undoClose().then(sendResponse);
    return true;
  }
  if (message.type === "SET_SOUND") {
    setSound(message.enabled).then(sendResponse);
    return true;
  }
  return false;
});

async function refreshState(kind: TabMagotchiState["lastReaction"]["kind"] = null) {
  const now = Date.now();
  const [previous, activeMap, tabs] = await Promise.all([getState(), getActiveMap(), queryTabs()]);
  const snapshots = tabs
    .map((tab) => {
      const lastActiveAt = getLastActiveAt(tab, activeMap, now);
      return toSnapshot(tab, lastActiveAt, now);
    })
    .filter((tab): tab is TabSnapshot => Boolean(tab));

  const scored = scoreTabs(snapshots, now, kind === "open" ? previous.mood : undefined);
  const next: TabMagotchiState = {
    ...previous,
    ...scored,
    lastReaction: kind ? { kind, at: now } : previous.lastReaction,
    undo: previous.undo && now - previous.undo.closedAt <= UNDO_MS ? previous.undo : undefined,
    updatedAt: now
  };

  await setState(next);
  broadcast(next);
  return next;
}

async function closeTab(tab: TabSnapshot) {
  const previous = await getState();
  const now = Date.now();
  const careDelta = careForClose(tab.staleLevel);
  const closeEvents = [...previous.closeEvents.filter((at) => now - at <= 180_000), now];
  const streak = isStreak(closeEvents, now);
  const undo: ClosedTabRecord = {
    id: tab.id,
    title: tab.title,
    url: tab.url,
    domain: tab.domain,
    favIconUrl: tab.favIconUrl,
    windowId: tab.windowId,
    closedAt: now,
    careAwarded: careDelta
  };

  const optimistic: TabMagotchiState = {
    ...previous,
    carePoints: previous.carePoints + careDelta,
    closeEvents,
    undo,
    lastReaction: {
      kind: streak.five || streak.three ? "streak" : "close",
      at: now,
      careDelta,
      domain: tab.domain
    },
    updatedAt: now
  };
  await setState(optimistic);
  broadcast(optimistic);

  try {
    await removeTab(tab.id);
  } catch {
    const failed: TabMagotchiState = {
      ...optimistic,
      undo: undefined,
      carePoints: Math.max(0, optimistic.carePoints - careDelta),
      lastReaction: { kind: null, at: now },
      updatedAt: Date.now()
    };
    await setState(failed);
    broadcast(failed);
    return failed;
  }

  return refreshState("close");
}

async function undoClose() {
  const previous = await getState();
  const undo = previous.undo;
  if (!undo || !undo.url || Date.now() - undo.closedAt > UNDO_MS || !canReopenUrl(undo.url)) {
    const next = { ...previous, undo: undefined, lastReaction: { kind: "undo" as const, at: Date.now(), domain: undo?.domain } };
    await setState(next);
    broadcast(next);
    return next;
  }

  try {
    await createTab(undo.url, undo.windowId);
    const next: TabMagotchiState = {
      ...previous,
      undo: undefined,
      carePoints: Math.max(0, previous.carePoints - undo.careAwarded),
      lastReaction: { kind: "undo", at: Date.now(), domain: undo.domain },
      updatedAt: Date.now()
    };
    await setState(next);
    broadcast(next);
    return next;
  } catch {
    const next = { ...previous, undo: undefined, lastReaction: { kind: "undo" as const, at: Date.now(), domain: undo.domain } };
    await setState(next);
    broadcast(next);
    return next;
  }
}

async function setSound(enabled: boolean) {
  const previous = await getState();
  const next = { ...previous, soundEnabled: enabled, updatedAt: Date.now() };
  await setState(next);
  broadcast(next);
  return next;
}

async function markActive(tabId: number) {
  const activeMap = await getActiveMap();
  activeMap[String(tabId)] = Date.now();
  await chrome.storage.local.set({ [ACTIVE_KEY]: activeMap });
}

function getLastActiveAt(tab: chrome.tabs.Tab, activeMap: Record<string, number>, now: number) {
  if (tab.active) return now;
  if (typeof tab.lastAccessed === "number") return tab.lastAccessed;
  if (typeof tab.id === "number" && activeMap[String(tab.id)]) return activeMap[String(tab.id)];
  return now;
}

function canReopenUrl(url: string) {
  return /^https?:\/\//.test(url) || /^file:\/\//.test(url);
}

async function getState(): Promise<TabMagotchiState> {
  const result = await chrome.storage.local.get(STATE_KEY);
  return (result[STATE_KEY] as TabMagotchiState | undefined) || makeInitialState();
}

async function setState(state: TabMagotchiState) {
  await chrome.storage.local.set({ [STATE_KEY]: state });
}

async function getActiveMap(): Promise<Record<string, number>> {
  const result = await chrome.storage.local.get(ACTIVE_KEY);
  return (result[ACTIVE_KEY] as Record<string, number> | undefined) || {};
}

function queryTabs() {
  return chrome.tabs.query({});
}

function removeTab(tabId: number) {
  return chrome.tabs.remove(tabId);
}

async function openTabMagotchi() {
  const url = chrome.runtime.getURL("index.html");
  const existing = await chrome.tabs.query({ url });
  if (existing[0]?.id) {
    await chrome.tabs.update(existing[0].id, { active: true });
    if (existing[0].windowId) {
      await chrome.windows.update(existing[0].windowId, { focused: true });
    }
    return;
  }
  await chrome.tabs.create({ url, active: true });
}

async function createTab(url: string, windowId?: number) {
  const createProperties: chrome.tabs.CreateProperties = { url, active: false };
  if (typeof windowId === "number") {
    createProperties.windowId = windowId;
  }
  try {
    return await chrome.tabs.create(createProperties);
  } catch {
    return chrome.tabs.create({ url, active: false });
  }
}

function broadcast(state: TabMagotchiState) {
  chrome.runtime.sendMessage({ type: "STATE_UPDATED", state } satisfies RuntimeMessage).catch(() => undefined);
}
