"use client";

import { useMemo } from "react";
import { usePrograms, useRoutines } from "./data";
import { currentProgramWeek, routinesForDay } from "@/lib/programs";
import { mondayIndex } from "@/lib/calc/format";
import type { Routine } from "@/lib/schemas";

/** Routines, the active program and what's on today and the rest of the week. */
export function usePlan() {
  const routines = useRoutines();
  const programs = usePrograms();
  return useMemo(() => {
    const rs = routines ?? [];
    const ps = programs ?? [];
    const active = ps.find((p) => p.active);
    const week = active ? currentProgramWeek(active) : undefined;
    const today = mondayIndex();
    const byDay: Routine[][] = Array.from({ length: 7 }, (_, d) => routinesForDay(rs, ps, d));
    let next: { day: number; routine: Routine } | undefined;
    for (let k = 1; k <= 7 && !next; k++) {
      const d = (today + k) % 7;
      if (byDay[d][0]) next = { day: d, routine: byDay[d][0] };
    }
    return {
      loading: routines === undefined || programs === undefined,
      routines: rs,
      programs: ps,
      active,
      week,
      today,
      todays: byDay[today],
      byDay,
      next,
      deload: !!week?.week?.deload && !week.finished,
    };
  }, [routines, programs]);
}
