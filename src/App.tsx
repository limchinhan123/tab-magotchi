import { useEffect, useMemo, useState } from "react";
import { HEALTHY_TAB_FLOOR, isStreak, scoreTabs } from "./scoring";
import { makeMockState } from "./mockState";
import type { PetMood, RuntimeMessage, TabMagotchiState, TabSnapshot } from "./types";
import { formatAge } from "./tabUtils";

type PetBehavior = "idle" | "blink" | "wiggle" | "settle";

const PET_ANIMATIONS = {
  idle: makeFrames("idle"),
  reward: makeFrames("reward"),
  stress: makeFrames("stress"),
  exhausted: makeFrames("exhausted")
};

const isExtension = typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);

export default function App() {
  const [state, setState] = useState<TabMagotchiState>(() => makeMockState());
  const [closingId, setClosingId] = useState<number | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [behavior, setBehavior] = useState<PetBehavior>("idle");
  const [behaviorStartedAt, setBehaviorStartedAt] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 160);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let timeoutId = 0;

    function scheduleNext() {
      const delay = 900 + Math.random() * 2600;
      timeoutId = window.setTimeout(() => {
        const next = chooseIdleBehavior();
        setBehavior(next);
        setBehaviorStartedAt(Date.now());
        const duration = next === "idle" ? 1800 + Math.random() * 3000 : next === "settle" ? 1400 : 850;
        timeoutId = window.setTimeout(() => {
          setBehavior("idle");
          setBehaviorStartedAt(Date.now());
          scheduleNext();
        }, duration);
      }, delay);
    }

    scheduleNext();
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!isExtension) return;

    chrome.runtime.sendMessage({ type: "REFRESH_STATE" } satisfies RuntimeMessage, (next) => {
      if (next) setState(next);
    });

    const listener = (message: RuntimeMessage) => {
      if (message.type === "STATE_UPDATED") {
        setState(message.state);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  useEffect(() => {
    const reaction = state.lastReaction;
    if (reaction.kind === "close" || reaction.kind === "streak") {
      if (state.soundEnabled) {
        playRewardChime(reaction.kind === "streak");
      }
      setSnackbar(`Tab tucked away +${reaction.careDelta || 1} care`);
      const timeout = window.setTimeout(() => setSnackbar(null), 8_000);
      return () => window.clearTimeout(timeout);
    }
    if (reaction.kind === "undo" && reaction.domain) {
      setSnackbar(`Reopened ${reaction.domain}.`);
      const timeout = window.setTimeout(() => setSnackbar(null), 4_000);
      return () => window.clearTimeout(timeout);
    }
  }, [state.lastReaction]);

  const streak = useMemo(() => isStreak(state.closeEvents), [state.closeEvents]);
  const recommendedCount = Math.min(5, state.staleTabs.length);
  const moodCopy = getMoodCopy(state);
  const reactionAge = now - state.lastReaction.at;
  const reactionActive = reactionAge < getReactionDuration(state.lastReaction.kind);
  const reactionKind = reactionActive ? state.lastReaction.kind : null;
  const animationName = getAnimationName(state.mood, reactionKind);
  const frameIndex = getFrameIndex(animationName, now, state.lastReaction.at, reactionActive, behavior, behaviorStartedAt);
  const petFrame = PET_ANIMATIONS[animationName][frameIndex];

  function closeTab(tab: TabSnapshot) {
    setClosingId(tab.id);
    window.setTimeout(() => setClosingId(null), 420);

    if (!isExtension) {
      const careDelta = tab.staleLevel === "ancient" ? 3 : tab.staleLevel === "stale" ? 2 : 1;
      setState((previous) => ({
        ...previous,
        ...scoreTabs(previous.tabs.filter((item) => item.id !== tab.id)),
        carePoints: previous.carePoints + careDelta,
        closeEvents: [...previous.closeEvents, Date.now()],
        undo: {
          id: tab.id,
          title: tab.title,
          url: tab.url,
          domain: tab.domain,
          favIconUrl: tab.favIconUrl,
          windowId: tab.windowId,
          closedAt: Date.now(),
          careAwarded: careDelta
        },
        lastReaction: { kind: "close", at: Date.now(), careDelta, domain: tab.domain }
      }));
      return;
    }

    chrome.runtime.sendMessage({ type: "CLOSE_TAB", tab } satisfies RuntimeMessage);
  }

  function undoClose() {
    if (!isExtension) {
      setSnackbar(state.undo ? `Reopened ${state.undo.domain}.` : "Couldn't reopen this tab.");
      setState((previous) => ({
        ...previous,
        carePoints: Math.max(0, previous.carePoints - (previous.undo?.careAwarded || 0)),
        undo: undefined,
        lastReaction: { kind: "undo", at: Date.now(), domain: previous.undo?.domain }
      }));
      return;
    }
    chrome.runtime.sendMessage({ type: "UNDO_CLOSE" } satisfies RuntimeMessage);
  }

  function toggleSound() {
    const enabled = !state.soundEnabled;
    if (!isExtension) {
      setState((previous) => ({ ...previous, soundEnabled: enabled }));
      return;
    }
    chrome.runtime.sendMessage({ type: "SET_SOUND", enabled } satisfies RuntimeMessage);
  }

  return (
    <main className={`app mood-${state.mood} reaction-${reactionKind || "idle"}`}>
      <section className="hero-panel" aria-label="Tab-magotchi pet status">
        <header className="topbar">
          <div>
            <h1>Tab-magotchi</h1>
            <p>Your tabs affect how I feel.</p>
          </div>
          <button className="sound-toggle" onClick={toggleSound} aria-pressed={state.soundEnabled}>
            {state.soundEnabled ? "Sound on" : "Sound off"}
          </button>
        </header>

        <div className="pet-stage">
          <div className="pet-aura" />
          <div className="pet-shadow" />
          <img
            className={`pet-image behavior-${reactionKind ? "reacting" : behavior}`}
            src={petFrame}
            alt={`${animationName} mushroom pet animation frame`}
          />
          <RewardBurst reaction={reactionKind} />
          <div className="floating-care" aria-live="polite">
            {state.lastReaction.careDelta ? `+${state.lastReaction.careDelta} care` : ""}
          </div>
        </div>

        <div className="mood-card">
          <span className="mood-label">{moodCopy.label}</span>
          <p>{moodCopy.copy}</p>
        </div>

        <div className="stats-row" aria-label="Pet stats">
          <Stat label="tabs" value={state.tabCount} />
          <Stat label="care" value={state.carePoints} />
          <Stat label="streak" value={streak.five ? "5" : streak.three ? "3" : "0"} />
        </div>
      </section>

      <aside className="tabs-panel" aria-label="Resting tabs">
        <div className="panel-header">
          <div>
            <h2>Resting tabs</h2>
            <p>{getPanelCopy(state.staleTabs.length, state.tabCount)}</p>
          </div>
          <span className="tab-count">{state.staleTabs.length}</span>
        </div>

        <div className="tabs-list">
          {state.staleTabs.length === 0 ? (
            <div className="empty-state">
              <span>All clear</span>
              <p>I have plenty of room to breathe.</p>
            </div>
          ) : (
            state.staleTabs.map((tab, index) => (
              <TabCard
                key={tab.id}
                tab={tab}
                recommended={index < recommendedCount}
                closing={closingId === tab.id}
                onClose={() => closeTab(tab)}
              />
            ))
          )}
        </div>

        <p className="panel-footnote">
          Showing every resting tab. The first few are just the easiest places to start.
        </p>
      </aside>

      {(snackbar || state.undo) && (
        <div className="snackbar" role="status">
          <span>{snackbar || `Tab tucked away +${state.undo?.careAwarded || 1} care`}</span>
          {state.undo && <button onClick={undoClose}>Undo</button>}
        </div>
      )}
    </main>
  );
}

function TabCard({
  tab,
  recommended,
  closing,
  onClose
}: {
  tab: TabSnapshot;
  recommended: boolean;
  closing: boolean;
  onClose: () => void;
}) {
  return (
    <article className={`tab-card ${recommended ? "recommended" : ""} ${closing ? "closing" : ""}`}>
      <div className="favicon" aria-hidden="true">
        {tab.favIconUrl ? <img src={tab.favIconUrl} alt="" /> : tab.domain.charAt(0).toUpperCase()}
      </div>
      <div className="tab-copy">
        <h3>{tab.title}</h3>
        <p>
          {tab.domain} · {formatAge(tab.lastActiveAt)}
        </p>
      </div>
      <span className={`age-pill ${tab.staleLevel}`}>{tab.staleLevel === "soft" ? "soft" : tab.staleLevel}</span>
      <button className="close-tab" onClick={onClose} aria-label={`Close ${tab.title}`}>
        ×
      </button>
    </article>
  );
}

function RewardBurst({ reaction }: { reaction: RuntimeMessage["type"] | string | null }) {
  const active = reaction === "close" || reaction === "streak";
  return (
    <div className={`reward-burst ${active ? "active" : ""}`} aria-hidden="true">
      {Array.from({ length: 34 }, (_, index) => (
        <i
          key={index}
          className={index % 5 === 0 ? "star" : index % 3 === 0 ? "dot" : "paper"}
          style={{ ["--i" as string]: index }}
        />
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function getMoodCopy(state: TabMagotchiState) {
  if (state.tabCount <= HEALTHY_TAB_FLOOR) {
    return { label: "Healthy", copy: "I have room to breathe." };
  }
  if (state.mood === "happy") return { label: "Happy", copy: "That feels tidy and light." };
  if (state.mood === "normal") return { label: "Calm", copy: "A little tidy-up would feel nice." };
  if (state.mood === "stressed") return { label: "Stressed", copy: "I could use a little breathing room." };
  return { label: "Exhausted", copy: "One resting tab would help me perk up." };
}

function getPanelCopy(staleCount: number, tabCount: number) {
  if (tabCount <= HEALTHY_TAB_FLOOR) return "Optional tidy-ups only.";
  if (staleCount === 0) return "No pressure right now.";
  return "Pick one to tuck away.";
}

function getAnimationName(mood: PetMood, reaction: TabMagotchiState["lastReaction"]["kind"]) {
  if (reaction === "close" || reaction === "streak") return "reward";
  if (reaction === "open") return "stress";
  if (mood === "stressed") return "stress";
  if (mood === "exhausted") return "exhausted";
  return "idle";
}

function getFrameIndex(
  animationName: keyof typeof PET_ANIMATIONS,
  now: number,
  reactionAt: number,
  reactionActive: boolean,
  behavior: PetBehavior,
  behaviorStartedAt: number
) {
  const frameCount = PET_ANIMATIONS[animationName].length;
  if (reactionActive && animationName !== "idle") {
    const elapsed = Math.max(0, now - reactionAt);
    return Math.min(frameCount - 1, Math.floor(elapsed / 120));
  }

  if (animationName === "idle") {
    const elapsed = Math.max(0, now - behaviorStartedAt);
    if (behavior === "blink") return [0, 2, 3, 2, 0, 0][Math.min(5, Math.floor(elapsed / 130))];
    if (behavior === "wiggle") return [0, 1, 4, 5, 4, 1, 0][Math.min(6, Math.floor(elapsed / 120))];
    if (behavior === "settle") return [0, 3, 3, 4, 3, 0][Math.min(5, Math.floor(elapsed / 180))];
    return 0;
  }

  if (animationName === "stress") {
    return [0, 1, 2, 3, 4, 3, 2, 1][Math.floor(now / 190) % 8];
  }

  const frameMs = animationName === "exhausted" ? 220 : 160;
  return Math.floor(now / frameMs) % frameCount;
}

function getReactionDuration(reaction: TabMagotchiState["lastReaction"]["kind"]) {
  if (reaction === "streak") return 1400;
  if (reaction === "close") return 1100;
  if (reaction === "open") return 850;
  if (reaction === "undo") return 700;
  return 0;
}

function playRewardChime(isStreak: boolean) {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return;

  const audio = new AudioContextCtor();
  const now = audio.currentTime;
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.12, now + 0.025);
  master.gain.exponentialRampToValueAtTime(0.0001, now + (isStreak ? 0.72 : 0.5));
  master.connect(audio.destination);

  const notes = isStreak
    ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
    : [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((frequency, index) => {
    const noteStart = now + index * 0.055;
    const osc = audio.createOscillator();
    const noteGain = audio.createGain();
    osc.type = index % 2 === 0 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(frequency, noteStart);
    noteGain.gain.setValueAtTime(0.0001, noteStart);
    noteGain.gain.exponentialRampToValueAtTime(0.08, noteStart + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.18);
    osc.connect(noteGain);
    noteGain.connect(master);
    osc.start(noteStart);
    osc.stop(noteStart + 0.2);
  });

  playConfettiNoise(audio, master, now + 0.035, isStreak ? 0.24 : 0.16);
  window.setTimeout(() => void audio.close(), isStreak ? 850 : 650);
}

function makeFrames(name: "idle" | "reward" | "stress" | "exhausted") {
  return Array.from({ length: 6 }, (_, index) => `./assets/pet/animations/${name}/frame-${index}.png?v=1`);
}

function chooseIdleBehavior(): PetBehavior {
  const roll = Math.random();
  if (roll < 0.32) return "blink";
  if (roll < 0.58) return "wiggle";
  if (roll < 0.76) return "settle";
  return "idle";
}

function playConfettiNoise(audio: AudioContext, destination: GainNode, startAt: number, duration: number) {
  const sampleRate = audio.sampleRate;
  const frameCount = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = audio.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    const decay = 1 - index / frameCount;
    data[index] = (Math.random() * 2 - 1) * decay * 0.32;
  }

  const source = audio.createBufferSource();
  const noiseGain = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.setValueAtTime(900, startAt);
  noiseGain.gain.setValueAtTime(0.0001, startAt);
  noiseGain.gain.exponentialRampToValueAtTime(0.05, startAt + 0.015);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(destination);
  source.start(startAt);
  source.stop(startAt + duration);
}
