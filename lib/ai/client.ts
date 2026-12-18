"use client";

import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { coachActionSchema, type CoachAction, type Exercise, type Routine } from "@/lib/schemas";
import { LIST_COLOURS } from "@/components/favourites/favourite-picker";
import type { CoachContext } from "./context";

let availability: Promise<boolean> | null = null;

/** Whether the server has an Anthropic key configured. Cached per page load; false when offline. */
export function aiAvailable(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return Promise.resolve(false);
  availability ??= fetch("/api/coach", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { enabled: false }))
    .then((d: { enabled?: boolean }) => Boolean(d.enabled))
    .catch(() => {
      availability = null;
      return false;
    });
  return availability;
}

export class CoachError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface StreamOptions {
  mode?: "chat" | "note";
  messages: { role: "user" | "assistant"; content: string }[];
  context: CoachContext;
  customExercises: Pick<Exercise, "id" | "name" | "primaryMuscles">[];
  onText?: (delta: string) => void;
  onAction?: (action: CoachAction) => void;
  signal?: AbortSignal;
}

/** POST to /api/coach and parse the NDJSON stream. Throws CoachError on any failure. */
export async function streamCoach(opts: StreamOptions): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: opts.mode ?? "chat",
        messages: opts.messages,
        context: opts.context,
        customExercises: opts.customExercises,
      }),
      signal: opts.signal,
    });
  } catch (e) {
    if (opts.signal?.aborted) throw e;
    throw new CoachError(
      "offline",
      "You're offline, so the AI coach isn't available. The offline coach can still help.",
    );
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
    throw new CoachError(
      body?.code ?? "http_" + res.status,
      body?.message ?? "The coach couldn't answer right now.",
    );
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let ev: { type: string; delta?: string; action?: unknown; code?: string; message?: string };
      try {
        ev = JSON.parse(line);
      } catch {
        continue;
      }
      if (ev.type === "text" && ev.delta) opts.onText?.(ev.delta);
      else if (ev.type === "action") {
        // Validate again on the client: the app only ever acts on well-formed proposals.
        const a = coachActionSchema.safeParse(ev.action);
        if (a.success) opts.onAction?.(a.data);
      } else if (ev.type === "error")
        throw new CoachError(ev.code ?? "error", ev.message ?? "The coach ran into a problem.");
    }
  }
}

/* ---------------- Applying accepted proposals ---------------- */

export interface ApplyResult {
  message: string;
  href?: string;
}

async function knownIds(ids: string[]): Promise<string[]> {
  const found = await repos.exercises.byIds(ids);
  const set = new Set(found.map((e) => e.id));
  return ids.filter((id) => set.has(id));
}

export async function applyCoachAction(action: CoachAction): Promise<ApplyResult> {
  switch (action.type) {
    case "propose_routine": {
      const ids = new Set(await knownIds(action.items.map((i) => i.exerciseId)));
      const items = action.items.filter((i) => ids.has(i.exerciseId));
      if (!items.length) throw new Error("None of those exercises are in your library.");
      const r = await repos.routines.create({
        name: action.name,
        description: action.description ?? "Built with the coach.",
        colour: "#3DE0FF",
        scheduledDays: [],
        blocks: items.map((i) => ({
          id: uid(),
          type: "single" as const,
          items: [
            {
              id: uid(),
              exerciseId: i.exerciseId,
              sets: i.sets,
              repMin: Math.min(i.repMin, i.repMax),
              repMax: Math.max(i.repMin, i.repMax),
              restSec: i.restSec,
              targetRpe: i.targetRpe,
              notes: i.notes,
            },
          ],
        })),
      });
      return { message: `Saved “${r.name}” to your routines`, href: `/routine?id=${r.id}` };
    }
    case "add_to_favourites": {
      const ids = await knownIds(action.exerciseIds);
      const lists = await repos.favouriteLists.all();
      const existing = lists.find((l) => l.name.toLowerCase() === action.listName.toLowerCase());
      if (existing) {
        await repos.favouriteLists.update(existing.id, {
          exerciseIds: [...new Set([...existing.exerciseIds, ...ids])],
        });
      } else {
        await repos.favouriteLists.create({
          name: action.listName,
          emoji: "⭐",
          colour: LIST_COLOURS[lists.length % LIST_COLOURS.length],
          exerciseIds: ids,
        });
      }
      return { message: `Added ${ids.length} to ${action.listName}`, href: "/train#favourites" };
    }
    case "suggest_substitute": {
      const routines = await repos.routines.all();
      let n = 0;
      for (const r of routines) {
        let changed = false;
        const blocks = r.blocks.map((b) => ({
          ...b,
          items: b.items.map((it) => {
            if (it.exerciseId !== action.fromExerciseId) return it;
            changed = true;
            n++;
            return { ...it, exerciseId: action.toExerciseId, targetWeightKg: undefined };
          }),
        }));
        if (changed) await repos.routines.update(r.id, { blocks });
      }
      return {
        message: n
          ? `Swapped in ${n} routine slot${n === 1 ? "" : "s"}`
          : "That exercise isn't in any routine yet",
      };
    }
    case "adjust_weights": {
      const routines = await repos.routines.all();
      const byEx = new Map(action.changes.map((c) => [c.exerciseId, c.newWeightKg]));
      let n = 0;
      for (const r of routines) {
        let changed = false;
        const blocks = r.blocks.map((b) => ({
          ...b,
          items: b.items.map((it) => {
            const w = byEx.get(it.exerciseId);
            if (w === undefined) return it;
            changed = true;
            n++;
            return { ...it, targetWeightKg: w };
          }),
        }));
        if (changed) await repos.routines.update(r.id, { blocks });
      }
      return {
        message: n
          ? `Updated ${n} target weight${n === 1 ? "" : "s"}`
          : "Those exercises aren't in any routine yet",
      };
    }
    case "schedule_routine": {
      const routines = await repos.routines.all();
      const r: Routine | undefined =
        routines.find((x) => x.name.toLowerCase() === action.routineName.toLowerCase()) ??
        routines.find((x) => x.name.toLowerCase().includes(action.routineName.toLowerCase()));
      if (!r) throw new Error(`No routine called “${action.routineName}”.`);
      await repos.routines.update(r.id, { scheduledDays: [...new Set(action.days)].sort() });
      return { message: `Scheduled ${r.name}`, href: "/train" };
    }
  }
}

/** Snapshot an action for "Undo": returns a function that restores what it changed. */
export async function snapshotForUndo(action: CoachAction): Promise<() => Promise<void>> {
  if (action.type === "propose_routine") {
    const before = new Set((await repos.routines.all()).map((r) => r.id));
    return async () => {
      for (const r of await repos.routines.all())
        if (!before.has(r.id)) await repos.routines.remove(r.id);
    };
  }
  if (action.type === "add_to_favourites") {
    const lists = await repos.favouriteLists.all();
    return async () => {
      const now = await repos.favouriteLists.all();
      for (const l of now) {
        const prev = lists.find((x) => x.id === l.id);
        if (!prev) await repos.favouriteLists.remove(l.id);
        else await repos.favouriteLists.update(l.id, { exerciseIds: prev.exerciseIds });
      }
    };
  }
  const routines = await repos.routines.all();
  return async () => {
    for (const r of routines)
      await repos.routines.update(r.id, { blocks: r.blocks, scheduledDays: r.scheduledDays });
  };
}
