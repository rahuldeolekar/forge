"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { evaluateAchievements } from "@/lib/achievements";
import {
  balanceScore,
  bigLiftTrend,
  featuredLifts,
  RANGE_LABELS,
  RANGES,
  rangeStart,
  trainingCalendar,
  weeklySetsByGroup,
  type RangeKey,
} from "@/lib/progress";
import { isWorkingSet, startOfWeek } from "@/lib/calc/volume";
import { weeklyStreak } from "@/lib/calc/streaks";
import { compactNumber, formatDuration, isoDate, relativeDays } from "@/lib/calc/format";
import { displayWeight, formatWeight, kmToMi } from "@/lib/calc/units";
import { formatPace } from "@/lib/calc/cardio";
import { prLabel } from "@/lib/calc/prs";
import { MUSCLES } from "@/data/muscles";
import { Segmented, NativeSelect } from "@/components/ui/inputs";
import {
  CountUp,
  EmptyState,
  PageHeader,
  Ring,
  SectionTitle,
  Skeleton,
} from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { MuscleMini } from "@/components/body-map/body-map";
import { ExerciseChart } from "@/components/charts/exercise-chart";
import { TimeLine, WeeklyBars, WeightChart } from "@/components/charts/simple-charts";
import { GroupVolumeChart } from "./group-volume-chart";
import { TrainingCalendar } from "./training-calendar";
import type { SetLog } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;

function Tile({
  label,
  children,
  className,
  sub,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  sub?: React.ReactNode;
}) {
  return (
    <div className={cn("card p-4", className)}>
      <p className="text-fg-2 text-xs font-semibold tracking-[0.1em] uppercase">{label}</p>
      <div className="font-display tabular text-fg mt-1 text-[32px] leading-tight font-bold">
        {children}
      </div>
      {sub ? <p className="text-fg-2 text-sm">{sub}</p> : null}
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 96,
    h = 28;
  const min = Math.min(...values),
    max = Math.max(...values);
  const pts = values
    .map(
      (v, i) =>
        `${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / (max - min || 1)) * (h - 4)}`,
    )
    .join(" ");
  return (
    <svg width={w} height={h} aria-hidden className="overflow-visible">
      <polyline
        points={pts}
        fill="none"
        stroke="var(--chart-line)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ProgressView() {
  const settings = useSettings();
  const { map: liveMap, loading: exercisesLoading } = useExercises();
  const [now, setNow] = React.useState(() => Date.now());
  const [range, setRange] = React.useState<RangeKey>("12w");
  const [custom, setCustom] = React.useState({ from: isoDate(now - 84 * DAY), to: isoDate(now) });
  const from =
    range === "custom" ? new Date(`${custom.from}T00:00:00`).getTime() : rangeStart(range, now);
  const to = range === "custom" ? new Date(`${custom.to}T23:59:59`).getTime() : now;

  const liveData = useLiveQuery(async () => {
    const [sessions, logs, metrics, sims, allSessions] = await Promise.all([
      repos.sessions.completed(from, to),
      repos.setLogs.inRange(from, to),
      repos.bodyMetrics.all(),
      repos.hyroxSims.all(),
      repos.sessions.completed(),
    ]);
    return { sessions, logs, metrics, sims, allSessions };
  }, [from, to]);

  // Months of history make this a heavy render (stats plus a dozen charts). Rendering it from a
  // deferred value runs that work in a transition, which React splits up so the page stays responsive.
  const ready = React.useMemo(
    () => (liveData && !exercisesLoading ? { data: liveData, map: liveMap } : undefined),
    [liveData, liveMap, exercisesLoading],
  );
  const deferred = React.useDeferredValue(ready);
  const data = deferred?.data;
  const map = React.useMemo(() => deferred?.map ?? {}, [deferred]);

  const derived = React.useMemo(() => {
    if (!data) return null;
    const { sessions, logs, allSessions } = data;
    const working = logs.filter((l) => isWorkingSet(l.setType));
    const volume = working.reduce((t, l) => t + l.weight * l.reps, 0);
    const minutes = sessions.reduce(
      (t, s) => t + ((s.endedAt ?? s.startedAt) - s.startedAt) / 60000,
      0,
    );
    const calories = sessions.reduce((t, s) => t + (s.caloriesEst ?? 0), 0);
    const times = allSessions.map((s) => s.startedAt);
    const streak = weeklyStreak(times, settings.trainingDaysPerWeek, now, settings.weekStartsOn);
    const weekStart = startOfWeek(now, settings.weekStartsOn);
    const thisWeek = times.filter((t) => t >= weekStart).length;

    // Training distribution (share of working sets per muscle, scaled so the most-trained = 100).
    const perMuscle: Record<string, number> = {};
    for (const l of working) {
      const ex = map[l.exerciseId];
      if (!ex) continue;
      for (const m of ex.primaryMuscles) perMuscle[m] = (perMuscle[m] ?? 0) + 1;
      for (const m of ex.secondaryMuscles) perMuscle[m] = (perMuscle[m] ?? 0) + 0.5;
    }
    const maxM = Math.max(1, ...Object.values(perMuscle));
    const distribution = Object.fromEntries(
      MUSCLES.map((m) => [m.id, Math.round(((perMuscle[m.id] ?? 0) / maxM) * 100)]),
    );
    const least = MUSCLES.filter((m) => m.id !== "neck")
      .sort((a, b) => (perMuscle[a.id] ?? 0) - (perMuscle[b.id] ?? 0))
      .slice(0, 3)
      .map((m) => m.name);
    const most = MUSCLES.slice()
      .sort((a, b) => (perMuscle[b.id] ?? 0) - (perMuscle[a.id] ?? 0))
      .slice(0, 3)
      .map((m) => m.name);

    const groupRows = weeklySetsByGroup(logs, map, settings.weekStartsOn);
    const balance = balanceScore(logs, map);
    const lifts = featuredLifts(logs);
    const liftTrends = bigLiftTrend(data.logs, lifts, Math.min(now, to));

    // Cardio
    const cardioIds = new Set(sessions.filter((s) => s.kind === "cardio").map((s) => s.id));
    const cardioLogs = logs.filter((l) => cardioIds.has(l.sessionId) && l.distanceM);
    const kmByWeek = new Map<number, number>();
    for (const l of cardioLogs) {
      const wk = startOfWeek(l.completedAt, settings.weekStartsOn);
      kmByWeek.set(wk, (kmByWeek.get(wk) ?? 0) + (l.distanceM ?? 0) / 1000);
    }
    const cardioKm = cardioLogs.reduce((t, l) => t + (l.distanceM ?? 0) / 1000, 0);
    const cardioSec = cardioLogs.reduce((t, l) => t + (l.durationSec ?? 0), 0);
    const longest = cardioLogs.reduce((m, l) => Math.max(m, (l.distanceM ?? 0) / 1000), 0);
    const fastest = cardioLogs
      .filter((l) => (l.distanceM ?? 0) >= 3000 && l.durationSec)
      .reduce((m, l) => Math.min(m, l.durationSec! / (l.distanceM! / 1000)), Infinity);

    return {
      volume,
      minutes,
      calories,
      streak,
      thisWeek,
      distribution,
      least,
      most,
      groupRows,
      balance,
      liftTrends,
      cardio: {
        km: cardioKm,
        sec: cardioSec,
        longest,
        fastest,
        weeks: [...kmByWeek.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([week, value]) => ({ week, value: Math.round(value * 10) / 10 })),
        sessions: cardioIds.size,
      },
      calendar: trainingCalendar(allSessions, now, 26, settings.weekStartsOn),
    };
  }, [data, map, settings.trainingDaysPerWeek, settings.weekStartsOn, now, to]);

  // Per-exercise chart: choose among exercises logged in range.
  const loggedExercises = React.useMemo(() => {
    if (!data) return [];
    const count = new Map<string, Set<string>>();
    for (const l of data.logs)
      count.set(l.exerciseId, (count.get(l.exerciseId) ?? new Set()).add(l.sessionId));
    return [...count.entries()]
      .filter(([id]) => map[id])
      .sort((a, b) => b[1].size - a[1].size)
      .map(([id]) => map[id]);
  }, [data, map]);
  const [picked, setPicked] = React.useState<string | null>(null);
  const chartEx = loggedExercises.find((e) => e.id === picked) ?? loggedExercises[0];
  const chartLogs = React.useMemo(
    () => (data && chartEx ? data.logs.filter((l) => l.exerciseId === chartEx.id) : []),
    [data, chartEx],
  );

  const units = settings.units;
  const dist = settings.distanceUnit;
  // Every set that set a record at the time it was lifted, newest first.
  const prsInRange: SetLog[] = data
    ? data.logs.filter((l) => l.prs.length > 0).sort((a, b) => b.completedAt - a.completedAt)
    : [];
  const weights = data
    ? data.metrics
        .filter((m) => m.weightKg && m.date >= isoDate(from) && m.date <= isoDate(to))
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const sims = data
    ? data.sims.filter((s) => s.date >= from && s.date <= to).sort((a, b) => a.date - b.date)
    : [];

  return (
    <PullToRefresh
      onRefresh={async () => {
        setNow(Date.now());
        await evaluateAchievements();
      }}
    >
      <PageHeader title="Progress" subtitle="Every rep adds up. Here's the proof." />
      <div className="sticky top-0 z-20 -mx-4 mb-5 flex flex-wrap items-center gap-2 bg-[color-mix(in_oklab,var(--bg),transparent_8%)] px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <Segmented
          size="sm"
          label="Date range"
          value={range}
          onChange={setRange}
          options={RANGES.map((r) => ({ value: r, label: RANGE_LABELS[r] }))}
          className="max-w-full overflow-x-auto"
        />
        {range === "custom" ? (
          <div className="flex items-center gap-2 text-sm">
            <label className="sr-only" htmlFor="from">
              From
            </label>
            <input
              id="from"
              type="date"
              value={custom.from}
              max={custom.to}
              onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))}
              className="border-line-strong bg-surface-2 text-fg h-10 rounded-xl border px-2"
            />
            <span className="text-fg-2">to</span>
            <label className="sr-only" htmlFor="to">
              To
            </label>
            <input
              id="to"
              type="date"
              value={custom.to}
              min={custom.from}
              onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))}
              className="border-line-strong bg-surface-2 text-fg h-10 rounded-xl border px-2"
            />
          </div>
        ) : null}
      </div>

      {!data || !derived ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-[22px]" />
          ))}
        </div>
      ) : data.allSessions.length === 0 ? (
        <EmptyState
          icon="chart"
          title="Your progress lives here"
          body="Finish your first workout and this page fills with charts, records and streaks."
          action={
            <LinkButton href="/train" variant="primary">
              Start training
            </LinkButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Bento */}
          <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card col-span-2 row-span-2 flex items-center gap-5 p-5 lg:col-span-1">
              <Ring
                value={derived.thisWeek / settings.trainingDaysPerWeek}
                size={116}
                stroke={12}
                label={`${derived.thisWeek} of ${settings.trainingDaysPerWeek} sessions this week`}
              >
                <span className="text-center leading-none">
                  <span className="font-display tabular text-fg text-4xl font-bold">
                    {derived.thisWeek}
                  </span>
                  <span className="text-fg-2 block text-xs">of {settings.trainingDaysPerWeek}</span>
                </span>
              </Ring>
              <div>
                <p className="text-fg-2 text-xs font-semibold tracking-[0.1em] uppercase">
                  This week
                </p>
                <p className="font-display tabular text-fg mt-1 text-3xl font-bold">
                  {derived.streak.current}
                  <span className="text-fg-2 ml-1 text-base">wk streak</span>
                </p>
                <p className="text-fg-2 text-sm">Best {derived.streak.best} weeks</p>
              </div>
            </div>
            <Tile
              label="Sessions"
              sub={`${RANGE_LABELS[range] === "All" ? "all time" : "in range"}`}
            >
              <CountUp value={data.sessions.length} />
            </Tile>
            <Tile label="Volume" sub={units}>
              <CountUp
                value={displayWeight(derived.volume, units)}
                format={(n) => compactNumber(Math.round(n))}
              />
            </Tile>
            <Tile label="Active time" sub="minutes">
              <CountUp value={Math.round(derived.minutes)} />
            </Tile>
            <Tile label="Calories" sub="estimated kcal">
              <CountUp
                value={Math.round(derived.calories)}
                format={(n) => compactNumber(Math.round(n))}
              />
            </Tile>
            <Tile label="Records" sub="PRs in range">
              <CountUp value={prsInRange.length} />
            </Tile>
            <Tile label="Balance" sub="push/pull & upper/lower">
              <CountUp value={derived.balance.score} />
              <span className="text-fg-2 text-base">/100</span>
            </Tile>
          </section>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
            {/* Muscle distribution */}
            <section className="card p-5" aria-labelledby="dist-title">
              <div className="flex items-center justify-between">
                <h2
                  id="dist-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Muscle heatmap
                </h2>
                <Link
                  href="/explore?mode=heat"
                  className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center gap-1 text-sm"
                >
                  Recovery <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              <div className="mt-2 flex items-center gap-4">
                <MuscleMini
                  heat={derived.distribution}
                  className="h-40 shrink-0"
                  animated={false}
                  label={`Most trained: ${derived.most.join(", ")}. Least trained: ${derived.least.join(", ")}.`}
                />
                <div className="text-sm">
                  <p className="text-fg-2">Most trained</p>
                  <p className="text-fg font-semibold">{derived.most.join(", ")}</p>
                  <p className="text-fg-2 mt-2">Least trained</p>
                  <p className="text-fg font-semibold">{derived.least.join(", ")}</p>
                </div>
              </div>
            </section>

            {/* Big lifts */}
            <section className="card p-5 lg:col-span-2" aria-labelledby="lifts-title">
              <h2
                id="lifts-title"
                className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
              >
                Big lifts · est. 1RM vs 4 weeks ago
              </h2>
              {derived.liftTrends.length ? (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {derived.liftTrends.map((l) => {
                    const diff =
                      l.current !== undefined && l.previous !== undefined
                        ? l.current - l.previous
                        : undefined;
                    const Icon =
                      diff === undefined || Math.abs(diff) < 0.5
                        ? Minus
                        : diff > 0
                          ? ArrowUpRight
                          : ArrowDownRight;
                    return (
                      <li key={l.exerciseId}>
                        <Link
                          href={`/exercise?id=${l.exerciseId}&tab=history`}
                          className="border-line bg-surface-2 hover:border-line-strong flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                        >
                          <span className="min-w-0">
                            <span className="text-fg block truncate font-semibold">
                              {map[l.exerciseId]?.name}
                            </span>
                            <span className="font-display tabular text-fg text-2xl font-bold">
                              {l.current !== undefined ? formatWeight(l.current, units) : "–"}
                            </span>
                            <span
                              className={cn(
                                "ml-2 inline-flex items-center gap-0.5 text-sm font-semibold",
                                diff !== undefined && diff >= 0.5 ? "text-accent-ink" : "text-fg-2",
                              )}
                            >
                              <Icon className="size-4" aria-hidden />
                              {diff === undefined
                                ? "new"
                                : `${diff > 0 ? "+" : ""}${displayWeight(diff, units)} ${units}`}
                            </span>
                          </span>
                          <Spark values={l.spark} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-fg-2 mt-3 text-sm">Log weighted lifts to see them here.</p>
              )}
            </section>
          </div>

          {/* Per-exercise chart */}
          {chartEx ? (
            <section className="card p-5" aria-labelledby="ex-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="ex-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Exercise progress
                </h2>
                <label className="sr-only" htmlFor="ex-pick">
                  Exercise
                </label>
                <NativeSelect
                  id="ex-pick"
                  value={chartEx.id}
                  onChange={(e) => setPicked(e.target.value)}
                  className="max-w-[260px]"
                >
                  {loggedExercises.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <ExerciseChart
                key={chartEx.id}
                exercise={chartEx}
                logs={chartLogs}
                units={units}
                distanceUnit={dist}
              />
            </section>
          ) : null}

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <section className="card p-5" aria-labelledby="groups-title">
              <div className="mb-3 flex items-baseline justify-between gap-2 pr-10">
                <h2
                  id="groups-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Weekly sets by muscle group
                </h2>
              </div>
              <GroupVolumeChart rows={derived.groupRows} />
              <p className="text-fg-2 mt-3 text-sm">
                Balance score{" "}
                <span className="text-fg font-semibold">{derived.balance.score}/100</span> compares
                push vs pull ({derived.balance.push}:{derived.balance.pull}) and upper vs lower body
                ({derived.balance.upper}:{derived.balance.lower}) working sets.
              </p>
            </section>
            <section className="card p-5" aria-labelledby="cal-title">
              <h2
                id="cal-title"
                className="text-fg-2 mb-3 text-[13px] font-semibold tracking-[0.12em] uppercase"
              >
                Consistency · last 6 months
              </h2>
              <TrainingCalendar cols={derived.calendar} />
            </section>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
            <section className="card p-5" aria-labelledby="bw-title">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id="bw-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Body weight
                </h2>
                <Link
                  href="/body"
                  className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center gap-1 text-sm"
                >
                  Body <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              {weights.length >= 2 ? (
                <WeightChart
                  points={weights.map((w) => ({
                    date: new Date(`${w.date}T12:00:00`).getTime(),
                    value: displayWeight(w.weightKg!, units),
                  }))}
                  unit={units}
                  height={170}
                />
              ) : (
                <p className="text-fg-2 text-sm">
                  Log your weight a few mornings a week to see the trend.{" "}
                  <Link href="/body?log=1" className="text-accent-ink font-semibold underline">
                    Log weight
                  </Link>
                </p>
              )}
            </section>
            <section className="card p-5" aria-labelledby="cardio-title">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id="cardio-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Cardio · distance
                </h2>
                <Link
                  href="/cardio"
                  className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center gap-1 text-sm"
                >
                  Log <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              {derived.cardio.sessions ? (
                <>
                  <dl className="mb-3 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <dt className="text-fg-2">Total</dt>
                      <dd className="font-display tabular text-fg text-xl font-bold">
                        {(dist === "mi" ? kmToMi(derived.cardio.km) : derived.cardio.km).toFixed(1)}{" "}
                        {dist}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-2">Longest</dt>
                      <dd className="font-display tabular text-fg text-xl font-bold">
                        {(dist === "mi"
                          ? kmToMi(derived.cardio.longest)
                          : derived.cardio.longest
                        ).toFixed(1)}{" "}
                        {dist}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-2">Best pace</dt>
                      <dd className="font-display tabular text-fg text-xl font-bold">
                        {Number.isFinite(derived.cardio.fastest)
                          ? formatPace(
                              dist === "mi"
                                ? derived.cardio.fastest * 1.609344
                                : derived.cardio.fastest,
                              dist,
                            )
                          : "–"}
                      </dd>
                    </div>
                  </dl>
                  <WeeklyBars
                    rows={derived.cardio.weeks.map((w) => ({
                      ...w,
                      value: dist === "mi" ? Math.round(kmToMi(w.value) * 10) / 10 : w.value,
                    }))}
                    unit={dist}
                    label="Distance"
                    height={140}
                  />
                </>
              ) : (
                <p className="text-fg-2 text-sm">No runs, rides or rows in this range yet.</p>
              )}
            </section>
            <section className="card p-5" aria-labelledby="hyrox-title">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id="hyrox-title"
                  className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
                >
                  Hyrox · race time
                </h2>
                <Link
                  href="/hyrox"
                  className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center gap-1 text-sm"
                >
                  Hyrox <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              {sims.length >= 2 ? (
                <TimeLine
                  points={sims.map((s) => ({ date: s.date, value: Math.round(s.totalMs / 1000) }))}
                  label="Race time"
                  format={(v) => formatDuration(v)}
                  lowerIsBetter
                  height={170}
                />
              ) : sims.length === 1 ? (
                <p className="text-fg-2 text-sm">
                  One simulation:{" "}
                  <span className="text-fg font-semibold">
                    {formatDuration(Math.round(sims[0].totalMs / 1000))}
                  </span>
                  . Run another to see the trend.
                </p>
              ) : (
                <p className="text-fg-2 text-sm">
                  Run a race simulation to track your time and weakest station.
                </p>
              )}
            </section>
          </div>

          {/* PR feed */}
          <section aria-labelledby="prs" className="card p-5">
            <SectionTitle id="prs">Personal records</SectionTitle>
            {prsInRange.length ? (
              <ul className="divide-line divide-y">
                {prsInRange.slice(0, 20).map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/session?id=${p.sessionId}`}
                      className="hover:text-fg flex min-h-14 items-center justify-between gap-3 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="text-fg block truncate font-semibold">
                          {map[p.exerciseId]?.name ?? "Exercise"}
                        </span>
                        <span className="text-fg-2 text-sm">
                          {p.prs.map((t) => prLabel(t, p)).join(" · ")} ·{" "}
                          {relativeDays(p.completedAt, now)}
                        </span>
                      </span>
                      <span className="font-display tabular text-accent-ink shrink-0 text-xl font-bold">
                        {p.distanceM && p.durationSec
                          ? formatPace(p.durationSec / (p.distanceM / 1000), "km")
                          : p.weight > 0
                            ? `${formatWeight(p.weight, units)} × ${p.reps}`
                            : p.durationSec
                              ? formatDuration(p.durationSec)
                              : `${p.reps} reps`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-fg-2 text-sm">No records in this range — they&apos;re coming.</p>
            )}
          </section>
        </div>
      )}
    </PullToRefresh>
  );
}
