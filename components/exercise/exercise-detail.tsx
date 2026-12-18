"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Tabs } from "radix-ui";
import {
  ArrowLeft,
  CalendarPlus,
  ExternalLink,
  Heart,
  Pencil,
  Play,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { useExercises, useFavouriteLists, useSettings } from "@/lib/hooks/data";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { useUI } from "@/lib/stores/ui";
import { MUSCLE_BY_ID } from "@/data/muscles";
import { EQUIPMENT_LABELS } from "@/data/equipment";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, PATTERN_LABELS, rankSubstitutes } from "@/lib/library";
import { PR_LABELS } from "@/lib/calc/prs";
import { formatWeight } from "@/lib/calc/units";
import { formatDuration, relativeDays, formatDate } from "@/lib/calc/format";
import { formatPace } from "@/lib/calc/cardio";
import type { PersonalRecord, SetLog, Exercise } from "@/lib/schemas";
import { MuscleMini } from "@/components/body-map/body-map";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageSkeleton } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlays";
import { SwitchRow } from "@/components/ui/inputs";
import { FavouritePicker } from "@/components/favourites/favourite-picker";
import { RoutinePicker } from "@/components/routines/routine-picker";
import { ExerciseChart } from "@/components/charts/exercise-chart";
import { ExerciseRow } from "./exercise-row";
import { cn } from "@/lib/utils";

export function formatSet(
  s: Pick<SetLog, "weight" | "reps" | "durationSec" | "distanceM">,
  units: "kg" | "lb",
): string {
  const parts: string[] = [];
  if (s.weight > 0) parts.push(formatWeight(s.weight, units));
  if (s.reps > 0) parts.push(s.weight > 0 ? `× ${s.reps}` : `${s.reps} reps`);
  if (s.distanceM)
    parts.push(s.distanceM >= 1000 ? `${(s.distanceM / 1000).toFixed(2)} km` : `${s.distanceM} m`);
  if (s.durationSec) parts.push(formatDuration(s.durationSec));
  return parts.join(" ") || "—";
}

function recordText(r: PersonalRecord, units: "kg" | "lb") {
  if (r.type === "fastest") return `${formatPace(r.value * 1000)} pace`;
  if (r.type === "volume") return `${formatWeight(r.value, units)} in a session`;
  if (r.type === "reps")
    return `${r.value} reps${r.weightKg ? ` at ${formatWeight(r.weightKg, units)}` : ""}`;
  if (r.type === "e1rm") return formatWeight(r.value, units);
  return `${formatWeight(r.value, units)}${r.reps ? ` × ${r.reps}` : ""}`;
}

const TAB_CLS =
  "relative h-10 shrink-0 rounded-xl px-3.5 text-sm font-medium text-fg-2 transition-colors data-[state=active]:bg-surface-3 data-[state=active]:text-fg";

export function ExerciseDetail() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const router = useRouter();
  const { list, map, loading } = useExercises();
  const settings = useSettings();
  const lists = useFavouriteLists();
  const start = useStartWorkout();
  const openCoach = useUI((s) => s.openCoach);
  const e: Exercise | undefined = map[id];
  const logs = useLiveQuery(() => (id ? repos.setLogs.forExercise(id) : Promise.resolve([])), [id]);
  const records = useLiveQuery(
    () => (id ? repos.personalRecords.forExercise(id) : Promise.resolve([])),
    [id],
  );
  const [favOpen, setFavOpen] = React.useState(false);
  const [routineOpen, setRoutineOpen] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [onlyMine, setOnlyMine] = React.useState(true);

  if (loading) return <PageSkeleton />;
  if (!e) {
    return (
      <EmptyState
        icon="list"
        title="Exercise not found"
        body="It may have been deleted."
        action={<Button onClick={() => router.push("/explore")}>Back to Explore</Button>}
      />
    );
  }

  const favourited = (lists ?? []).some((l) => l.exerciseIds.includes(e.id));
  const subs = rankSubstitutes(e, list, onlyMine ? settings.equipment : undefined);
  const sessions = new Map<string, SetLog[]>();
  for (const l of [...(logs ?? [])].sort((a, b) => b.completedAt - a.completedAt))
    sessions.set(l.sessionId, [...(sessions.get(l.sessionId) ?? []), l]);
  const back = () => (window.history.length > 1 ? router.back() : router.push("/explore"));

  return (
    <article>
      <div className="mb-4 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={back} className="-ml-2">
          <ArrowLeft /> Back
        </Button>
        {e.isCustom ? (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push(`/exercise/new?edit=${e.id}`)}
            >
              <Pencil /> Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete exercise"
            >
              <Trash2 />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,380px)_1fr]">
        <div className="lg:sticky lg:top-8 lg:self-start">
          <Card className="hero-glow overflow-hidden p-6">
            <MuscleMini
              primary={e.primaryMuscles}
              secondary={e.secondaryMuscles}
              className="mx-auto h-64"
            />
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {e.primaryMuscles.map((m) => (
                <Link
                  key={m}
                  href={`/explore?muscle=${m}`}
                  className="bg-accent text-accent-fg rounded-full px-3 py-1 text-xs font-semibold"
                >
                  {MUSCLE_BY_ID[m].name}
                </Link>
              ))}
              {e.secondaryMuscles.map((m) => (
                <Link
                  key={m}
                  href={`/explore?muscle=${m}`}
                  className="bg-accent-soft text-accent-ink rounded-full px-3 py-1 text-xs font-semibold"
                >
                  {MUSCLE_BY_ID[m].name}
                </Link>
              ))}
            </div>
            <p className="text-fg-3 mt-2 text-center text-xs">Solid: primary · Faded: secondary</p>
          </Card>
        </div>

        <div className="min-w-0">
          <p className="text-accent-ink text-sm font-medium">
            {CATEGORY_LABELS[e.category]}
            {e.isCustom ? " · Custom" : ""}
          </p>
          <h1 className="font-display text-fg text-4xl leading-none font-bold tracking-tight uppercase md:text-5xl">
            {e.name}
          </h1>
          {e.aliases.length ? (
            <p className="text-fg-2 mt-2 text-sm">Also called {e.aliases.join(", ")}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge>{DIFFICULTY_LABELS[e.difficulty]}</Badge>
            <Badge>{e.mechanic === "compound" ? "Compound" : "Isolation"}</Badge>
            <Badge>{PATTERN_LABELS[e.movementPattern]}</Badge>
            {e.equipment.map((q) => (
              <Badge key={q} tone="cyan">
                {EQUIPMENT_LABELS[q]}
              </Badge>
            ))}
            {e.perSide ? <Badge>Per side</Badge> : null}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button
              variant="primary"
              size="lg"
              className="col-span-2 sm:col-span-1"
              onClick={() => start({ exerciseIds: [e.id], name: e.name })}
            >
              <Play /> Start now
            </Button>
            <Button size="lg" onClick={() => setFavOpen(true)} aria-pressed={favourited}>
              <Heart className={cn(favourited && "text-accent-ink fill-[var(--accent-ink)]")} />{" "}
              {favourited ? "Saved" : "Favourite"}
            </Button>
            <Button size="lg" onClick={() => setRoutineOpen(true)}>
              <CalendarPlus /> Add to routine
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="col-span-2 sm:col-span-1"
              onClick={() =>
                openCoach(
                  `Tell me how to get the most out of ${e.name}, and how it should fit into my week.`,
                )
              }
            >
              <Sparkles /> Ask coach
            </Button>
          </div>
          {e.mediaUrl ? (
            <a
              href={e.mediaUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="text-accent-ink mt-3 inline-flex items-center gap-1.5 text-sm font-medium"
            >
              Watch a demo <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}

          <Tabs.Root
            key={id}
            defaultValue={
              ["how", "cues", "mistakes", "history", "subs"].includes(params.get("tab") ?? "")
                ? params.get("tab")!
                : "how"
            }
            className="mt-7"
          >
            <Tabs.List
              aria-label="Exercise details"
              className="no-scrollbar bg-surface-1 -mx-1 flex gap-1 overflow-x-auto rounded-2xl p-1"
            >
              <Tabs.Trigger value="how" className={TAB_CLS}>
                How to
              </Tabs.Trigger>
              <Tabs.Trigger value="cues" className={TAB_CLS}>
                Form cues
              </Tabs.Trigger>
              <Tabs.Trigger value="mistakes" className={TAB_CLS}>
                Mistakes
              </Tabs.Trigger>
              <Tabs.Trigger value="history" className={TAB_CLS}>
                History
              </Tabs.Trigger>
              <Tabs.Trigger value="subs" className={TAB_CLS}>
                Substitutes
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="how" className="mt-5 space-y-4">
              {[
                ["Setup", e.setup],
                ["Breathing", e.breathing],
                ["Safety", e.safetyNotes],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <section key={k} className="card-2 p-4">
                    <h2 className="text-fg-2 mb-1 text-[13px] font-semibold tracking-[0.1em] uppercase">
                      {k}
                    </h2>
                    <p className="text-fg leading-relaxed">{v}</p>
                  </section>
                ))}
              {!e.setup && !e.breathing && !e.safetyNotes ? (
                <p className="text-fg-2">No notes yet. Edit this exercise to add your own.</p>
              ) : null}
            </Tabs.Content>

            <Tabs.Content value="cues" className="mt-5">
              <ol className="space-y-2">
                {e.formCues.map((c, i) => (
                  <li key={i} className="card-2 flex gap-3 p-4">
                    <span className="font-display text-accent-ink tabular text-2xl leading-none font-bold">
                      {i + 1}
                    </span>
                    <span className="text-fg leading-relaxed">{c}</span>
                  </li>
                ))}
              </ol>
              {!e.formCues.length ? <p className="text-fg-2">No cues yet.</p> : null}
            </Tabs.Content>

            <Tabs.Content value="mistakes" className="mt-5">
              <ul className="space-y-2">
                {e.commonMistakes.map((c, i) => (
                  <li key={i} className="card-2 flex gap-3 p-4">
                    <span
                      aria-hidden
                      className="mt-1 size-2 shrink-0 rounded-full bg-[var(--heat-2)]"
                    />
                    <span className="text-fg leading-relaxed">{c}</span>
                  </li>
                ))}
              </ul>
              {!e.commonMistakes.length ? <p className="text-fg-2">Nothing listed.</p> : null}
            </Tabs.Content>

            <Tabs.Content value="history" className="mt-5 space-y-5">
              {records?.length ? (
                <div className="grid grid-cols-2 gap-2">
                  {records.map((r) => (
                    <div key={r.id} className="card-2 p-3">
                      <p className="text-fg-2 flex items-center gap-1.5 text-xs font-medium">
                        <Trophy className="text-accent-ink size-3.5" aria-hidden />{" "}
                        {PR_LABELS[r.type]}
                      </p>
                      <p className="tabular text-fg mt-0.5 font-semibold">
                        {recordText(r, settings.units)}
                      </p>
                      <p className="text-fg-3 text-xs">{relativeDays(r.date)}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <Card>
                <ExerciseChart
                  exercise={e}
                  logs={logs ?? []}
                  units={settings.units}
                  distanceUnit={settings.distanceUnit}
                />
              </Card>
              {sessions.size ? (
                <section>
                  <h2 className="text-fg-2 mb-2 text-[13px] font-semibold tracking-[0.1em] uppercase">
                    Recent sessions
                  </h2>
                  <ul className="space-y-2">
                    {[...sessions.entries()].slice(0, 8).map(([sid, sets]) => (
                      <li key={sid}>
                        <Link
                          href={`/session?id=${sid}`}
                          className="card-2 hover:bg-surface-3 block p-4"
                        >
                          <p className="text-fg text-sm font-semibold">
                            {formatDate(sets[0].completedAt, {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            })}
                          </p>
                          <p className="tabular text-fg-2 mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                            {sets
                              .sort((a, b) => a.setIndex - b.setIndex)
                              .map((s) => (
                                <span
                                  key={s.id}
                                  className={cn(s.prs.length && "text-accent-ink font-semibold")}
                                >
                                  {formatSet(s, settings.units)}
                                  {s.prs.length ? " ★" : ""}
                                </span>
                              ))}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </Tabs.Content>

            <Tabs.Content value="subs" className="mt-5">
              <SwitchRow
                id="subs-mine"
                label="Only kit I have"
                checked={onlyMine}
                onCheckedChange={setOnlyMine}
              />
              {subs.length ? (
                <ul className="-mx-2 mt-2">
                  {subs.map((s) => (
                    <li key={s.id}>
                      <ExerciseRow e={s} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="list"
                  title="No close matches with your kit"
                  body="Turn off the filter to see options that need other equipment."
                  className="py-6"
                />
              )}
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </div>

      <FavouritePicker
        exerciseId={e.id}
        exerciseName={e.name}
        open={favOpen}
        onOpenChange={setFavOpen}
      />
      <RoutinePicker exercise={e} open={routineOpen} onOpenChange={setRoutineOpen} />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${e.name}?`}
        description="Your logged history stays, but the exercise disappears from the library."
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          await repos.exercises.remove(e.id);
          router.push("/explore?tab=library");
          toast(`${e.name} deleted`, {
            action: { label: "Undo", onClick: () => void repos.exercises.restore(e.id) },
          });
        }}
      />
    </article>
  );
}
