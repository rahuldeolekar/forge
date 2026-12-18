"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Minus, Pause, Play, Plus, RotateCcw, Volume2, VolumeX, X, Flag } from "lucide-react";
import { toast } from "sonner";
import { useTimer, elapsedSec } from "@/lib/stores/timer";
import { buildPhases, MODE_LABELS, positionAt, roundsTotal, totalSeconds } from "@/lib/timer";
import { formatDuration } from "@/lib/calc/format";
import { haptic, HAPTIC, playSound } from "@/lib/feedback";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { evaluateAchievements } from "@/lib/achievements";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PHASE_STYLE = {
  prep: { bg: "bg-surface-1", fg: "text-fg", ring: "var(--text-2)", label: "Get ready" },
  work: {
    bg: "bg-[color-mix(in_oklab,var(--accent),var(--bg)_82%)]",
    fg: "text-fg",
    ring: "var(--accent)",
    label: "Work",
  },
  rest: {
    bg: "bg-[color-mix(in_oklab,var(--cyan),var(--bg)_84%)]",
    fg: "text-fg",
    ring: "var(--cyan)",
    label: "Rest",
  },
} as const;

/** Full-screen interval timer: colour-coded phases, big numbers, beeps and haptics. */
export function TimerRun() {
  const router = useRouter();
  const t = useTimer();
  const [now, setNow] = React.useState(() => Date.now());
  const [sound, setSound] = React.useState(true);
  const phases = React.useMemo(() => buildPhases(t.config), [t.config]);
  const running = !!t.startedAt && !t.pausedAt && !t.finishedAt;
  useWakeLock(running);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [running]);

  const el = elapsedSec(t, now);
  const pos = positionAt(phases, el);
  const finished = !!t.finishedAt;
  const style = PHASE_STYLE[finished ? "work" : (pos.phase?.kind ?? "prep")];

  // Cues: 3-2-1 beeps before a phase ends, a distinct tone and haptic when a new phase starts.
  const lastIndex = React.useRef(pos.index);
  const lastBeep = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (!running) return;
    if (pos.index !== lastIndex.current) {
      lastIndex.current = pos.index;
      if (pos.done) {
        if (sound) playSound("timer", true);
        haptic(HAPTIC.timerEnd);
      } else {
        if (sound) playSound(pos.phase?.kind === "work" ? "go" : "beep", true);
        haptic(pos.phase?.kind === "work" ? HAPTIC.success : HAPTIC.tick);
      }
    }
    const secLeft = Math.ceil(pos.remaining);
    if (
      !pos.phase?.countUp &&
      secLeft <= 3 &&
      secLeft >= 1 &&
      lastBeep.current !== secLeft + pos.index * 1000
    ) {
      lastBeep.current = secLeft + pos.index * 1000;
      if (sound) playSound("beep", true);
    }
  }, [pos.index, pos.done, pos.remaining, pos.phase, running, sound]);

  React.useEffect(() => {
    if (pos.done && t.startedAt && !t.finishedAt) t.finish();
  }, [pos.done, t]);

  if (!t.startedAt) {
    return (
      <div className="grid min-h-[60dvh] place-items-center text-center">
        <div>
          <p className="text-fg-2">No timer running.</p>
          <Button variant="primary" className="mt-4" onClick={() => router.push("/timer")}>
            Set up a timer
          </Button>
        </div>
      </div>
    );
  }

  const totalRounds = roundsTotal(t.config);
  const workElapsed = Math.max(0, Math.min(el, totalSeconds(phases)) - t.config.prepSec);

  const saveSession = async () => {
    const startedAt = t.startedAt! + t.config.prepSec * 1000;
    const endedAt = startedAt + workElapsed * 1000;
    const settings = await repos.settings.get();
    const id = uid();
    const rounds =
      t.config.mode === "amrap"
        ? t.tally
        : t.config.mode === "fortime"
          ? 0
          : Math.max(0, pos.done ? totalRounds : (pos.phase?.round ?? 1) - 1);
    const tally = rounds ? ` · ${rounds} rounds` : "";
    await repos.sessions.put({
      id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      name: t.config.name || MODE_LABELS[t.config.mode],
      kind: "interval",
      status: "completed",
      startedAt,
      endedAt,
      notes: `${MODE_LABELS[t.config.mode]}${tally}`,
      caloriesEst: Math.round(8 * (settings.weightKg ?? 75) * (workElapsed / 3600)),
    });
    await evaluateAchievements();
    t.reset();
    toast.success("Saved to your training log");
    router.replace(`/session?id=${id}`);
  };

  const exit = () => {
    t.reset();
    router.push("/timer");
  };

  const R = 140;
  const C = 2 * Math.PI * R;
  return (
    <div
      className={cn("fixed inset-0 z-[65] flex flex-col transition-colors duration-500", style.bg)}
      data-phase={pos.phase?.kind}
      data-testid="timer-run"
    >
      <header className="flex items-center justify-between px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <Button variant="ghost" size="icon" aria-label="Exit timer" onClick={exit}>
          <X />
        </Button>
        <p className="text-fg font-semibold">
          {t.config.name && t.config.name !== MODE_LABELS[t.config.mode]
            ? `${t.config.name} · ${MODE_LABELS[t.config.mode]}`
            : MODE_LABELS[t.config.mode]}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={sound ? "Mute beeps" : "Unmute beeps"}
          aria-pressed={!sound}
          onClick={() => setSound((s) => !s)}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </Button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p
          className={cn(
            "font-display text-3xl font-bold tracking-wide uppercase",
            finished || pos.phase?.kind === "work"
              ? "text-accent-ink"
              : pos.phase?.kind === "rest"
                ? "text-cyan-ink"
                : "text-fg-2",
          )}
          aria-live="assertive"
        >
          {finished ? "Done" : (pos.phase?.label ?? "")}
        </p>
        <div
          className="relative my-4 grid place-items-center"
          style={{ width: "min(78vw, 46dvh, 340px)", aspectRatio: "1" }}
        >
          <svg viewBox="0 0 320 320" className="absolute inset-0 size-full -rotate-90" aria-hidden>
            <circle
              cx="160"
              cy="160"
              r={R}
              stroke="var(--surface-3)"
              strokeWidth="14"
              fill="none"
            />
            <motion.circle
              cx="160"
              cy="160"
              r={R}
              stroke={style.ring}
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={C}
              animate={{ strokeDashoffset: finished || pos.phase?.countUp ? 0 : C * pos.progress }}
              transition={{ duration: 0.12, ease: "linear" }}
            />
          </svg>
          <p
            className="font-display tabular text-fg text-[min(22vw,13dvh,120px)] leading-none font-bold"
            role="timer"
            aria-label={
              finished
                ? `Total ${formatDuration(Math.round(workElapsed))}`
                : `${formatDuration(Math.ceil(pos.display))} ${pos.phase?.countUp ? "elapsed" : "remaining"}`
            }
          >
            {formatDuration(
              finished
                ? Math.round(workElapsed)
                : pos.phase?.countUp
                  ? Math.floor(pos.display)
                  : Math.ceil(pos.display),
            )}
          </p>
        </div>
        <div className="text-fg-2 flex items-center gap-6">
          {totalRounds ? (
            <p>
              <span className="font-display tabular text-fg text-3xl font-bold">
                {Math.max(1, pos.phase?.round ?? 1)}
              </span>{" "}
              / {totalRounds} rounds
            </p>
          ) : null}
          {t.config.mode === "amrap" ? (
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Remove a round"
                onClick={() => t.tap(-1)}
              >
                <Minus />
              </Button>
              <p>
                <span
                  className="font-display tabular text-fg text-3xl font-bold"
                  aria-live="polite"
                >
                  {t.tally}
                </span>{" "}
                rounds
              </p>
              <Button
                variant="primary"
                size="icon"
                aria-label="Add a round"
                onClick={() => {
                  t.tap(1);
                  haptic(HAPTIC.tap);
                }}
              >
                <Plus />
              </Button>
            </div>
          ) : null}
        </div>
        {pos.next && !finished ? (
          <p className="text-fg-2 mt-3">
            Next: <span className="text-fg font-semibold">{pos.next.label}</span> ·{" "}
            {formatDuration(pos.next.sec)}
          </p>
        ) : null}
        {finished ? (
          <p className="text-fg mt-3 text-lg">Nice work. Save it to count toward your week.</p>
        ) : null}
      </main>

      <footer className="flex items-center justify-center gap-4 px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        {finished ? (
          <>
            <Button variant="secondary" size="xl" onClick={exit}>
              Discard
            </Button>
            <Button
              variant="primary"
              size="xl"
              onClick={() => void saveSession()}
              data-testid="save-timer"
            >
              Save to log
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              size="icon"
              className="size-16 rounded-full"
              aria-label="Restart"
              onClick={() => t.start()}
            >
              <RotateCcw />
            </Button>
            {t.pausedAt ? (
              <Button
                variant="primary"
                size="icon"
                className="size-20 rounded-full [&_svg]:size-8"
                aria-label="Resume"
                onClick={t.resume}
              >
                <Play />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="icon"
                className="size-20 rounded-full [&_svg]:size-8"
                aria-label="Pause"
                onClick={t.pause}
              >
                <Pause />
              </Button>
            )}
            <Button
              variant="secondary"
              size="icon"
              className="size-16 rounded-full"
              aria-label="Finish now"
              onClick={t.finish}
            >
              <Flag />
            </Button>
          </>
        )}
      </footer>
    </div>
  );
}
