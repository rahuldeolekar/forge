/** Interval timer engine. Phases are derived from elapsed time, so a reload or a locked phone never drifts. */

export type TimerMode = "emom" | "amrap" | "tabata" | "fortime" | "custom";

export interface CustomInterval {
  label: string;
  sec: number;
  kind: "work" | "rest";
}

export interface TimerConfig {
  mode: TimerMode;
  name: string;
  /** EMOM / Tabata / custom: number of rounds. */
  rounds: number;
  /** EMOM: interval length (60 = every minute). Tabata: work seconds. */
  workSec: number;
  /** Tabata rest seconds. */
  restSec: number;
  /** AMRAP duration, or For Time cap (0 = no cap). */
  capSec: number;
  /** Custom: one round's intervals. */
  intervals: CustomInterval[];
  prepSec: number;
}

export interface Phase {
  kind: "prep" | "work" | "rest";
  label: string;
  sec: number;
  round: number;
  /** For Time counts up. */
  countUp?: boolean;
}

export const MODE_LABELS: Record<TimerMode, string> = {
  emom: "EMOM",
  amrap: "AMRAP",
  tabata: "Tabata",
  fortime: "For Time",
  custom: "Custom",
};
export const MODE_HELP: Record<TimerMode, string> = {
  emom: "Every minute on the minute: start a set at the top of each interval, rest for what's left.",
  amrap: "As many rounds as possible before the clock runs out. Tap to count rounds.",
  tabata: "8 rounds of 20 seconds all-out, 10 seconds rest. Four minutes that feel like forty.",
  fortime: "Finish the work as fast as you can. The clock counts up; optional time cap.",
  custom: "Build your own work and rest intervals, repeated for a number of rounds.",
};

export const DEFAULT_CONFIGS: Record<TimerMode, TimerConfig> = {
  emom: {
    mode: "emom",
    name: "EMOM 12",
    rounds: 12,
    workSec: 60,
    restSec: 0,
    capSec: 0,
    intervals: [],
    prepSec: 10,
  },
  amrap: {
    mode: "amrap",
    name: "AMRAP 15",
    rounds: 1,
    workSec: 0,
    restSec: 0,
    capSec: 15 * 60,
    intervals: [],
    prepSec: 10,
  },
  tabata: {
    mode: "tabata",
    name: "Tabata",
    rounds: 8,
    workSec: 20,
    restSec: 10,
    capSec: 0,
    intervals: [],
    prepSec: 10,
  },
  fortime: {
    mode: "fortime",
    name: "For Time",
    rounds: 1,
    workSec: 0,
    restSec: 0,
    capSec: 20 * 60,
    intervals: [],
    prepSec: 10,
  },
  custom: {
    mode: "custom",
    name: "Hyrox stations",
    rounds: 4,
    workSec: 0,
    restSec: 0,
    capSec: 0,
    prepSec: 10,
    intervals: [
      { label: "Run 1 km", sec: 300, kind: "work" },
      { label: "Wall balls", sec: 120, kind: "work" },
      { label: "Rest", sec: 90, kind: "rest" },
    ],
  },
};

export function buildPhases(c: TimerConfig): Phase[] {
  const out: Phase[] = [];
  if (c.prepSec > 0) out.push({ kind: "prep", label: "Get ready", sec: c.prepSec, round: 0 });
  switch (c.mode) {
    case "emom":
      for (let r = 1; r <= c.rounds; r++)
        out.push({
          kind: "work",
          label: c.workSec === 60 ? `Minute ${r}` : `Interval ${r}`,
          sec: c.workSec,
          round: r,
        });
      break;
    case "tabata":
      for (let r = 1; r <= c.rounds; r++) {
        out.push({ kind: "work", label: "Work", sec: c.workSec, round: r });
        if (c.restSec > 0 && r < c.rounds)
          out.push({ kind: "rest", label: "Rest", sec: c.restSec, round: r });
      }
      break;
    case "amrap":
      out.push({ kind: "work", label: "AMRAP", sec: c.capSec, round: 1 });
      break;
    case "fortime":
      out.push({
        kind: "work",
        label: "For time",
        sec: c.capSec > 0 ? c.capSec : 99 * 3600,
        round: 1,
        countUp: true,
      });
      break;
    case "custom":
      for (let r = 1; r <= c.rounds; r++) {
        c.intervals.forEach((iv, i) => {
          // Skip a trailing rest on the very last round.
          if (r === c.rounds && i === c.intervals.length - 1 && iv.kind === "rest") return;
          if (iv.sec > 0)
            out.push({
              kind: iv.kind,
              label: iv.label || (iv.kind === "rest" ? "Rest" : "Work"),
              sec: iv.sec,
              round: r,
            });
        });
      }
      break;
  }
  return out;
}

export function totalSeconds(phases: Phase[]): number {
  return phases.reduce((t, p) => t + p.sec, 0);
}

export interface TimerPosition {
  index: number;
  phase: Phase | undefined;
  /** Seconds remaining in the phase (or elapsed, for count-up phases). */
  display: number;
  remaining: number;
  progress: number;
  done: boolean;
  next?: Phase;
}

export function positionAt(phases: Phase[], elapsedSec: number): TimerPosition {
  let t = Math.max(0, elapsedSec);
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (t < p.sec) {
      const remaining = p.sec - t;
      return {
        index: i,
        phase: p,
        display: p.countUp ? t : remaining,
        remaining,
        progress: t / p.sec,
        done: false,
        next: phases[i + 1],
      };
    }
    t -= p.sec;
  }
  const last = phases[phases.length - 1];
  return {
    index: phases.length,
    phase: last,
    display: last?.countUp ? last.sec : 0,
    remaining: 0,
    progress: 1,
    done: true,
  };
}

export function roundsTotal(c: TimerConfig): number {
  return c.mode === "amrap" || c.mode === "fortime" ? 0 : c.rounds;
}
