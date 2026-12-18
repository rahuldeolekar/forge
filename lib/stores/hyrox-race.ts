"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface HyroxRaceState {
  /** Wall-clock start of the race; null when no race is running. */
  startedAt: number | null;
  /** marks[i] = the moment segment i was completed. */
  marks: number[];
  includeRoxzone: boolean;
  division: string;
  start: (division: string, includeRoxzone: boolean) => void;
  next: () => void;
  undo: () => void;
  reset: () => void;
}

/** Persisted so a reload or a locked phone mid-race never loses splits. */
export const useHyroxRace = create<HyroxRaceState>()(
  persist(
    (set, get) => ({
      startedAt: null,
      marks: [],
      includeRoxzone: true,
      division: "open-men",
      start: (division, includeRoxzone) =>
        set({ startedAt: Date.now(), marks: [], division, includeRoxzone }),
      next: () => {
        if (get().startedAt) set({ marks: [...get().marks, Date.now()] });
      },
      undo: () => set({ marks: get().marks.slice(0, -1) }),
      reset: () => set({ startedAt: null, marks: [] }),
    }),
    { name: "forge:hyrox-race" },
  ),
);
