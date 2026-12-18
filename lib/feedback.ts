"use client";

/** Haptics via the Vibration API (Android). iOS Safari has no Vibration API: feedback is visual-only there. */
export function haptic(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator && getPref("haptics"))
      navigator.vibrate(pattern);
  } catch {
    /* unsupported */
  }
}

export const HAPTIC = {
  tick: 10,
  tap: 8,
  select: [10, 30, 10],
  success: [14, 40, 22],
  pr: [20, 60, 20, 60, 40],
  timerEnd: [200, 100, 200],
};

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  gain = 0.12,
  type: OscillatorType = "sine",
) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, a.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + dur + 0.05);
}

export type SoundKind = "set" | "timer" | "pr" | "beep" | "go";

/** Gentle synthesised UI sounds (off by default; timers can force them on). */
export function playSound(kind: SoundKind, force = false) {
  if (!force && !getPref("sounds")) return;
  switch (kind) {
    case "set":
      tone(880, 0, 0.12, 0.08);
      break;
    case "beep":
      tone(660, 0, 0.12, 0.1, "triangle");
      break;
    case "go":
      tone(990, 0, 0.32, 0.12, "triangle");
      break;
    case "timer":
      tone(660, 0, 0.18);
      tone(880, 0.2, 0.18);
      tone(1100, 0.4, 0.3);
      break;
    case "pr":
      tone(784, 0, 0.14);
      tone(988, 0.12, 0.14);
      tone(1319, 0.24, 0.35);
      break;
  }
}

/** Unlock audio on a user gesture so later timer sounds can play. */
export function primeAudio() {
  audio();
}

// Lightweight mirror of the haptics/sounds settings, kept in sync by the app providers.
const prefs = { haptics: true, sounds: false };
export function setFeedbackPrefs(p: Partial<typeof prefs>) {
  Object.assign(prefs, p);
}
function getPref(k: keyof typeof prefs) {
  return prefs[k];
}
