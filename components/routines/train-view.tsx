"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Flame, Pencil, Play, Plus, Sparkles, Timer, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { usePlan } from "@/lib/hooks/plan";
import { useExercises, useFavouriteLists } from "@/lib/hooks/data";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { applyProgramTemplate, currentProgramWeek, routineFromExercises } from "@/lib/programs";
import { PROGRAM_TEMPLATES, type ProgramTemplate } from "@/data/templates";
import { DAY_NAMES, DAY_SHORT, mondayIndex } from "@/lib/calc/format";
import type { FavouriteList } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Sheet } from "@/components/ui/overlays";
import { Input } from "@/components/ui/inputs";
import { ExerciseRow } from "@/components/exercise/exercise-row";
import { NewListForm } from "@/components/favourites/favourite-picker";
import { RoutineCard } from "./routine-card";
import { TodayCard } from "./today-card";
import { cn } from "@/lib/utils";

function WeekPlanner() {
  const plan = usePlan();
  const [day, setDay] = React.useState<number | null>(null);
  const programRoutineIds = new Set(
    plan.active
      ? plan.routines.filter((r) => r.programId === plan.active!.id).map((r) => r.id)
      : [],
  );
  const toggle = async (routineId: string, d: number) => {
    const r = plan.routines.find((x) => x.id === routineId);
    if (!r) return;
    const on = r.scheduledDays.includes(d);
    await repos.routines.update(r.id, {
      scheduledDays: on ? r.scheduledDays.filter((x) => x !== d) : [...r.scheduledDays, d].sort(),
    });
    // Program weeks follow the routine's own schedule when the user edits it.
    if (plan.active && programRoutineIds.has(r.id)) {
      const weeks = plan.active.weeks.map((w) => ({
        ...w,
        days: on
          ? w.days.filter((x) => !(x.day === d && x.routineId === r.id))
          : [...w.days, { day: d, routineId: r.id }],
      }));
      await repos.programs.update(plan.active.id, { weeks });
    }
  };
  return (
    <section aria-labelledby="planner-title">
      <SectionTitle id="planner-title">This week</SectionTitle>
      <div className="grid grid-cols-7 gap-1.5">
        {DAY_SHORT.map((d, i) => {
          const rs = plan.byDay[i] ?? [];
          const today = i === mondayIndex();
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDay(i)}
              className={cn(
                "hover:bg-surface-2 flex min-h-[92px] flex-col items-center gap-1.5 rounded-2xl border p-1.5 pt-2 text-center transition-colors",
                today ? "bg-accent-soft border-[var(--accent-ink)]" : "border-line bg-surface-1",
              )}
            >
              <span className="sr-only">{`${DAY_NAMES[i]}: ${rs.length ? rs.map((r) => r.name).join(", ") : "rest"}. Edit`}</span>
              <span
                aria-hidden
                className={cn("text-xs font-semibold", today ? "text-accent-ink" : "text-fg-2")}
              >
                {d}
              </span>
              {rs.length ? (
                rs.slice(0, 2).map((r) => (
                  <span
                    key={r.id}
                    aria-hidden
                    className="text-fg line-clamp-2 w-full rounded-lg px-0.5 py-1 text-[11px] leading-tight font-semibold [overflow-wrap:anywhere]"
                    style={{ background: `color-mix(in oklab, ${r.colour} 22%, transparent)` }}
                  >
                    {r.name
                      .replace(/^(Starter|PPL|Hyrox) ?[-:·]? ?/i, "")
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </span>
                ))
              ) : (
                <span aria-hidden className="text-fg-3 mt-2 text-[11px]">
                  Rest
                </span>
              )}
            </button>
          );
        })}
      </div>
      <Sheet
        open={day !== null}
        onOpenChange={(o) => !o && setDay(null)}
        title={day !== null ? DAY_NAMES[day] : ""}
        description="Tap a routine to schedule it on this day"
      >
        {plan.routines.length ? (
          <ul className="space-y-1">
            {plan.routines.map((r) => {
              const on = day !== null && (plan.byDay[day] ?? []).some((x) => x.id === r.id);
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => day !== null && void toggle(r.id, day)}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left",
                      on ? "bg-accent-soft" : "hover:bg-surface-2",
                    )}
                  >
                    <span
                      className="size-3 rounded-full"
                      style={{ background: r.colour }}
                      aria-hidden
                    />
                    <span className="text-fg flex-1 font-semibold">{r.name}</span>
                    <span
                      className={cn("text-sm font-semibold", on ? "text-accent-ink" : "text-fg-3")}
                    >
                      {on ? "Scheduled" : "Add"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon="list"
            title="No routines yet"
            body="Create one first, or pick a program."
          />
        )}
      </Sheet>
    </section>
  );
}

function ProgramSection() {
  const plan = usePlan();
  const [browse, setBrowse] = React.useState(false);
  const [confirm, setConfirm] = React.useState<ProgramTemplate | null>(null);
  const [endOpen, setEndOpen] = React.useState(false);
  const active = plan.active;
  const wk = active ? currentProgramWeek(active) : null;
  return (
    <section id="programs" aria-labelledby="program-title" className="scroll-mt-6">
      <SectionTitle
        id="program-title"
        action={
          <Button size="sm" variant="ghost" onClick={() => setBrowse(true)}>
            Browse programs
          </Button>
        }
      >
        Program
      </SectionTitle>
      {active && wk ? (
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-fg text-[17px] font-semibold">{active.name}</h3>
              <p className="text-fg-2 text-sm">
                {wk.finished
                  ? "Complete — nice work. Pick your next block."
                  : `Week ${wk.index + 1} of ${active.weeks.length}`}
                {wk.week?.focus ? ` · ${wk.week.focus}` : ""}
              </p>
            </div>
            {wk.week?.deload && !wk.finished ? <Badge tone="cyan">Deload week</Badge> : null}
          </div>
          <div
            className="mt-4 flex gap-1"
            aria-label={`Program progress: week ${wk.index + 1} of ${active.weeks.length}`}
            role="img"
          >
            {active.weeks.map((w, i) => (
              <span
                key={i}
                className={cn(
                  "h-2 flex-1 rounded-full",
                  i < wk.index || wk.finished
                    ? "bg-accent"
                    : i === wk.index
                      ? "bg-accent opacity-60"
                      : w.deload
                        ? "bg-cyan-soft"
                        : "bg-surface-3",
                )}
              />
            ))}
          </div>
          <p className="text-fg-3 mt-2 text-xs">
            Light blue weeks are deloads: −10% weight and one set fewer, applied automatically.
          </p>
          <Button size="sm" variant="ghost" className="mt-3 -ml-2" onClick={() => setEndOpen(true)}>
            End program
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setBrowse(true)}
          className="card hover:bg-surface-2 flex w-full items-center gap-4 p-5 text-left"
        >
          <span className="bg-accent-soft text-accent-ink grid size-12 place-items-center rounded-2xl">
            <Zap className="size-6" />
          </span>
          <span className="flex-1">
            <span className="text-fg block font-semibold">Follow a program</span>
            <span className="text-fg-2 text-sm">
              Push/Pull/Legs, Upper/Lower, Hyrox 12-week and more — scheduled for you with auto
              deloads.
            </span>
          </span>
        </button>
      )}
      <Sheet
        open={browse}
        onOpenChange={setBrowse}
        title="Programs"
        description="Each creates its routines and schedules them"
      >
        <ul className="space-y-3">
          {PROGRAM_TEMPLATES.map((t) => (
            <li key={t.key} className="card-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-fg font-semibold">{t.name}</h3>
                <Badge tone={t.tag === "Recommended" ? "accent" : "neutral"}>{t.tag}</Badge>
              </div>
              <p className="text-fg-2 mt-1 text-sm">{t.description}</p>
              <p className="text-fg-3 mt-2 text-xs">
                {t.weeks} weeks · {Object.keys(t.schedule).length} days a week ·{" "}
                {Object.entries(t.schedule)
                  .map(([d]) => DAY_SHORT[Number(d)])
                  .join(", ")}
              </p>
              <Button size="sm" variant="primary" className="mt-3" onClick={() => setConfirm(t)}>
                Use this program
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Start ${confirm?.name}?`}
        description={
          active
            ? "Your current program ends; its routines stay in your library. Week 1 starts this Monday."
            : "Its routines are added to your library and scheduled from this Monday."
        }
        confirmLabel="Start program"
        onConfirm={async () => {
          if (!confirm) return;
          await applyProgramTemplate(confirm.key);
          setBrowse(false);
          toast(`${confirm.name} scheduled`, {
            description: "Check Today on Home for your first session.",
          });
        }}
      />
      <ConfirmDialog
        open={endOpen}
        onOpenChange={setEndOpen}
        title="End this program?"
        description="Its routines stay in your library and keep their scheduled days."
        confirmLabel="End program"
        onConfirm={async () => {
          if (active) await repos.programs.update(active.id, { active: false });
        }}
      />
    </section>
  );
}

function FavouriteListCard({ l }: { l: FavouriteList }) {
  const { map } = useExercises();
  const router = useRouter();
  const start = useStartWorkout();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState(l.name);
  const [confirm, setConfirm] = React.useState(false);
  const exs = l.exerciseIds.map((id) => map[id]).filter(Boolean);
  return (
    <>
      <div className="card-2 flex items-center gap-3 p-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span
            className="grid size-11 shrink-0 place-items-center rounded-xl text-xl"
            style={{ background: `color-mix(in oklab, ${l.colour} 18%, transparent)` }}
          >
            {l.emoji}
          </span>
          <span className="min-w-0">
            <span className="text-fg block truncate font-semibold">{l.name}</span>
            <span className="text-fg-2 text-sm">
              {exs.length} exercise{exs.length === 1 ? "" : "s"}
            </span>
          </span>
        </button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!exs.length}
          onClick={async () => {
            const r = await routineFromExercises(l.name, l.exerciseIds, l.colour);
            toast(`Routine “${r.name}” created`, {
              description: "Tweak sets and reps, then hit Start.",
            });
            router.push(`/routine?id=${r.id}`);
          }}
        >
          <Sparkles /> Make routine
        </Button>
      </div>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={`${l.emoji} ${l.name}`}
        description={`${exs.length} exercises`}
      >
        <form
          className="mb-4 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (name.trim()) {
              await repos.favouriteLists.update(l.id, { name: name.trim() });
              toast("Renamed");
            }
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="List name"
            maxLength={60}
          />
          <Button type="submit" size="icon" aria-label="Save name">
            <Pencil />
          </Button>
        </form>
        {exs.length ? (
          <ul className="-mx-2">
            {exs.map((e) => (
              <li key={e.id}>
                <ExerciseRow
                  e={e}
                  action={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${e.name} from list`}
                      onClick={() =>
                        void repos.favouriteLists.update(l.id, {
                          exerciseIds: l.exerciseIds.filter((x) => x !== e.id),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  }
                  href={`/exercise?id=${e.id}`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon="list"
            title="Empty list"
            body="Tap the heart on any exercise to add it here."
            className="py-6"
          />
        )}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button
            variant="primary"
            disabled={!exs.length}
            onClick={() => start({ exerciseIds: l.exerciseIds, name: l.name })}
          >
            <Play /> Train this list
          </Button>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            <Trash2 /> Delete list
          </Button>
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${l.name}?`}
        description="The exercises stay in the library."
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          await repos.favouriteLists.remove(l.id);
          setOpen(false);
          toast("List deleted", {
            action: { label: "Undo", onClick: () => void repos.favouriteLists.restore(l.id) },
          });
        }}
      />
    </>
  );
}

export function TrainView() {
  const plan = usePlan();
  const lists = useFavouriteLists();
  const { map } = useExercises();
  const router = useRouter();
  const start = useStartWorkout();
  const [newList, setNewList] = React.useState(false);

  const createRoutine = async () => {
    const r = await repos.routines.create({
      name: "New routine",
      description: "",
      colour: "#C6FF3D",
      scheduledDays: [],
      blocks: [],
    });
    router.push(`/routine?id=${r.id}&new=1`);
  };

  return (
    <div>
      <PageHeader
        title="Train"
        subtitle="Plan the week, follow a program, or just start lifting."
        action={
          <Button onClick={() => start({ name: "Freestyle workout" })}>
            <Play /> Empty workout
          </Button>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-8">
          <TodayCard />
          <WeekPlanner />
          <section aria-labelledby="routines-title">
            <SectionTitle
              id="routines-title"
              action={
                <Button size="sm" variant="ghost" onClick={createRoutine}>
                  <Plus /> New routine
                </Button>
              }
            >
              Routines
            </SectionTitle>
            {plan.loading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-40 rounded-[22px]" />
                <Skeleton className="h-40 rounded-[22px]" />
              </div>
            ) : plan.routines.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[...plan.routines]
                  .sort(
                    (a, b) =>
                      (a.scheduledDays[0] ?? 9) - (b.scheduledDays[0] ?? 9) ||
                      a.name.localeCompare(b.name),
                  )
                  .map((r) => (
                    <RoutineCard key={r.id} r={r} exerciseNames={(id) => map[id]?.name ?? ""} />
                  ))}
              </div>
            ) : (
              <div className="card">
                <EmptyState
                  icon="list"
                  title="No routines yet"
                  body="Build one from scratch, make one from a favourites list, or start a program."
                  action={
                    <Button variant="primary" onClick={createRoutine}>
                      <Plus /> New routine
                    </Button>
                  }
                />
              </div>
            )}
          </section>
        </div>
        <div className="space-y-8">
          <ProgramSection />
          <section aria-labelledby="fav-title">
            <SectionTitle
              id="fav-title"
              action={
                <Button size="sm" variant="ghost" onClick={() => setNewList((v) => !v)}>
                  <Plus /> New list
                </Button>
              }
            >
              Favourites
            </SectionTitle>
            {newList ? (
              <div className="mb-3">
                <NewListForm
                  onCreated={() => {
                    setNewList(false);
                    toast("List created");
                  }}
                />
              </div>
            ) : null}
            {lists?.length ? (
              <div className="space-y-2">
                {lists.map((l) => (
                  <FavouriteListCard key={l.id} l={l} />
                ))}
              </div>
            ) : (
              <p className="card-2 text-fg-2 p-4 text-sm">
                Tap the heart on any exercise to start a list. Lists turn into routines in one tap.
              </p>
            )}
          </section>
          <section aria-labelledby="more-title">
            <SectionTitle id="more-title">More training</SectionTitle>
            <div className="grid gap-2">
              {[
                {
                  href: "/cardio",
                  icon: Activity,
                  title: "Log cardio",
                  body: "Runs, rides, rows — pace and heart-rate zones",
                },
                {
                  href: "/timer",
                  icon: Timer,
                  title: "Interval timer",
                  body: "EMOM, AMRAP, Tabata, For Time, custom",
                },
                {
                  href: "/hyrox",
                  icon: Flame,
                  title: "Hyrox",
                  body: "Race simulator, splits and station prep",
                },
              ].map((x) => (
                <Link
                  key={x.href}
                  href={x.href}
                  className="card-2 hover:bg-surface-3 flex items-center gap-3 p-3"
                >
                  <span className="bg-surface-3 text-accent-ink grid size-11 place-items-center rounded-xl">
                    <x.icon className="size-5" />
                  </span>
                  <span>
                    <span className="text-fg block font-semibold">{x.title}</span>
                    <span className="text-fg-2 text-sm">{x.body}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
