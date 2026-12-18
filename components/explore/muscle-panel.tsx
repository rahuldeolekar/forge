"use client";

import * as React from "react";
import { Dumbbell, Flame, Sparkles } from "lucide-react";
import type { MuscleId } from "@/lib/schemas";
import { MUSCLE_BY_ID } from "@/data/muscles";
import { exercisesForMuscle, exercisesHittingAll } from "@/lib/library";
import { loadBand } from "@/lib/calc/recovery";
import { useUI } from "@/lib/stores/ui";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { Sheet } from "@/components/ui/overlays";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { ExerciseRow } from "@/components/exercise/exercise-row";
import { lastTrainedPhrase } from "@/components/body-map/labels";
import type { Exercise } from "@/lib/schemas";

const BAND_LABEL = {
  fresh: "Fresh",
  light: "Lightly worked",
  moderate: "Recovering",
  high: "Heavily worked",
} as const;

export function MusclePanel({
  open,
  onOpenChange,
  muscles,
  exercises,
  load,
  lastTrained,
  neglected,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  muscles: MuscleId[];
  exercises: Exercise[];
  load: Partial<Record<MuscleId, number>>;
  lastTrained: Partial<Record<MuscleId, number>>;
  neglected: MuscleId[];
}) {
  const openCoach = useUI((s) => s.openCoach);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const single = muscles.length === 1 ? muscles[0] : null;
  const names = muscles.map((m) => MUSCLE_BY_ID[m]?.name ?? m);
  const title = single ? MUSCLE_BY_ID[single].name : names.join(" + ");
  const [showAll, setShowAll] = React.useState(false);
  const musclesKey = muscles.join(",");
  const [shownFor, setShownFor] = React.useState(musclesKey);
  if (shownFor !== musclesKey) {
    setShownFor(musclesKey);
    setShowAll(false);
  }

  const singleLists = single ? exercisesForMuscle(exercises, single) : null;
  const combined = !single ? exercisesHittingAll(exercises, muscles) : [];
  const band = single ? loadBand(load[single] ?? 0) : null;
  const isNeglected = single ? neglected.includes(single) : false;

  return (
    <Sheet
      open={open && muscles.length > 0}
      onOpenChange={onOpenChange}
      modal={!desktop}
      title={title || "Muscle"}
      description={
        single
          ? `${MUSCLE_BY_ID[single].group} · ${lastTrainedPhrase(lastTrained[single])}`
          : `Exercises that train all ${muscles.length} together`
      }
    >
      {single && singleLists ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge tone={band === "high" ? "heat" : band === "fresh" ? "accent" : "neutral"}>
              <Flame className="size-3.5" aria-hidden /> {BAND_LABEL[band!]} · {load[single] ?? 0}
              /100
            </Badge>
            <Badge>
              <Dumbbell className="size-3.5" aria-hidden />{" "}
              {singleLists.primary.length + singleLists.secondary.length} exercises
            </Badge>
          </div>
          {isNeglected ? (
            <div className="mb-4 rounded-2xl border border-dashed border-[var(--heat-1)] bg-[color-mix(in_oklab,var(--heat-1),transparent_90%)] p-4">
              <p className="text-fg font-semibold">Train this?</p>
              <p className="text-fg-2 mt-0.5 text-sm">
                Not worked in over a week. A few sets of any movement below keeps things balanced.
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() =>
                  openCoach(
                    `Give me a quick way to fit some ${MUSCLE_BY_ID[single].name.toLowerCase()} work into this week.`,
                  )
                }
              >
                <Sparkles /> Ask coach
              </Button>
            </div>
          ) : null}
          <h3 className="text-fg-2 mb-1 text-[13px] font-semibold tracking-[0.1em] uppercase">
            Primary movers
          </h3>
          <ul className="-mx-2 mb-4">
            {(showAll ? singleLists.primary : singleLists.primary.slice(0, 12)).map((e) => (
              <li key={e.id}>
                <ExerciseRow e={e} />
              </li>
            ))}
          </ul>
          {singleLists.primary.length > 12 && !showAll ? (
            <Button variant="ghost" size="sm" className="mb-4" onClick={() => setShowAll(true)}>
              Show all {singleLists.primary.length}
            </Button>
          ) : null}
          {singleLists.secondary.length ? (
            <>
              <h3 className="text-fg-2 mb-1 text-[13px] font-semibold tracking-[0.1em] uppercase">
                Also works it
              </h3>
              <ul className="-mx-2">
                {(showAll ? singleLists.secondary : singleLists.secondary.slice(0, 8)).map((e) => (
                  <li key={e.id}>
                    <ExerciseRow e={e} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : combined.length ? (
        <ul className="-mx-2">
          {combined.map((e) => (
            <li key={e.id}>
              <ExerciseRow e={e} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="list"
          title="No single exercise hits all of these"
          body="Try removing one muscle, or pair two exercises in a superset."
        />
      )}
    </Sheet>
  );
}
