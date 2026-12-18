"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { repos } from "@/lib/db/repos";
import { DEFAULT_SETTINGS } from "@/lib/db/defaults";
import type { Exercise, Settings } from "@/lib/schemas";

export function useSettings(): Settings & { loaded: boolean } {
  const s = useLiveQuery(() => repos.settings.get(), []);
  return useMemo(() => ({ ...(s ?? DEFAULT_SETTINGS), loaded: !!s }), [s]);
}

export function useExercises() {
  const list = useLiveQuery(() => repos.exercises.all(), []);
  const map = useMemo(() => {
    const m: Record<string, Exercise> = {};
    for (const e of list ?? []) m[e.id] = e;
    return m;
  }, [list]);
  return { list: list ?? [], map, loading: list === undefined };
}

export function useRoutines() {
  return useLiveQuery(() => repos.routines.all(), []);
}

export function usePrograms() {
  return useLiveQuery(() => repos.programs.all(), []);
}

export function useFavouriteLists() {
  return useLiveQuery(
    async () => (await repos.favouriteLists.all()).sort((a, b) => a.createdAt - b.createdAt),
    [],
  );
}

export function useCompletedSessions(from = 0) {
  return useLiveQuery(
    async () => (await repos.sessions.completed(from)).sort((a, b) => b.startedAt - a.startedAt),
    [from],
  );
}

export function useSetLogsSince(from: number) {
  return useLiveQuery(() => repos.setLogs.inRange(from), [from]);
}

export function useActiveSession() {
  return useLiveQuery(() => repos.sessions.active(), []);
}
