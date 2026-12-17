"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarCollapsed: boolean;
  commandOpen: boolean;
  coachOpen: boolean;
  coachPrefill: string | null;
  toggleSidebar: () => void;
  setCommandOpen: (o: boolean) => void;
  openCoach: (prefill?: string) => void;
  setCoachOpen: (o: boolean) => void;
  consumePrefill: () => string | null;
}

export const useUI = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      commandOpen: false,
      coachOpen: false,
      coachPrefill: null,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setCommandOpen: (o) => set({ commandOpen: o }),
      openCoach: (prefill) => set({ coachOpen: true, coachPrefill: prefill ?? null }),
      setCoachOpen: (o) => set({ coachOpen: o }),
      consumePrefill: () => {
        const p = get().coachPrefill;
        if (p) set({ coachPrefill: null });
        return p;
      },
    }),
    { name: "forge:ui", partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) },
  ),
);
