"use client";

import Link from "next/link";
import { CalendarDays, Moon, Play } from "lucide-react";
import { usePlan } from "@/lib/hooks/plan";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { useExercises } from "@/lib/hooks/data";
import { DAY_NAMES } from "@/lib/calc/format";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/misc";
import { MuscleMini } from "@/components/body-map/body-map";
import { routineStats } from "./routine-card";

/** "Today: Push Day, 6 exercises, ~55 min" with a one-tap start. */
export function TodayCard() {
  const plan = usePlan();
  const start = useStartWorkout();
  const { map } = useExercises();
  if (plan.loading) return <Skeleton className="h-44 rounded-[22px]" />;
  const r = plan.todays[0];
  if (!r) {
    return (
      <section className="card hero-glow p-5" aria-labelledby="today-title">
        <p className="text-fg-2 flex items-center gap-1.5 text-sm font-medium">
          <Moon className="size-4" aria-hidden /> Today
        </p>
        <h2 id="today-title" className="font-display text-fg mt-1 text-3xl font-bold uppercase">
          {plan.routines.length ? "Rest day" : "Plan your week"}
        </h2>
        <p className="text-fg-2 mt-1">
          {plan.next ? (
            <>
              Next up: <span className="text-fg font-semibold">{plan.next.routine.name}</span> on{" "}
              {DAY_NAMES[plan.next.day]}.
            </>
          ) : plan.routines.length ? (
            "Nothing scheduled. Add days to a routine in Train."
          ) : (
            "Pick a ready-made program or build your own routine."
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {plan.routines.length ? (
            <Button onClick={() => start({ name: "Freestyle workout" })}>
              <Play /> Train anyway
            </Button>
          ) : (
            <LinkButton href="/train#programs" variant="primary">
              <CalendarDays /> Browse programs
            </LinkButton>
          )}
        </div>
      </section>
    );
  }
  const { count, minutes } = routineStats(r);
  const ids = r.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
  const primary = [...new Set(ids.flatMap((id) => map[id]?.primaryMuscles ?? []))];
  return (
    <section className="card hero-glow relative overflow-hidden p-5" aria-labelledby="today-title">
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-accent-ink flex items-center gap-2 text-sm font-medium">
            Today
            {plan.week && plan.active
              ? ` · Week ${plan.week.index + 1} of ${plan.active.weeks.length}`
              : ""}
            {plan.deload ? <Badge tone="cyan">Deload</Badge> : null}
          </p>
          <h2
            id="today-title"
            className="font-display text-fg mt-1 text-[34px] leading-none font-bold uppercase"
          >
            <Link href={`/routine?id=${r.id}`} className="hover:underline">
              {r.name}
            </Link>
          </h2>
          <p className="text-fg-2 mt-2">
            {count} exercises · ~{minutes} min
          </p>
          {plan.week?.week?.focus ? (
            <p className="text-fg-3 mt-1 text-sm">{plan.week.week.focus}</p>
          ) : null}
          {plan.todays.length > 1 ? (
            <p className="text-fg-3 mt-1 text-sm">
              +{" "}
              {plan.todays
                .slice(1)
                .map((x) => x.name)
                .join(", ")}
            </p>
          ) : null}
        </div>
        {primary.length ? (
          <MuscleMini
            primary={primary}
            views={["front"]}
            className="h-28 shrink-0"
            animated={false}
            label={`Targets ${primary.length} muscles`}
          />
        ) : null}
      </div>
      <Button
        variant="primary"
        size="lg"
        className="mt-4 w-full sm:w-auto"
        onClick={() => start({ routineId: r.id })}
        data-testid="start-today"
      >
        <Play /> Start {r.name}
      </Button>
    </section>
  );
}
