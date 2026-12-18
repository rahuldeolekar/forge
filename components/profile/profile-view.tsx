"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Settings as SettingsIcon } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useCompletedSessions, useSettings } from "@/lib/hooks/data";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { consistencyLevel, weeklyStreak, weeksMetCount } from "@/lib/calc/streaks";
import { sessionTotals } from "@/lib/workout/engine";
import { compactNumber } from "@/lib/calc/format";
import { displayWeight } from "@/lib/calc/units";
import { GOAL_LABELS } from "@/lib/onboarding";
import { BadgeIcon } from "@/components/gamification/badge-icon";
import { LinkButton } from "@/components/ui/button";
import { PageHeader, Ring, SectionTitle, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const TIER_LABEL = { bronze: "Bronze", silver: "Silver", gold: "Gold" } as const;

export function ProfileView() {
  const settings = useSettings();
  const sessions = useCompletedSessions(0);
  const unlocked = useLiveQuery(() => repos.achievements.all(), []);
  const [now] = React.useState(() => Date.now());

  if (!settings.loaded || !sessions || !unlocked) return <Skeleton className="h-96 rounded-[22px]" />;

  const times = sessions.map((s) => s.startedAt);
  const target = settings.trainingDaysPerWeek;
  const met = weeksMetCount(times, target, settings.weekStartsOn);
  const level = consistencyLevel(met);
  const streak = weeklyStreak(times, target, now, settings.weekStartsOn);
  const volume = sessions.reduce((t, s) => t + sessionTotals(s).volume, 0);
  const minutes = sessions.reduce((t, s) => t + ((s.endedAt ?? s.startedAt) - s.startedAt) / 60000, 0);
  const byKey = new Map(unlocked.map((a) => [a.key, a]));
  const earned = ACHIEVEMENTS.filter((a) => byKey.has(a.key)).length;
  const initial = (settings.name || "You").trim().charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Profile" action={<LinkButton href="/settings" variant="secondary" size="sm"><SettingsIcon /> Settings</LinkButton>} />

      <section className="card hero-glow p-5 md:p-6" aria-labelledby="level-title">
        <div className="flex flex-wrap items-center gap-5">
          <Ring value={level.progress} size={112} stroke={10} label={`Level ${level.level}, ${Math.round(level.progress * 100)}% of the way to level ${level.level + 1}`}>
            <span className="grid size-16 place-items-center rounded-full bg-surface-3 font-display text-3xl font-bold text-fg">{initial}</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-fg-2">{settings.name || "Athlete"} · {GOAL_LABELS[settings.goal]}</p>
            <h2 id="level-title" className="font-display text-4xl font-bold uppercase leading-none text-fg">Level {level.level} · {level.title}</h2>
            <p className="mt-2 text-sm text-fg-2">
              {met} week{met === 1 ? "" : "s"} on target. {level.nextAt - met} more to level {level.level + 1}.
              Levels reward consistency against your own goal of {target} session{target === 1 ? "" : "s"} a week, not volume.
            </p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Workouts", sessions.length.toLocaleString()],
            ["Weekly streak", `${streak.current} wk`],
            ["Best streak", `${streak.best} wk`],
            ["Total lifted", `${compactNumber(displayWeight(volume, settings.units))} ${settings.units}`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-surface-2 p-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-fg-2">{l}</dt>
              <dd className="font-display text-2xl font-bold tabular text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-fg-2">{Math.round(minutes / 60).toLocaleString()} hours of training logged.</p>
      </section>

      <SectionTitle id="badges-title">Badge cabinet · {earned} of {ACHIEVEMENTS.length}</SectionTitle>
      <ul aria-labelledby="badges-title" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="badge-cabinet">
        {ACHIEVEMENTS.map((def) => {
          const got = byKey.get(def.key);
          return (
            <li key={def.key} className={cn("card flex flex-col items-center p-4 text-center", !got && "opacity-80")}>
              <BadgeIcon def={def} locked={!got} size={64} />
              <p className={cn("mt-3 font-semibold", got ? "text-fg" : "text-fg-2")}>{def.title}</p>
              <p className="mt-0.5 text-xs text-fg-2">{def.description}</p>
              <p className="mt-2 text-xs font-medium text-fg-2">
                {got ? <>{TIER_LABEL[def.tier]} · {new Date(got.unlockedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</> : <span>Locked</span>}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-center text-sm text-fg-2">
        Badges unlock automatically as you train. <Link href="/progress" className="underline underline-offset-4 hover:text-fg">See your progress</Link>
      </p>
    </div>
  );
}
