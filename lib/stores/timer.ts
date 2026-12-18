"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_CONFIGS, type TimerConfig } from "@/lib/timer";

interface TimerState {
  config: TimerConfig;
  saved: TimerConfig[];
  /** Wall-clock start (ms) of the current run, adjusted for pauses. */
  startedAt: number | null;
  pausedAt: number | null;
  /** AMRAP rounds tapped. */
  tally: number;
  finishedAt: number | null;
  setConfig: (c: TimerConfig) => void;
  save: (c: TimerConfig) => void;
  removeSaved: (name: string) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  tap: (delta: number) => void;
  finish: () => void;
}

/** Persisted so a running timer survives navigation, reloads and a locked phone. */
export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      config: DEFAULT_CONFIGS.emom,
      saved: [],
      startedAt: null,
      pausedAt: null,
      tally: 0,
      finishedAt: null,
      setConfig: (config) => set({ config }),
      save: (c) =>
        set({ saved: [c, ...get().saved.filter((x) => x.name !== c.name)].slice(0, 20) }),
      removeSaved: (name) => set({ saved: get().saved.filter((x) => x.name !== name) }),
      start: () => set({ startedAt: Date.now(), pausedAt: null, tally: 0, finishedAt: null }),
      pause: () => {
        if (get().startedAt && !get().pausedAt) set({ pausedAt: Date.now() });
      },
      resume: () => {
        const { startedAt, pausedAt } = get();
        if (startedAt && pausedAt)
          set({ startedAt: startedAt + (Date.now() - pausedAt), pausedAt: null });
      },
      reset: () => set({ startedAt: null, pausedAt: null, tally: 0, finishedAt: null }),
      tap: (d) => set({ tally: Math.max(0, get().tally + d) }),
      finish: () => set({ finishedAt: get().pausedAt ?? Date.now() }),
    }),
    { name: "forge:timer" },
  ),
);

export function elapsedSec(
  s: Pick<TimerState, "startedAt" | "pausedAt" | "finishedAt">,
  now: number,
): number {
  if (!s.startedAt) return 0;
  const end = s.finishedAt ?? s.pausedAt ?? now;
  return (end - s.startedAt) / 1000;
}
