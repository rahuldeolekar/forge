"use client";

import { create } from "zustand";
import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import type { LiveExercise, LiveSet, PRType, Session, SetLog } from "@/lib/schemas";
import { addExerciseToLive, exerciseHistory, livePRs } from "@/lib/workout/engine";

export interface Celebration {
  id: string;
  exerciseId: string;
  prs: PRType[];
  set: LiveSet;
}

interface WorkoutState {
  session: Session | null;
  loaded: boolean;
  history: Record<string, SetLog[][]>;
  celebration: Celebration | null;
  load: () => Promise<Session | null>;
  ensureHistory: (exerciseId: string) => Promise<SetLog[][]>;
  setCurrent: (i: number) => void;
  updateSet: (ei: number, si: number, patch: Partial<LiveSet>) => void;
  completeSet: (ei: number, si: number) => Promise<PRType[]>;
  uncompleteSet: (ei: number, si: number) => void;
  addSet: (ei: number) => void;
  removeSet: (ei: number, si: number) => void;
  addExercise: (exerciseId: string) => Promise<void>;
  swapExercise: (ei: number, exerciseId: string) => Promise<void>;
  removeExercise: (ei: number) => LiveExercise | undefined;
  restoreExercise: (ei: number, le: LiveExercise) => void;
  toggleSkip: (ei: number) => void;
  move: (from: number, to: number) => void;
  setNotes: (notes: string) => void;
  patchSession: (patch: Partial<Session>) => void;
  clearCelebration: () => void;
  reset: () => void;
}

// Serialise writes so a fast run of taps can never persist out of order.
let chain: Promise<unknown> = Promise.resolve();
function persist(s: Session) {
  chain = chain.then(() => repos.sessions.put(s)).catch(() => undefined);
}

export const useWorkout = create<WorkoutState>()((set, get) => {
  const mutate = (fn: (s: Session) => void) => {
    const cur = get().session;
    if (!cur) return;
    const next = structuredClone(cur);
    fn(next);
    next.updatedAt = Date.now();
    set({ session: next });
    persist(next);
  };

  return {
    session: null,
    loaded: false,
    history: {},
    celebration: null,

    load: async () => {
      const s = (await repos.sessions.active()) ?? null;
      set({ session: s, loaded: true });
      return s;
    },

    ensureHistory: async (exerciseId) => {
      const cached = get().history[exerciseId];
      if (cached) return cached;
      const h = await exerciseHistory(exerciseId, get().session?.id);
      set((st) => ({ history: { ...st.history, [exerciseId]: h } }));
      return h;
    },

    setCurrent: (i) =>
      mutate((s) => {
        s.currentIndex = i;
      }),

    updateSet: (ei, si, patch) =>
      mutate((s) => {
        const target = s.live?.[ei]?.sets[si];
        if (target) Object.assign(target, patch);
      }),

    completeSet: async (ei, si) => {
      const s = get().session;
      const le = s?.live?.[ei];
      const target = le?.sets[si];
      if (!s || !le || !target) return [];
      const history = await get().ensureHistory(le.exerciseId);
      const earlier = le.sets.slice(0, si).filter((x) => x.done);
      const prs = livePRs(le.exerciseId, s.id, target, earlier, history);
      mutate((n) => {
        const t = n.live![ei].sets[si];
        t.done = true;
        t.completedAt = Date.now();
        t.prs = prs;
      });
      if (prs.length)
        set({ celebration: { id: uid(), exerciseId: le.exerciseId, prs, set: target } });
      return prs;
    },

    uncompleteSet: (ei, si) =>
      mutate((s) => {
        const t = s.live?.[ei]?.sets[si];
        if (t) {
          t.done = false;
          t.prs = [];
          t.completedAt = undefined;
        }
      }),

    addSet: (ei) =>
      mutate((s) => {
        const le = s.live?.[ei];
        if (!le) return;
        const last = le.sets[le.sets.length - 1];
        le.sets.push({
          id: uid(),
          setType: last?.setType === "warmup" ? "working" : (last?.setType ?? "working"),
          weightKg: last?.weightKg ?? 0,
          reps: last?.reps ?? 0,
          durationSec: last?.durationSec,
          distanceM: last?.distanceM,
          done: false,
        });
      }),

    removeSet: (ei, si) =>
      mutate((s) => {
        s.live?.[ei]?.sets.splice(si, 1);
      }),

    addExercise: async (exerciseId) => {
      const s = get().session;
      if (!s) return;
      const le = await addExerciseToLive(s, exerciseId);
      if (!le) return;
      mutate((n) => {
        n.live = [...(n.live ?? []), le];
        n.currentIndex = n.live.length - 1;
      });
    },

    swapExercise: async (ei, exerciseId) => {
      const s = get().session;
      if (!s) return;
      const fresh = await addExerciseToLive(s, exerciseId);
      if (!fresh) return;
      mutate((n) => {
        const old = n.live![ei];
        // Keep the block, rest and rep targets; carry the set count over.
        n.live![ei] = {
          ...fresh,
          id: old.id,
          blockId: old.blockId,
          blockType: old.blockType,
          restSec: old.restSec,
          sets: old.sets.map((os, i) => ({
            ...(fresh.sets[i] ?? fresh.sets[fresh.sets.length - 1]),
            id: os.id,
            done: false,
          })),
        };
      });
    },

    removeExercise: (ei) => {
      const le = get().session?.live?.[ei];
      mutate((s) => {
        s.live?.splice(ei, 1);
        s.currentIndex = Math.max(0, Math.min(s.currentIndex ?? 0, (s.live?.length ?? 1) - 1));
      });
      return le;
    },

    restoreExercise: (ei, le) =>
      mutate((s) => {
        s.live?.splice(ei, 0, le);
      }),

    toggleSkip: (ei) =>
      mutate((s) => {
        const le = s.live?.[ei];
        if (le) le.skipped = !le.skipped;
      }),

    move: (from, to) =>
      mutate((s) => {
        if (!s.live || to < 0 || to >= s.live.length) return;
        const [x] = s.live.splice(from, 1);
        s.live.splice(to, 0, x);
        if (s.currentIndex === from) s.currentIndex = to;
      }),

    setNotes: (notes) =>
      mutate((s) => {
        s.notes = notes;
      }),
    patchSession: (patch) =>
      mutate((s) => {
        Object.assign(s, patch);
      }),
    clearCelebration: () => set({ celebration: null }),
    reset: () => set({ session: null, history: {}, celebration: null }),
  };
});
