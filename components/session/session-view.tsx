"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "motion/react";
import { ArrowLeft, Flame, Clock, Dumbbell, Layers, Trash2, Trophy, Check } from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { sessionTotals } from "@/lib/workout/engine";
import { ACHIEVEMENT_BY_KEY } from "@/lib/achievements";
import { formatDuration, formatDate } from "@/lib/calc/format";
import { formatWeight } from "@/lib/calc/units";
import { prLabel } from "@/lib/calc/prs";
import { formatPace } from "@/lib/calc/cardio";
import type { MuscleId } from "@/lib/schemas";
import { MuscleMini } from "@/components/body-map/body-map";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp, EmptyState, PageSkeleton } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlays";
import { BadgeIcon } from "@/components/gamification/badge-icon";
import { ShareWorkoutButton } from "./share-card";
import { liveSetText } from "@/components/workout/set-editor";
import { cn } from "@/lib/utils";

/** Post-workout summary (`/summary`) and historical session detail (`/session`). */
export function SessionView({ mode }: { mode: "summary" | "detail" }) {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const badges = (params.get("badges") ?? "").split(",").filter(Boolean);
  // The summary celebrates these itself, so the global badge watcher shouldn't repeat them.
  const badgeKey = badges.join(",");
  React.useEffect(() => {
    for (const k of badgeKey.split(",").filter(Boolean))
      void repos.achievements.update(`ach-${k}`, { seen: true });
  }, [badgeKey]);
  const router = useRouter();
  const session = useLiveQuery(
    () => (id ? repos.sessions.get(id) : Promise.resolve(undefined)),
    [id],
  );
  const logs = useLiveQuery(() => (id ? repos.setLogs.forSession(id) : Promise.resolve([])), [id]);
  const { map, loading } = useExercises();
  const settings = useSettings();
  const [confirm, setConfirm] = React.useState(false);

  if (session === undefined || loading) return <PageSkeleton />;
  if (!session)
    return (
      <EmptyState
        icon="list"
        title="Session not found"
        action={<LinkButton href="/progress">Back to progress</LinkButton>}
      />
    );

  const t = sessionTotals(session);
  const isCardio = session.kind === "cardio";
  const cardioLog = isCardio ? logs?.[0] : undefined;
  const worked = (session.live ?? []).filter((l) => l.sets.some((s) => s.done));
  const primary = [
    ...new Set(worked.flatMap((l) => map[l.exerciseId]?.primaryMuscles ?? [])),
  ] as MuscleId[];
  const secondary = (
    [...new Set(worked.flatMap((l) => map[l.exerciseId]?.secondaryMuscles ?? []))] as MuscleId[]
  ).filter((m) => !primary.includes(m));
  const date = new Date(session.startedAt);

  const intervalFormat =
    session.kind === "interval" || session.kind === "hyrox"
      ? (session.notes ?? "").split(" · ")[0] || "Intervals"
      : "";
  const intervalRounds =
    session.kind === "interval" || session.kind === "hyrox"
      ? /(\d+) rounds?/.exec(session.notes ?? "")?.[1]
      : undefined;
  const stats = [
    { icon: Clock, label: "Time", value: formatDuration(t.durationSec) },
    ...(session.kind === "interval" || session.kind === "hyrox"
      ? [
          { icon: Layers, label: "Format", value: intervalFormat },
          { icon: Dumbbell, label: "Rounds", value: intervalRounds ?? "—" },
        ]
      : isCardio && cardioLog?.distanceM
        ? [
            {
              icon: Layers,
              label: "Distance",
              value: `${(cardioLog.distanceM / 1000).toFixed(2)} km`,
            },
            {
              icon: Dumbbell,
              label: "Pace",
              value: cardioLog.durationSec
                ? `${formatPace(cardioLog.durationSec / (cardioLog.distanceM / 1000))}/km`
                : "—",
            },
          ]
        : [
            {
              icon: Dumbbell,
              label: "Volume",
              value: formatWeight(t.volume, settings.units),
              count: t.volume,
            },
            { icon: Layers, label: "Sets", value: String(t.sets), count: t.sets },
          ]),
    {
      icon: Flame,
      label: "Est. calories",
      value: session.caloriesEst ? `${session.caloriesEst}` : "—",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      {mode === "detail" ? (
        <div className="mb-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/progress"))}
          >
            <ArrowLeft /> Back
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirm(true)}
            aria-label="Delete session"
          >
            <Trash2 />
          </Button>
        </div>
      ) : null}

      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="card hero-glow mb-5 overflow-hidden p-6"
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {mode === "summary" ? (
              <p className="bg-accent text-accent-fg mb-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wider uppercase">
                <Check className="size-3.5" /> Workout complete
              </p>
            ) : null}
            <h1 className="font-display text-fg text-4xl leading-none font-bold uppercase">
              {session.name}
            </h1>
            <p className="text-fg-2 mt-1">
              {formatDate(date, { weekday: "long", day: "numeric", month: "long" })} ·{" "}
              {date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
            </p>
            {session.perceivedEffort ? (
              <p className="text-fg-2 mt-1 text-sm">Effort {session.perceivedEffort}/10</p>
            ) : null}
          </div>
          {primary.length ? (
            <MuscleMini
              primary={primary}
              secondary={secondary}
              className="h-32 shrink-0"
              label={`Muscles worked: ${primary.length} primary`}
            />
          ) : null}
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i }}
              className="card-2 p-3"
            >
              <dt className="text-fg-2 flex items-center gap-1.5 text-xs font-medium tracking-wider uppercase">
                <s.icon className="size-3.5" aria-hidden /> {s.label}
              </dt>
              <dd className="font-display tabular text-fg mt-1 text-2xl font-bold">
                {"count" in s && typeof s.count === "number" && s.label === "Sets" ? (
                  <CountUp value={s.count} />
                ) : (
                  s.value
                )}
              </dd>
            </motion.div>
          ))}
        </dl>
      </motion.header>

      {badges.length ? (
        <Card className="mb-5">
          <h2 className="text-fg mb-3 font-semibold">Badge unlocked</h2>
          <div className="flex flex-wrap gap-4">
            {badges.map((k, i) =>
              ACHIEVEMENT_BY_KEY[k] ? (
                <motion.div
                  key={k}
                  className="flex items-center gap-3"
                  initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 14,
                    delay: 0.3 + i * 0.15,
                  }}
                >
                  <BadgeIcon def={ACHIEVEMENT_BY_KEY[k]} size={56} />
                  <div>
                    <p className="text-fg font-semibold">{ACHIEVEMENT_BY_KEY[k].title}</p>
                    <p className="text-fg-2 text-sm">{ACHIEVEMENT_BY_KEY[k].description}</p>
                  </div>
                </motion.div>
              ) : null,
            )}
          </div>
        </Card>
      ) : null}

      {t.prs.length ? (
        <Card className="mb-5">
          <h2 className="text-fg mb-3 flex items-center gap-2 font-semibold">
            <Trophy className="text-accent-ink size-5" aria-hidden /> {t.prs.length} personal record
            {t.prs.length === 1 ? "" : "s"}
          </h2>
          <ul className="space-y-2">
            {t.prs.map((p, i) => {
              const e = map[p.exerciseId];
              return e ? (
                <li
                  key={i}
                  className="bg-accent-soft flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-fg truncate font-semibold">{e.name}</p>
                    <p className="text-fg-2 text-sm">
                      {p.types.map((x) => prLabel(x, p.set)).join(" · ")}
                    </p>
                  </div>
                  <p className="font-display tabular text-accent-ink shrink-0 text-xl font-bold">
                    {liveSetText(p.set, e, settings.units)}
                  </p>
                </li>
              ) : null;
            })}
          </ul>
        </Card>
      ) : null}

      {worked.length ? (
        <Card className="mb-5">
          <h2 className="text-fg mb-2 font-semibold">Exercises</h2>
          <ul className="divide-y divide-[var(--border)]">
            {worked.map((l) => {
              const e = map[l.exerciseId];
              if (!e) return null;
              return (
                <li key={l.id} className="py-3">
                  <Link
                    href={`/exercise?id=${e.id}`}
                    className="text-fg font-semibold hover:underline"
                  >
                    {e.name}
                  </Link>
                  <p className="tabular text-fg-2 mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {l.sets
                      .filter((s) => s.done)
                      .map((s) => (
                        <span
                          key={s.id}
                          className={cn(s.prs?.length && "text-accent-ink font-semibold")}
                        >
                          {liveSetText(s, e, settings.units)}
                          {s.prs?.length ? " ★" : ""}
                        </span>
                      ))}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {isCardio && cardioLog ? (
        <Card className="mb-5">
          <h2 className="text-fg mb-2 font-semibold">{session.cardio?.activity ?? "Cardio"}</h2>
          {cardioLog.heartRateAvg ? (
            <p className="text-fg-2">Average heart rate {cardioLog.heartRateAvg} bpm</p>
          ) : null}
          {session.cardio?.routeNotes ? (
            <p className="text-fg-2 mt-1">{session.cardio.routeNotes}</p>
          ) : null}
        </Card>
      ) : null}

      {session.readiness ? (
        <p className="text-fg-2 mb-3 text-sm">
          Check-in: sleep {session.readiness.sleep}/5 · energy {session.readiness.energy}/5 ·
          soreness {session.readiness.soreness}/5
        </p>
      ) : null}
      {session.notes ? (
        <Card className="mb-5">
          <h2 className="text-fg mb-1 font-semibold">Notes</h2>
          <p className="text-fg-2 whitespace-pre-wrap">{session.notes}</p>
        </Card>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        {mode === "summary" ? (
          <LinkButton href="/" variant="primary" size="lg" className="flex-1">
            Done
          </LinkButton>
        ) : null}
        {session.kind === "strength" ? (
          <ShareWorkoutButton session={session} exercises={map} units={settings.units} />
        ) : null}
        {mode === "summary" ? (
          <LinkButton href="/progress" size="lg">
            See progress
          </LinkButton>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete this session?"
        description="Its sets and any records it set will be removed."
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          const exIds = [...new Set((logs ?? []).map((l) => l.exerciseId))];
          const logIds = (logs ?? []).map((l) => l.id);
          await repos.sessions.remove(session.id);
          for (const lid of logIds) await repos.setLogs.remove(lid);
          for (const e of exIds) await repos.personalRecords.recompute(e);
          router.push("/progress");
          toast("Session deleted", {
            action: {
              label: "Undo",
              onClick: async () => {
                await repos.sessions.restore(session.id);
                for (const lid of logIds) await repos.setLogs.restore(lid);
                for (const e of exIds) await repos.personalRecords.recompute(e);
              },
            },
          });
        }}
      />
    </div>
  );
}
