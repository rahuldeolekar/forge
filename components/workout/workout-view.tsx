"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ListOrdered,
  Plus,
  Repeat,
  SkipForward,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useWorkout } from "@/lib/stores/workout";
import { useRest } from "@/lib/stores/rest";
import { useExercises, useSettings } from "@/lib/hooks/data";
import {
  exerciseContext,
  finishWorkout,
  discardWorkout,
  startWorkout,
  usesWeight,
  type ExerciseContext,
} from "@/lib/workout/engine";
import { formatDuration, formatDate } from "@/lib/calc/format";
import { formatWeight } from "@/lib/calc/units";
import { haptic, HAPTIC, playSound, primeAudio } from "@/lib/feedback";
import type { LiveExercise, Readiness } from "@/lib/schemas";
import { Button, LinkButton } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/misc";
import { ConfirmDialog, Dialog, Sheet } from "@/components/ui/overlays";
import { Slider, Textarea } from "@/components/ui/inputs";
import { MuscleThumb } from "@/components/body-map/body-map";
import { ExercisePicker } from "@/components/exercise/exercise-picker";
import { formatSet } from "@/components/exercise/exercise-detail";
import { ActiveSet, SetRow } from "./set-editor";
import { PlateCalculator } from "./plate-calculator";
import { RestBar, useNow } from "./rest-timer";
import { cn } from "@/lib/utils";

/** Keep the screen awake during a workout (where supported). */
const blockLetter = (live: LiveExercise[], blockId: string) => {
  const ids = [...new Set(live.filter((l) => l.blockType !== "single").map((l) => l.blockId))];
  return String.fromCharCode(65 + Math.max(0, ids.indexOf(blockId)));
};

function ReadinessCard({ onSave, onSkip }: { onSave: (r: Readiness) => void; onSkip: () => void }) {
  const [r, setR] = React.useState<Readiness>({ sleep: 3, energy: 3, soreness: 2 });
  const rows: { key: keyof Readiness; label: string; low: string; high: string }[] = [
    { key: "sleep", label: "Sleep", low: "Rough", high: "Great" },
    { key: "energy", label: "Energy", low: "Flat", high: "Buzzing" },
    { key: "soreness", label: "Soreness", low: "None", high: "Very" },
  ];
  return (
    <section className="card mb-4 p-4" aria-labelledby="readiness-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="readiness-title" className="text-fg font-semibold">
          Quick check-in
        </h2>
        <Button size="sm" variant="ghost" onClick={onSkip}>
          Skip
        </Button>
      </div>
      {rows.map((row) => (
        <fieldset key={row.key} className="mb-3">
          <legend className="text-fg-2 mb-1 flex w-full justify-between text-sm">
            <span>{row.label}</span>
            <span className="text-fg-3 text-xs">
              {row.low} → {row.high}
            </span>
          </legend>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={r[row.key] === v}
                onClick={() => setR({ ...r, [row.key]: v })}
                className={cn(
                  "tabular h-12 rounded-xl text-base font-semibold",
                  r[row.key] === v ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg-2",
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <Button variant="primary" className="w-full" onClick={() => onSave(r)}>
        Save
      </Button>
    </section>
  );
}

export function WorkoutView() {
  const router = useRouter();
  const w = useWorkout();
  const { session, loaded } = w;
  const { map } = useExercises();
  const settings = useSettings();
  const startRest = useRest((s) => s.start);
  const skipRest = useRest((s) => s.skip);
  const now = useNow(1000, !!session);
  const [activeSet, setActiveSet] = React.useState<Record<string, number>>({});
  const [ctxState, setCtx] = React.useState<{ key: string; value: ExerciseContext } | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState<"add" | "swap" | null>(null);
  const [overviewOpen, setOverviewOpen] = React.useState(false);
  const [finishOpen, setFinishOpen] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [platesOpen, setPlatesOpen] = React.useState(false);
  const [readinessDismissed, setReadinessDismissed] = React.useState(false);
  const [effort, setEffort] = React.useState(7);
  const [notes, setNotes] = React.useState("");
  const [finishing, setFinishing] = React.useState(false);

  React.useEffect(() => {
    void useWorkout.getState().load();
  }, []);
  useWakeLock(!!session);

  const live = session?.live ?? [];
  const ci = Math.min(session?.currentIndex ?? 0, Math.max(0, live.length - 1));
  const cur = live[ci];
  const ex = cur ? map[cur.exerciseId] : undefined;

  const ctxKey = `${session?.id}|${cur?.id}|${cur?.repMin}|${cur?.repMax}`;
  const ctx = ctxState?.key === ctxKey ? ctxState.value : null;
  React.useEffect(() => {
    if (!ex || !cur || !session) return;
    let alive = true;
    void exerciseContext(ex, cur.repMin, cur.repMax, session.id).then(
      (c) => alive && setCtx({ key: ctxKey, value: c }),
    );
    return () => {
      alive = false;
    };
  }, [ctxKey, ex]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!loaded)
    return (
      <div className="p-6">
        <PageSkeleton />
      </div>
    );
  if (!session) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <EmptyState
          icon="bar"
          title="No workout running"
          body="Pick a routine from Train, or start empty and add exercises as you go."
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="primary"
                size="lg"
                onClick={async () => {
                  primeAudio();
                  await startWorkout({ name: "Freestyle workout" });
                  await w.load();
                }}
              >
                Start empty workout
              </Button>
              <LinkButton href="/train" size="lg">
                Choose a routine
              </LinkButton>
            </div>
          }
        />
      </div>
    );
  }

  const elapsed = Math.max(0, (now - session.startedAt) / 1000);
  const doneSets = live.reduce((a, l) => a + l.sets.filter((s) => s.done).length, 0);
  const totalSets = live.reduce((a, l) => a + (l.skipped ? 0 : l.sets.length), 0);
  const idxFor = (le: LiveExercise) => {
    const chosen = activeSet[le.id];
    if (chosen !== undefined && chosen < le.sets.length) return chosen;
    const firstUndone = le.sets.findIndex((s) => !s.done);
    return firstUndone === -1 ? Math.max(0, le.sets.length - 1) : firstUndone;
  };
  const si = cur ? idxFor(cur) : 0;
  const lastSets = ctx?.last?.filter((s) => s.setType !== "warmup") ?? [];
  const lastFor = (i: number) => lastSets[i] ?? lastSets[lastSets.length - 1];
  const sug = ctx?.suggestion;

  const goTo = (i: number) => {
    if (i < 0 || i >= live.length) return;
    w.setCurrent(i);
    haptic(HAPTIC.tap);
  };

  const complete = async (ei: number, setIdx: number) => {
    primeAudio();
    const le = live[ei];
    await w.completeSet(ei, setIdx);
    haptic(HAPTIC.success);
    playSound("set");
    const latest = useWorkout.getState().session?.live ?? [];
    const updated = latest[ei];
    const nextInEx = updated.sets.findIndex((s, i) => i > setIdx && !s.done);
    setActiveSet((a) => ({ ...a, [le.id]: nextInEx === -1 ? setIdx : nextInEx }));

    // Supersets/circuits: move to the next member with this round's set still to do; rest at the end of the round.
    if (le.blockType !== "single") {
      const members = latest
        .map((l, i) => ({ l, i }))
        .filter((x) => x.l.blockId === le.blockId && !x.l.skipped);
      const pos = members.findIndex((m) => m.i === ei);
      const after = members.slice(pos + 1).find((m) => m.l.sets[setIdx] && !m.l.sets[setIdx].done);
      if (after) {
        w.setCurrent(after.i);
        return;
      }
      const first = members.find((m) => m.l.sets.some((s) => !s.done));
      if (first) w.setCurrent(first.i);
      if (settings.autoStartRest)
        startRest(
          le.restSec,
          `Round done · next: ${map[first?.l.exerciseId ?? ""]?.name ?? "finish"}`,
        );
      return;
    }

    const exerciseDone = nextInEx === -1 && updated.sets.every((s) => s.done);
    let nextLabel = map[le.exerciseId]?.name ?? "next set";
    if (exerciseDone) {
      const nextEx = latest.findIndex(
        (l, i) => i > ei && !l.skipped && l.sets.some((s) => !s.done),
      );
      const wrap =
        nextEx === -1 ? latest.findIndex((l) => !l.skipped && l.sets.some((s) => !s.done)) : nextEx;
      if (wrap !== -1) {
        nextLabel = map[latest[wrap].exerciseId]?.name ?? "next";
        setTimeout(() => w.setCurrent(wrap), 450);
      } else {
        nextLabel = "finish up";
        toast("Every set done. Strong work.", {
          action: { label: "Finish", onClick: () => setFinishOpen(true) },
        });
      }
    }
    if (settings.autoStartRest && !(exerciseDone && nextLabel === "finish up"))
      startRest(le.restSec, `Next: ${nextLabel}`);
  };

  const applySuggestion = () => {
    if (!sug || !cur) return;
    cur.sets.forEach((s, i) => {
      if (!s.done && s.setType !== "warmup") w.updateSet(ci, i, { weightKg: sug.weight });
    });
    haptic(HAPTIC.tap);
    toast(`Set to ${formatWeight(sug.weight, settings.units)}`);
  };

  const doFinish = async () => {
    setFinishing(true);
    try {
      const res = await finishWorkout(session.id, {
        perceivedEffort: effort,
        notes: notes || session.notes,
      });
      skipRest();
      w.reset();
      router.replace(
        `/summary?id=${res.session.id}${res.achievements.length ? `&badges=${res.achievements.map((a) => a.key).join(",")}` : ""}`,
      );
    } catch (e) {
      toast.error("Couldn't save the workout", {
        description: e instanceof Error ? e.message : String(e),
      });
      setFinishing(false);
    }
  };

  const showReadiness = !session.readiness && doneSets === 0 && !readinessDismissed;
  const leave = () => (window.history.length > 1 ? router.back() : router.push("/"));

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pt-[max(12px,env(safe-area-inset-top))] pb-44">
      {/* Header */}
      <header className="sticky top-0 z-30 -mx-4 mb-3 flex items-center gap-2 bg-[color-mix(in_oklab,var(--bg),transparent_6%)] px-4 py-2 backdrop-blur-md">
        <Button
          variant="ghost"
          size="icon"
          onClick={leave}
          aria-label="Minimise workout (it keeps running)"
        >
          <ChevronDown />
        </Button>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-fg truncate font-semibold">{session.name}</p>
          <p
            className="tabular text-fg-2 text-sm"
            aria-label={`Elapsed ${formatDuration(elapsed)}, ${doneSets} of ${totalSets} sets done`}
          >
            {formatDuration(elapsed, { forceHours: elapsed >= 3600 })} · {doneSets}/{totalSets} sets
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => setFinishOpen(true)}
          data-testid="finish-workout"
        >
          Finish
        </Button>
      </header>
      <div className="bg-surface-2 mb-4 h-1.5 overflow-hidden rounded-full" aria-hidden>
        <motion.div
          className="bg-accent h-full rounded-full"
          animate={{ width: `${totalSets ? (doneSets / totalSets) * 100 : 0}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>

      {showReadiness ? (
        <ReadinessCard
          onSkip={() => setReadinessDismissed(true)}
          onSave={(r) => {
            w.patchSession({ readiness: r });
            const avg = (r.sleep + r.energy + (6 - r.soreness)) / 3;
            if (avg <= 2.3)
              toast("Low readiness today", {
                description:
                  "Consider trimming load ~10% or a set per exercise. Showing up still counts.",
              });
          }}
        />
      ) : null}

      {/* Exercise strip */}
      {live.length ? (
        <nav
          aria-label="Exercises in this workout"
          className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4"
        >
          {live.map((l, i) => {
            const e = map[l.exerciseId];
            const d = l.sets.filter((s) => s.done).length;
            const complete = d === l.sets.length && d > 0;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === ci ? "step" : undefined}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium",
                  i === ci
                    ? "bg-fg text-bg border-transparent"
                    : "border-line-strong bg-surface-1 text-fg-2",
                  l.skipped && "line-through opacity-60",
                )}
              >
                {complete ? (
                  <Check className="text-accent-ink size-4" aria-hidden />
                ) : (
                  <span className="tabular text-xs">{i + 1}</span>
                )}
                <span className="max-w-[140px] truncate">{e?.name ?? "…"}</span>
                {l.blockType !== "single" ? (
                  <span className="bg-cyan-soft text-cyan-ink rounded-md px-1.5 text-[11px] font-bold">
                    {blockLetter(live, l.blockId)}
                  </span>
                ) : null}
                <span className="sr-only">
                  {d} of {l.sets.length} sets done{complete ? ", complete" : ""}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPickerOpen("add")}
            className="border-line-strong text-accent-ink flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-dashed px-3.5 text-sm font-medium"
          >
            <Plus className="size-4" /> Add
          </button>
        </nav>
      ) : null}

      {!cur || !ex ? (
        <EmptyState
          icon="bar"
          title="Add your first exercise"
          body="Search the library or pick from a favourites list."
          action={
            <Button variant="primary" size="lg" onClick={() => setPickerOpen("add")}>
              <Plus /> Add exercise
            </Button>
          }
        />
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={cur.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            aria-labelledby="current-exercise"
          >
            <div className="mb-4 flex items-start gap-3">
              <div className="bg-surface-2 size-16 shrink-0 overflow-hidden rounded-2xl">
                <MuscleThumb
                  primary={ex.primaryMuscles}
                  secondary={ex.secondaryMuscles}
                  className="size-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                {cur.blockType !== "single" ? (
                  <p className="text-cyan-ink text-xs font-bold tracking-wider uppercase">
                    {cur.blockType === "superset" ? "Superset" : "Circuit"}{" "}
                    {blockLetter(live, cur.blockId)}
                  </p>
                ) : null}
                <h1
                  id="current-exercise"
                  className="font-display text-fg text-3xl leading-none font-bold uppercase"
                >
                  {ex.name}
                </h1>
                <p className="text-fg-2 mt-1 text-sm">
                  {cur.repMax
                    ? `${cur.sets.length} × ${cur.repMin === cur.repMax ? cur.repMax : `${cur.repMin}–${cur.repMax}`}`
                    : `${cur.sets.length} sets`}
                  {cur.targetRpe ? ` · RPE ${cur.targetRpe}` : ""} · rest{" "}
                  {formatDuration(cur.restSec)}
                </p>
              </div>
              <Link
                href={`/exercise?id=${ex.id}`}
                className="text-fg-2 hover:bg-surface-2 grid size-12 shrink-0 place-items-center rounded-2xl"
                aria-label={`How to do ${ex.name}`}
              >
                <Info className="size-5" />
              </Link>
            </div>
            {cur.notes ? (
              <p className="bg-surface-1 text-fg-2 mb-3 rounded-2xl p-3 text-sm">{cur.notes}</p>
            ) : null}

            {sug && usesWeight(ex) && sug.kind !== "repeat" ? (
              <button
                type="button"
                onClick={applySuggestion}
                className={cn(
                  "mb-3 flex min-h-12 w-full items-center gap-2 rounded-2xl px-4 text-left text-sm font-semibold",
                  sug.kind === "increase"
                    ? "bg-accent-soft text-accent-ink"
                    : "text-warning bg-[color-mix(in_oklab,var(--heat-1),transparent_86%)]",
                )}
              >
                <TrendingUp className="size-4 shrink-0" aria-hidden />
                <span className="flex-1">
                  {sug.kind === "increase"
                    ? `Try ${formatWeight(sug.weight, settings.units)}`
                    : sug.kind === "deload"
                      ? `Deload to ${formatWeight(sug.weight, settings.units)}`
                      : `Hold ${formatWeight(sug.weight, settings.units)}`}
                </span>
                <span className="text-xs font-medium opacity-80">
                  {sug.message.split("—")[0].trim()} · tap to apply
                </span>
              </button>
            ) : null}

            <ol className="space-y-2" aria-label="Sets">
              {cur.sets.map((s, i) =>
                i === si ? (
                  <li key={s.id}>
                    <ActiveSet
                      n={i + 1}
                      total={cur.sets.length}
                      s={s}
                      e={ex}
                      units={settings.units}
                      lastText={lastFor(i) ? formatSet(lastFor(i)!, settings.units) : undefined}
                      onChange={(patch) => w.updateSet(ci, i, patch)}
                      onComplete={() => void complete(ci, i)}
                      onUndo={() => w.uncompleteSet(ci, i)}
                      onRemove={() => {
                        const removed = s;
                        w.removeSet(ci, i);
                        toast("Set deleted", {
                          action: {
                            label: "Undo",
                            onClick: () =>
                              w.patchSession({
                                live: live.map((l, k) =>
                                  k === ci
                                    ? {
                                        ...l,
                                        sets: [...l.sets.slice(0, i), removed, ...l.sets.slice(i)],
                                      }
                                    : l,
                                ),
                              }),
                          },
                        });
                      }}
                      onPlates={() => setPlatesOpen(true)}
                    />
                  </li>
                ) : (
                  <li key={s.id}>
                    <SetRow
                      n={i + 1}
                      s={s}
                      e={ex}
                      units={settings.units}
                      active={false}
                      onSelect={() => setActiveSet((a) => ({ ...a, [cur.id]: i }))}
                    />
                  </li>
                ),
              )}
            </ol>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Button
                onClick={() => {
                  w.addSet(ci);
                  setActiveSet((a) => ({ ...a, [cur.id]: cur.sets.length }));
                }}
              >
                <Plus /> Set
              </Button>
              <Button onClick={() => setPickerOpen("swap")}>
                <Repeat /> Swap
              </Button>
              <Button
                onClick={() => {
                  w.toggleSkip(ci);
                  if (!cur.skipped) goTo(Math.min(ci + 1, live.length - 1));
                }}
              >
                <SkipForward /> {cur.skipped ? "Unskip" : "Skip"}
              </Button>
            </div>
            {ctx?.last ? (
              <p className="text-fg-3 mt-4 text-center text-xs">
                Last time ({formatDate(ctx.last[0].completedAt, { day: "numeric", month: "short" })}
                ): {ctx.last.map((l) => formatSet(l, settings.units)).join(", ")}
              </p>
            ) : null}
          </motion.section>
        </AnimatePresence>
      )}

      {/* Bottom dock: rest timer + navigation */}
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-2xl px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="mb-2">
          <RestBar />
        </div>
        <div className="glass border-line-strong flex items-center gap-2 rounded-[24px] border p-2 shadow-2xl">
          <Button
            variant="secondary"
            size="icon"
            className="size-14"
            onClick={() => goTo(ci - 1)}
            disabled={ci === 0}
            aria-label="Previous exercise"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="flex-1"
            onClick={() => setOverviewOpen(true)}
          >
            <ListOrdered /> {live.length ? `${ci + 1} of ${live.length}` : "Overview"}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="size-14"
            onClick={() => goTo(ci + 1)}
            disabled={ci >= live.length - 1}
            aria-label="Next exercise"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {/* Overview: reorder, skip, remove, discard */}
      <Sheet
        open={overviewOpen}
        onOpenChange={setOverviewOpen}
        title="Workout overview"
        description={`${doneSets} of ${totalSets} sets done`}
      >
        <ol className="space-y-1">
          {live.map((l, i) => {
            const e = map[l.exerciseId];
            return (
              <li
                key={l.id}
                className={cn(
                  "flex items-center gap-2 rounded-2xl p-2",
                  i === ci && "bg-surface-2",
                )}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    goTo(i);
                    setOverviewOpen(false);
                  }}
                >
                  <span
                    className={cn(
                      "text-fg block truncate font-semibold",
                      l.skipped && "line-through opacity-60",
                    )}
                  >
                    {i + 1}. {e?.name}
                  </span>
                  <span className="text-fg-2 text-sm">
                    {l.sets.filter((s) => s.done).length}/{l.sets.length} sets
                    {l.blockType !== "single"
                      ? ` · ${l.blockType} ${blockLetter(live, l.blockId)}`
                      : ""}
                  </span>
                </button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Move ${e?.name} up`}
                  disabled={i === 0}
                  onClick={() => w.move(i, i - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Move ${e?.name} down`}
                  disabled={i === live.length - 1}
                  onClick={() => w.move(i, i + 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove ${e?.name}`}
                  onClick={() => {
                    const removed = w.removeExercise(i);
                    if (removed)
                      toast(`${e?.name} removed`, {
                        action: { label: "Undo", onClick: () => w.restoreExercise(i, removed) },
                      });
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 grid gap-2">
          <Button
            onClick={() => {
              setOverviewOpen(false);
              setPickerOpen("add");
            }}
          >
            <Plus /> Add exercise
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setOverviewOpen(false);
              setDiscardOpen(true);
            }}
          >
            <Trash2 /> Discard workout
          </Button>
        </div>
      </Sheet>

      <ExercisePicker
        open={pickerOpen !== null}
        onOpenChange={(o) => !o && setPickerOpen(null)}
        title={pickerOpen === "swap" ? "Swap exercise" : "Add exercise"}
        swapFor={pickerOpen === "swap" ? ex : undefined}
        exclude={pickerOpen === "swap" && ex ? [ex.id] : []}
        multi={pickerOpen === "add"}
        onPick={async (ids) => {
          if (pickerOpen === "swap") {
            await w.swapExercise(ci, ids[0]);
            toast(`Swapped to ${map[ids[0]]?.name}`);
          } else {
            for (const id of ids) await w.addExercise(id);
          }
        }}
      />

      <Dialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        title="Finish workout?"
        description={
          totalSets - doneSets > 0
            ? `${totalSets - doneSets} set${totalSets - doneSets === 1 ? "" : "s"} not done — they won't be saved.`
            : "Nice. Everything's done."
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setFinishOpen(false)}>
              Keep going
            </Button>
            <Button
              variant="primary"
              onClick={doFinish}
              disabled={finishing || doneSets === 0}
              data-testid="confirm-finish"
            >
              {finishing ? "Saving…" : "Finish"}
            </Button>
          </>
        }
      >
        {doneSets === 0 ? (
          <p className="text-warning mb-3 text-sm">
            Complete at least one set first, or discard the workout from the overview.
          </p>
        ) : null}
        <div className="mb-4">
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-fg-2 font-medium">How hard was it?</span>
            <span className="tabular text-fg font-semibold">{effort}/10</span>
          </div>
          <Slider
            aria-label="Session effort"
            min={1}
            max={10}
            step={1}
            value={[effort]}
            onValueChange={([v]) => setEffort(v)}
          />
        </div>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          aria-label="Workout notes"
          maxLength={2000}
        />
      </Dialog>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this workout?"
        description="Nothing from it will be saved. This can't be undone."
        confirmLabel="Discard"
        danger
        onConfirm={async () => {
          await discardWorkout(session.id);
          skipRest();
          w.reset();
          router.replace("/train");
        }}
      />

      {cur && ex ? (
        <PlateCalculator
          open={platesOpen}
          onOpenChange={setPlatesOpen}
          weightKg={cur.sets[si]?.weightKg ?? 0}
          barKg={settings.barWeightKg}
          platesKg={settings.platesKg}
          units={settings.units}
        />
      ) : null}
    </div>
  );
}
