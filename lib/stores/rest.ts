"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface RestState {
  /** Epoch ms when the rest ends; null when idle. */
  endsAt: number | null;
  duration: number;
  label: string;
  /** Set when a timer finished so the UI can flash once. */
  finishedAt: number | null;
  start: (sec: number, label?: string) => void;
  adjust: (deltaSec: number) => void;
  skip: () => void;
  markFinished: () => void;
}

/** Rest timer. Persisted, so it survives navigation and reloads. */
export const useRest = create<RestState>()(
  persist(
    (set, get) => ({
      endsAt: null,
      duration: 0,
      label: "",
      finishedAt: null,
      start: (sec, label = "Rest") =>
        set({ endsAt: Date.now() + sec * 1000, duration: sec, label, finishedAt: null }),
      adjust: (d) => {
        const { endsAt, duration } = get();
        if (!endsAt) return;
        const next = Math.max(Date.now() + 1000, endsAt + d * 1000);
        set({ endsAt: next, duration: Math.max(1, duration + d) });
      },
      skip: () => set({ endsAt: null }),
      markFinished: () => set({ endsAt: null, finishedAt: Date.now() }),
    }),
    { name: "forge:rest" },
  ),
);

export function remainingSec(endsAt: number | null, now = Date.now()): number {
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
