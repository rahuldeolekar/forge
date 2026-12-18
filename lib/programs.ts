import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { findProgramTemplate, type ProgramTemplate, type TBlock } from "@/data/templates";
import type { Program, ProgramWeek, Routine, RoutineBlock, RoutineItem } from "@/lib/schemas";
import { mondayIndex } from "@/lib/calc/format";
import { startOfWeek } from "@/lib/calc/volume";

const WEEK = 7 * 86_400_000;

export function blocksFromTemplate(blocks: TBlock[]): RoutineBlock[] {
  return blocks.map((b) => ({
    id: uid(),
    type: b.type,
    rounds: b.rounds,
    label: b.label,
    items: b.items.map((it) => ({ id: uid(), ...it })),
  }));
}

export function buildProgramWeeks(
  t: ProgramTemplate,
  routineIdByKey: Record<string, string>,
): ProgramWeek[] {
  return Array.from({ length: t.weeks }, (_, w) => ({
    index: w,
    deload: t.deloadEvery > 0 && (w + 1) % t.deloadEvery === 0,
    focus: t.focus?.(w + 1),
    days: Object.entries(t.schedule).map(([day, key]) => ({
      day: Number(day),
      routineId: routineIdByKey[key],
    })),
  }));
}

/** Create routines + an active program from a template. Deactivates any other active program. */
export async function applyProgramTemplate(key: string): Promise<Program> {
  const t = findProgramTemplate(key);
  if (!t) throw new Error(`Unknown template ${key}`);
  const programId = uid();
  const routineIdByKey: Record<string, string> = {};
  for (const rt of t.routines) {
    const days = Object.entries(t.schedule)
      .filter(([, k]) => k === rt.key)
      .map(([d]) => Number(d));
    const r = await repos.routines.create({
      name: rt.name,
      description: rt.description,
      colour: rt.colour,
      scheduledDays: days,
      blocks: blocksFromTemplate(rt.blocks),
      programId,
      templateKey: rt.key,
    });
    routineIdByKey[rt.key] = r.id;
  }
  // Only one program drives the schedule at a time.
  for (const p of await repos.programs.all())
    if (p.active) await repos.programs.update(p.id, { active: false });
  // A newly applied program owns the weekly schedule: clear other routines' days that clash.
  const ownDays = new Set(Object.keys(t.schedule).map(Number));
  for (const r of await repos.routines.all()) {
    if (r.programId === programId) continue;
    const kept = r.scheduledDays.filter((d) => !ownDays.has(d));
    if (kept.length !== r.scheduledDays.length)
      await repos.routines.update(r.id, { scheduledDays: kept });
  }
  return repos.programs.create({
    id: programId,
    name: t.name,
    description: t.description,
    weeks: buildProgramWeeks(t, routineIdByKey),
    templateKey: t.key,
    startedAt: startOfWeek(Date.now(), 1),
    active: true,
  });
}

export function currentProgramWeek(
  p: Program,
  now = Date.now(),
): { index: number; week: ProgramWeek | undefined; finished: boolean } {
  if (!p.startedAt || p.weeks.length === 0) return { index: 0, week: p.weeks[0], finished: false };
  const idx = Math.floor((now - p.startedAt) / WEEK);
  if (idx < 0) return { index: 0, week: p.weeks[0], finished: false };
  if (idx >= p.weeks.length)
    return { index: p.weeks.length - 1, week: p.weeks[p.weeks.length - 1], finished: true };
  return { index: idx, week: p.weeks[idx], finished: false };
}

/** Routines scheduled for a day (Mon = 0). An active program's week mapping takes priority. */
export function routinesForDay(
  routines: Routine[],
  programs: Program[],
  day = mondayIndex(),
  now = Date.now(),
): Routine[] {
  const active = programs.find((p) => p.active && !p.deletedAt);
  const byId = new Map(routines.map((r) => [r.id, r]));
  const out: Routine[] = [];
  if (active) {
    const { week, finished } = currentProgramWeek(active, now);
    if (week && !finished) {
      for (const d of week.days)
        if (d.day === day && byId.has(d.routineId)) out.push(byId.get(d.routineId)!);
    }
  }
  for (const r of routines) {
    if (r.programId && active && r.programId === active.id) continue;
    if (r.scheduledDays.includes(day) && !out.includes(r)) out.push(r);
  }
  return out;
}

/** Deload: −1 set (min 1) and −10% target weight. */
export function applyDeload(item: RoutineItem): RoutineItem {
  return {
    ...item,
    sets: Math.max(1, item.sets - 1),
    targetWeightKg: item.targetWeightKg
      ? Math.round((item.targetWeightKg * 0.9) / 1.25) * 1.25
      : undefined,
  };
}

export function isDeloadWeek(
  programs: Program[],
  routine: Routine | undefined,
  now = Date.now(),
): boolean {
  if (!routine?.programId) return false;
  const p = programs.find((x) => x.id === routine.programId && x.active);
  if (!p) return false;
  return currentProgramWeek(p, now).week?.deload ?? false;
}

export async function routineFromExercises(
  name: string,
  exerciseIds: string[],
  colour = "#C6FF3D",
): Promise<Routine> {
  const exercises = await repos.exercises.byIds(exerciseIds);
  const settings = await repos.settings.get();
  const blocks: RoutineBlock[] = exerciseIds
    .map((id) => exercises.find((e) => e.id === id))
    .filter((e): e is NonNullable<typeof e> => !!e)
    .map((e, idx) => ({
      id: uid(),
      type: "single" as const,
      items: [
        {
          id: uid(),
          exerciseId: e.id,
          sets: 3,
          repMin:
            e.trackingType === "weight_reps" || e.trackingType === "reps"
              ? e.mechanic === "compound"
                ? 6
                : 10
              : 0,
          repMax:
            e.trackingType === "weight_reps" || e.trackingType === "reps"
              ? e.mechanic === "compound"
                ? 10
                : 15
              : 0,
          restSec:
            idx === 0 || e.mechanic === "compound"
              ? settings.restCompoundSec
              : settings.restIsolationSec,
          durationSec: e.trackingType === "time" ? 45 : undefined,
          distanceM:
            e.trackingType === "distance_time" || e.trackingType === "distance_weight"
              ? 400
              : undefined,
          perSide: e.perSide,
        },
      ],
    }));
  return repos.routines.create({ name, description: "", colour, scheduledDays: [], blocks });
}

export async function duplicateRoutine(r: Routine): Promise<Routine> {
  return repos.routines.create({
    name: `${r.name} (copy)`,
    description: r.description,
    colour: r.colour,
    scheduledDays: [],
    blocks: r.blocks.map((b) => ({
      ...b,
      id: uid(),
      items: b.items.map((it) => ({ ...it, id: uid() })),
    })),
  });
}
