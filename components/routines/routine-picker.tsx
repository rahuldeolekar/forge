"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { useRoutines, useSettings } from "@/lib/hooks/data";
import { routineFromExercises } from "@/lib/programs";
import type { Exercise } from "@/lib/schemas";
import { Sheet } from "@/components/ui/overlays";
import { EmptyState } from "@/components/ui/misc";

/** Append an exercise to an existing routine, or start a new routine with it. */
export function RoutinePicker({
  exercise,
  open,
  onOpenChange,
}: {
  exercise: Exercise;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const routines = useRoutines();
  const settings = useSettings();
  const router = useRouter();
  const add = async (routineId: string) => {
    const r = await repos.routines.get(routineId);
    if (!r) return;
    const reps = exercise.trackingType === "weight_reps" || exercise.trackingType === "reps";
    const before = r.blocks;
    await repos.routines.update(r.id, {
      blocks: [
        ...r.blocks,
        {
          id: uid(),
          type: "single",
          items: [
            {
              id: uid(),
              exerciseId: exercise.id,
              sets: 3,
              repMin: reps ? 8 : 0,
              repMax: reps ? 12 : 0,
              restSec:
                exercise.mechanic === "compound"
                  ? settings.restCompoundSec
                  : settings.restIsolationSec,
              durationSec: exercise.trackingType === "time" ? 45 : undefined,
              distanceM:
                exercise.trackingType === "distance_time" ||
                exercise.trackingType === "distance_weight"
                  ? 400
                  : undefined,
              perSide: exercise.perSide,
            },
          ],
        },
      ],
    });
    onOpenChange(false);
    toast(`Added to ${r.name}`, {
      action: {
        label: "Undo",
        onClick: () => void repos.routines.update(r.id, { blocks: before }),
      },
    });
  };
  const createNew = async () => {
    const r = await routineFromExercises(`${exercise.name} session`, [exercise.id]);
    onOpenChange(false);
    router.push(`/routine?id=${r.id}`);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add to routine"
      description={exercise.name}
    >
      <button
        type="button"
        onClick={createNew}
        className="border-line-strong text-accent-ink hover:bg-surface-2 mb-2 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-dashed px-3 text-left font-semibold"
      >
        <Plus className="size-5" /> New routine with this exercise
      </button>
      {routines?.length ? (
        <ul className="space-y-1">
          {routines.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => add(r.id)}
                className="hover:bg-surface-2 flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left"
              >
                <span
                  className="size-3 rounded-full"
                  style={{ background: r.colour }}
                  aria-hidden
                />
                <span className="flex-1">
                  <span className="text-fg block font-semibold">{r.name}</span>
                  <span className="text-fg-2 text-sm">
                    {r.blocks.reduce((a, b) => a + b.items.length, 0)} exercises
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="list"
          title="No routines yet"
          body="Start one with this exercise above."
          className="py-4"
        />
      )}
    </Sheet>
  );
}
