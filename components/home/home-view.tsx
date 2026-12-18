"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Scale,
  Search,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useCompletedSessions, useExercises, useSettings } from "@/lib/hooks/data";
import { useTrainingSnapshot } from "@/lib/hooks/training";
import { useCoachContext } from "@/lib/hooks/coach";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { useUI } from "@/lib/stores/ui";
import { tipOfTheDay } from "@/lib/ai/rules";
import { evaluateAchievements } from "@/lib/achievements";
import { startOfWeek } from "@/lib/calc/volume";
import { consistencyLevel, weeklyStreak, weeksMetCount } from "@/lib/calc/streaks";
import { loadBand } from "@/lib/calc/recovery";
import { greeting, relativeDays, formatDate } from "@/lib/calc/format";
import { PR_LABELS } from "@/lib/calc/prs";
import { formatWeight } from "@/lib/calc/units";
import { formatPace } from "@/lib/calc/cardio";
import { MUSCLES } from "@/data/muscles";
import { TodayCard } from "@/components/routines/today-card";
import { MuscleMini } from "@/components/body-map/body-map";
import { Button } from "@/components/ui/button";
import { Ring, SectionTitle, Skeleton } from "@/components/ui/misc";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { cn } from "@/lib/utils";
import type { PersonalRecord } from "@/lib/schemas";

function Tile({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("card p-5", className)} {...rest}>
      {children}
    </section>
  );
}

function TileHead({
  icon,
  title,
  href,
  linkLabel,
}: {
  icon: React.ReactNode;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-fg-2 flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] uppercase">
        <span aria-hidden className="text-accent-ink [&_svg]:size-4">
          {icon}
        </span>
        {title}
      </h2>
      {href ? (
        <Link
          href={href}
          className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-medium"
        >
          {linkLabel ?? "More"} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

function WeekTile() {
  const settings = useSettings();
  const all = useCompletedSessions(0);
  const [now] = React.useState(() => Date.now());
  if (!all || !settings.loaded) return <Skeleton className="h-[220px] rounded-[22px]" />;
  const times = all.map((s) => s.startedAt);
  const target = settings.trainingDaysPerWeek;
  const weekStart = startOfWeek(now, settings.weekStartsOn);
  const thisWeek = times.filter((t) => t >= weekStart).length;
  const streak = weeklyStreak(times, target, now, settings.weekStartsOn);
  const level = consistencyLevel(weeksMetCount(times, target, settings.weekStartsOn));
  const minutes = all
    .filter((s) => s.startedAt >= weekStart)
    .reduce((t, s) => t + ((s.endedAt ?? s.startedAt) - s.startedAt) / 60000, 0);
  return (
    <Tile aria-labelledby="week-title">
      <TileHead icon={<Flame />} title="This week" href="/progress" linkLabel="Progress" />
      <h2 id="week-title" className="sr-only">
        This week
      </h2>
      <div className="flex items-center gap-5">
        <Ring
          value={thisWeek / target}
          size={112}
          stroke={12}
          label={`${thisWeek} of ${target} sessions this week`}
        >
          <div className="text-center leading-none">
            <span className="font-display tabular text-fg text-4xl font-bold">{thisWeek}</span>
            <span className="text-fg-2 block text-xs font-medium">of {target}</span>
          </div>
        </Ring>
        <dl className="grid flex-1 gap-3 text-sm">
          <div>
            <dt className="text-fg-2">Weekly streak</dt>
            <dd className="font-display tabular text-fg text-2xl font-bold">
              {streak.current}{" "}
              <span className="text-fg-2 text-sm font-semibold">
                {streak.current === 1 ? "week" : "weeks"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-fg-2">Active time</dt>
            <dd className="font-display tabular text-fg text-2xl font-bold">
              {Math.round(minutes)} <span className="text-fg-2 text-sm font-semibold">min</span>
            </dd>
          </div>
        </dl>
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-fg font-semibold">
            Level {level.level} · {level.title}
          </span>
          <span className="text-fg-3">{level.nextAt} weeks for next</span>
        </div>
        <div
          className="bg-surface-3 mt-1.5 h-1.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-label="Consistency level progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(level.progress * 100)}
        >
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${Math.max(4, level.progress * 100)}%` }}
          />
        </div>
      </div>
    </Tile>
  );
}

function RecoveryTile() {
  const snap = useTrainingSnapshot();
  if (snap.loading) return <Skeleton className="h-[220px] rounded-[22px]" />;
  const high = MUSCLES.filter((m) => loadBand(snap.load[m.id]) === "high").map((m) => m.name);
  const moderate = MUSCLES.filter((m) => loadBand(snap.load[m.id]) === "moderate").map(
    (m) => m.name,
  );
  const fresh = MUSCLES.filter((m) => m.id !== "neck" && loadBand(snap.load[m.id]) === "fresh").map(
    (m) => m.name,
  );
  const summary = !snap.hasHistory
    ? "Train a session and this map shows how recovered each muscle is."
    : high.length
      ? `Recovering: ${high.slice(0, 3).join(", ")}${high.length > 3 ? ` +${high.length - 3}` : ""}.`
      : moderate.length
        ? `Partly recovered. Still carrying load: ${moderate.slice(0, 3).join(", ")}${moderate.length > 3 ? ` +${moderate.length - 3}` : ""}.`
        : "Everything is fresh — a good day to go heavy.";
  return (
    <Tile aria-label="Recovery">
      <TileHead
        icon={<HeartPulse />}
        title="Recovery"
        href="/explore?mode=heat"
        linkLabel="Heatmap"
      />
      <div className="flex items-center gap-4">
        <Link
          href="/explore?mode=heat"
          className="shrink-0 rounded-2xl"
          aria-label="Open the recovery heatmap"
        >
          <MuscleMini heat={snap.load} className="h-32" animated={false} label={summary} />
        </Link>
        <div className="min-w-0 text-sm">
          <p className="text-fg">{summary}</p>
          {snap.hasHistory && fresh.length ? (
            <p className="text-fg-2 mt-2">
              Fresh: {fresh.slice(0, 4).join(", ")}
              {fresh.length > 4 ? "…" : ""}
            </p>
          ) : null}
          <div className="text-fg-3 mt-3 flex items-center gap-2 text-xs" aria-hidden>
            <span>Fresh</span>
            <span
              className="h-1.5 w-20 rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, var(--heat-0), var(--heat-1), var(--heat-2), var(--heat-3))",
              }}
            />
            <span>Worked</span>
          </div>
        </div>
      </div>
    </Tile>
  );
}

function prValue(p: PersonalRecord, units: "kg" | "lb") {
  if (p.type === "reps") return `${p.value} reps`;
  if (p.type === "fastest") return formatPace(p.value * 1000, "km");
  if (p.type === "volume") return formatWeight(p.value, units);
  if (p.type === "e1rm") return formatWeight(p.value, units);
  return p.reps ? `${formatWeight(p.value, units)} × ${p.reps}` : formatWeight(p.value, units);
}

function PRTile() {
  const settings = useSettings();
  const { map } = useExercises();
  // Newest first; within the same day, strength PRs (e1RM, heaviest) lead over volume and reps.
  const prs = useLiveQuery(async () => {
    const rank = { e1rm: 0, heaviest: 1, fastest: 2, volume: 3, reps: 4 } as const;
    const day = (t: number) => Math.floor(t / 86_400_000);
    return (await repos.personalRecords.recent(12))
      .sort((a, b) => day(b.date) - day(a.date) || rank[a.type] - rank[b.type])
      .filter((p, i, all) => all.findIndex((q) => q.exerciseId === p.exerciseId) === i)
      .slice(0, 3);
  }, []);
  const [now] = React.useState(() => Date.now());
  if (!prs) return <Skeleton className="h-[160px] rounded-[22px]" />;
  const top = prs[0];
  return (
    <Tile aria-label="Latest personal record">
      <TileHead
        icon={<Trophy />}
        title="Latest PR"
        href={top ? "/progress#prs" : undefined}
        linkLabel="All PRs"
      />
      {top ? (
        <Link href={`/exercise?id=${top.exerciseId}`} className="block rounded-xl">
          <p className="text-fg truncate font-semibold">
            {map[top.exerciseId]?.name ?? "Exercise"}
          </p>
          <p className="font-display tabular text-accent-ink text-3xl font-bold">
            {prValue(top, settings.units)}
          </p>
          <p className="text-fg-2 text-sm">
            {PR_LABELS[top.type]} · {relativeDays(top.date, now)}
          </p>
        </Link>
      ) : (
        <p className="text-fg-2 text-sm">
          Your first personal record is one session away. Every heavier weight, extra rep or faster
          pace counts.
        </p>
      )}
      {prs.length > 1 ? (
        <ul className="border-line mt-3 space-y-1 border-t pt-3 text-sm">
          {prs.slice(1).map((p) => (
            <li key={p.id} className="flex justify-between gap-2">
              <span className="text-fg-2 truncate">{map[p.exerciseId]?.name}</span>
              <span className="tabular text-fg shrink-0">{prValue(p, settings.units)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Tile>
  );
}

function CoachTipTile() {
  const ctx = useCoachContext();
  const openCoach = useUI((s) => s.openCoach);
  if (!ctx) return <Skeleton className="h-[160px] rounded-[22px]" />;
  const tip = tipOfTheDay(ctx);
  if (!tip) return null;
  return (
    <Tile aria-label="Coach tip" className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-[radial-gradient(circle,var(--cyan-soft),transparent_70%)]"
      />
      <TileHead icon={<Sparkles />} title="Coach tip" />
      <p className="text-fg font-semibold">{tip.title}</p>
      <p className="text-fg-2 mt-1 text-sm leading-relaxed">{tip.body}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tip.ask ? (
          <Button size="sm" variant="secondary" onClick={() => openCoach(tip.ask)}>
            <Sparkles /> Ask coach
          </Button>
        ) : null}
        {tip.href ? (
          <Link
            href={tip.href}
            className="text-fg-2 hover:text-fg inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium"
          >
            {tip.hrefLabel} <ArrowRight className="ml-1 size-3.5" aria-hidden />
          </Link>
        ) : null}
      </div>
    </Tile>
  );
}

function QuickActions() {
  const start = useStartWorkout();
  const setCommandOpen = useUI((s) => s.setCommandOpen);
  const items: {
    label: string;
    icon: React.ReactNode;
    href?: string;
    onClick?: () => void;
    testId?: string;
  }[] = [
    {
      label: "Empty workout",
      icon: <Dumbbell />,
      onClick: () => void start({ name: "Freestyle workout" }),
      testId: "quick-empty",
    },
    { label: "Log weight", icon: <Scale />, href: "/body?log=1" },
    { label: "Log cardio", icon: <Footprints />, href: "/cardio" },
    { label: "Interval timer", icon: <Timer />, href: "/timer" },
    { label: "Hyrox race", icon: <Flame />, href: "/hyrox/race" },
    { label: "Search", icon: <Search />, onClick: () => setCommandOpen(true) },
  ];
  const cls =
    "flex min-h-[76px] flex-col items-start justify-between gap-2 rounded-2xl border border-line bg-surface-1 p-3.5 text-left text-sm font-semibold text-fg transition-colors hover:bg-surface-2 active:scale-[0.98] [&_svg]:size-5 [&_svg]:text-accent-ink";
  return (
    <nav
      aria-label="Quick actions"
      className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 lg:grid-cols-3"
    >
      {items.map((it) =>
        it.href ? (
          <Link key={it.label} href={it.href} className={cls}>
            {it.icon}
            <span>{it.label}</span>
          </Link>
        ) : (
          <button
            key={it.label}
            type="button"
            onClick={it.onClick}
            className={cls}
            data-testid={it.testId}
          >
            {it.icon}
            <span>{it.label}</span>
          </button>
        ),
      )}
    </nav>
  );
}

function RecentSessions() {
  const sessions = useCompletedSessions(0);
  const [now] = React.useState(() => Date.now());
  if (!sessions?.length) return null;
  return (
    <section aria-labelledby="recent-title">
      <SectionTitle
        id="recent-title"
        action={
          <Link href="/progress" className="text-fg-2 hover:text-fg text-sm font-medium">
            See all
          </Link>
        }
      >
        Recent
      </SectionTitle>
      <ul className="card divide-line divide-y overflow-hidden">
        {sessions.slice(0, 4).map((s) => (
          <li key={s.id}>
            <Link
              href={`/session?id=${s.id}`}
              className="hover:bg-surface-2 flex min-h-14 items-center justify-between gap-3 px-4 py-3"
            >
              <span className="min-w-0">
                <span className="text-fg block truncate font-semibold">{s.name}</span>
                <span className="text-fg-2 text-sm">
                  {relativeDays(s.startedAt, now)} ·{" "}
                  {Math.round(((s.endedAt ?? s.startedAt) - s.startedAt) / 60000)} min
                </span>
              </span>
              <ArrowRight className="text-fg-3 size-4 shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeView() {
  const settings = useSettings();
  const [now, setNow] = React.useState(() => Date.now());
  const dateLabel = formatDate(now, { weekday: "long", day: "numeric", month: "long" });
  const refresh = async () => {
    setNow(Date.now());
    await evaluateAchievements();
  };
  return (
    <PullToRefresh onRefresh={refresh}>
      <header className="mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-accent-ink mb-1 text-sm font-medium">{dateLabel}</p>
          <h1 className="font-display text-fg text-[34px] leading-none font-bold tracking-tight uppercase md:text-[44px]">
            {greeting(new Date(now).getHours())}
            {settings.name ? `, ${settings.name}` : ""}
          </h1>
        </div>
        <Link
          href="/profile"
          className="border-line bg-surface-2 font-display text-fg grid size-12 shrink-0 place-items-center rounded-full border text-xl font-bold uppercase md:hidden"
          aria-label="Profile and badges"
        >
          {settings.name ? settings.name[0] : <Trophy className="size-5" aria-hidden />}
        </Link>
      </header>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <TodayCard />
          <div className="grid gap-4 md:grid-cols-2">
            <WeekTile />
            <RecoveryTile />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <CoachTipTile />
            <PRTile />
          </div>
        </div>
        <div className="space-y-4">
          <QuickActions />
          <RecentSessions />
        </div>
      </div>
    </PullToRefresh>
  );
}
