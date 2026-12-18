"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { ChevronRight, Undo2, X } from "lucide-react";
import { useHyroxRace } from "@/lib/stores/hyrox-race";
import {
  breakdown,
  DIVISION_OVERRIDES_KEY,
  resolveDivision,
  segmentsFor,
  splitsFromMarks,
  stationSpec,
  type DivisionOverrides,
  type HyroxSegment,
  HYROX,
} from "@/lib/hyrox";
import { formatDuration } from "@/lib/calc/format";
import { haptic, HAPTIC, playSound } from "@/lib/feedback";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { repos } from "@/lib/db/repos";
import { evaluateAchievements } from "@/lib/achievements";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/inputs";
import { ConfirmDialog } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";

const clock = (ms: number) => formatDuration(Math.floor(Math.max(0, ms) / 1000));

const KIND_STYLE: Record<HyroxSegment["kind"], { bg: string; eyebrow: string; button: string }> = {
  run: {
    bg: "bg-[color-mix(in_oklab,var(--cyan),var(--bg)_86%)]",
    eyebrow: "text-cyan-ink",
    button: "bg-cyan text-[#06151A]",
  },
  station: {
    bg: "bg-[color-mix(in_oklab,var(--accent),var(--bg)_84%)]",
    eyebrow: "text-accent-ink",
    button: "bg-accent text-accent-fg",
  },
  roxzone: { bg: "bg-surface-1", eyebrow: "text-fg-2", button: "bg-fg text-bg" },
};

function describe(
  seg: HyroxSegment | undefined,
  divisionId: string,
  overrides: DivisionOverrides | undefined,
) {
  if (!seg) return "";
  if (seg.kind === "run") return `${HYROX.runDistanceM / 1000} km`;
  if (seg.kind === "roxzone") return "Transition";
  return stationSpec(seg.stationKey!, resolveDivision(divisionId, overrides));
}

function eyebrowFor(seg: HyroxSegment, segments: HyroxSegment[]) {
  if (seg.kind === "roxzone") return "Roxzone";
  const n = segments.filter((s) => s.kind === seg.kind && s.index <= seg.index).length;
  return `${seg.kind === "run" ? "Run" : "Station"} ${n} of 8`;
}

/** Full-screen race simulator: one big tap per segment, splits survive reloads. */
export function RaceView() {
  const router = useRouter();
  const race = useHyroxRace();
  const overrides = useLiveQuery(() => repos.kv.get<DivisionOverrides>(DIVISION_OVERRIDES_KEY), []);
  const segments = React.useMemo(() => segmentsFor(race.includeRoxzone), [race.includeRoxzone]);
  const [now, setNow] = React.useState(() => Date.now());
  const [notes, setNotes] = React.useState("");
  const [quit, setQuit] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const done = race.marks.length >= segments.length;
  const running = !!race.startedAt && !done;
  useWakeLock(running);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  if (!race.startedAt) {
    return (
      <div className="grid min-h-[60dvh] place-items-center text-center">
        <div>
          <p className="text-fg-2">No race in progress.</p>
          <Button variant="primary" className="mt-4" onClick={() => router.push("/hyrox")}>
            Set up a simulation
          </Button>
        </div>
      </div>
    );
  }

  const startedAt = race.startedAt;
  const lastMark = race.marks[race.marks.length - 1] ?? startedAt;
  const current = segments[race.marks.length];
  const upNext = segments[race.marks.length + 1];
  const totalMs = (done ? lastMark : now) - startedAt;
  const segMs = now - lastMark;
  const style = KIND_STYLE[current?.kind ?? "station"];

  const tap = () => {
    // Guard against an accidental double tap.
    if (Date.now() - lastMark < 1500 && race.marks.length > 0) return;
    race.next();
    const finished = race.marks.length + 1 >= segments.length;
    haptic(finished ? HAPTIC.pr : HAPTIC.success);
    playSound(finished ? "timer" : "beep");
    setNow(Date.now());
  };

  const save = async () => {
    setSaving(true);
    const splits = splitsFromMarks(segments, startedAt, race.marks);
    const total = splits.reduce((a, s) => a + s.ms, 0);
    const sim = await repos.hyroxSims.create({
      date: startedAt,
      division: race.division,
      splits,
      totalMs: total,
      notes: notes.trim() || undefined,
    });
    const settings = await repos.settings.get();
    await repos.sessions.create({
      name: "Hyrox simulation",
      kind: "hyrox",
      status: "completed",
      startedAt,
      endedAt: startedAt + total,
      notes: `Hyrox simulation · 8 rounds${notes.trim() ? ` · ${notes.trim()}` : ""}`,
      caloriesEst: Math.round(10 * (settings.weightKg ?? 75) * (total / 3_600_000)),
    });
    await evaluateAchievements();
    race.reset();
    toast.success("Race saved", { description: `Finish time ${clock(total)}` });
    router.replace(`/hyrox?sim=${sim.id}`);
  };

  if (done) {
    const splits = splitsFromMarks(segments, startedAt, race.marks);
    const b = breakdown(splits);
    return (
      <div className="bg-bg fixed inset-0 z-[65] overflow-y-auto" data-testid="race-finished">
        <div className="mx-auto max-w-lg px-5 pt-[max(24px,env(safe-area-inset-top))] pb-10">
          <p className="text-accent-ink text-sm font-semibold tracking-[0.12em] uppercase">
            Finished
          </p>
          <h1 className="font-display tabular text-fg text-6xl font-bold">{clock(totalMs)}</h1>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[
              ["Runs", b.runMs],
              ["Stations", b.stationMs],
              ["Roxzone", b.roxzoneMs],
            ].map(([l, v]) => (
              <div key={l} className="card p-3">
                <dt className="text-fg-2 text-xs tracking-wider uppercase">{l}</dt>
                <dd className="font-display tabular text-fg text-2xl font-bold">
                  {clock(v as number)}
                </dd>
              </div>
            ))}
          </dl>
          <ol className="card divide-line mt-4 divide-y p-0">
            {splits.map((s) => (
              <li
                key={s.key}
                className={cn(
                  "flex items-center justify-between px-4 py-2.5",
                  s.kind === "roxzone" ? "text-fg-2 text-sm" : "text-fg",
                )}
              >
                <span>{s.label}</span>
                <span className="tabular">{clock(s.ms)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4">
            <Field label="Notes (optional)" htmlFor="race-notes">
              <Textarea
                id="race-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How did it feel? Anything to change next time?"
                rows={3}
              />
            </Field>
          </div>
          <div className="mt-6 flex gap-3">
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setQuit(true)}>
              Discard
            </Button>
            <Button
              variant="primary"
              size="lg"
              className="flex-1"
              onClick={() => void save()}
              disabled={saving}
              data-testid="save-race"
            >
              Save result
            </Button>
          </div>
          <Button variant="ghost" className="mt-2 w-full" onClick={race.undo}>
            <Undo2 /> Undo last split
          </Button>
        </div>
        <ConfirmDialog
          open={quit}
          onOpenChange={setQuit}
          title="Discard this race?"
          description="The splits will be lost."
          confirmLabel="Discard"
          danger
          onConfirm={() => {
            race.reset();
            router.push("/hyrox");
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={cn("fixed inset-0 z-[65] flex flex-col transition-colors duration-500", style.bg)}
      data-testid="race-run"
      data-kind={current?.kind}
    >
      <header className="flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))]">
        <Button variant="ghost" size="icon" aria-label="Stop race" onClick={() => setQuit(true)}>
          <X />
        </Button>
        <div className="text-center">
          <p className="text-fg-2 text-xs font-medium tracking-wider uppercase">Total</p>
          <p
            className="font-display tabular text-fg text-3xl font-bold"
            role="timer"
            aria-label={`Total time ${clock(totalMs)}`}
          >
            {clock(totalMs)}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Undo last split"
          onClick={race.undo}
          disabled={race.marks.length === 0}
        >
          <Undo2 />
        </Button>
      </header>

      <div className="mx-4 mt-3 flex gap-[2px]" aria-hidden>
        {segments.map((s, i) => (
          <span
            key={s.key}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i < race.marks.length
                ? "bg-fg"
                : i === race.marks.length
                  ? "bg-fg-2"
                  : "bg-surface-3",
              s.kind === "roxzone" && "max-w-2",
            )}
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {current ? `${eyebrowFor(current, segments)}: ${current.label}` : ""}
      </p>

      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        {current ? (
          <>
            <p className={cn("text-sm font-semibold tracking-[0.14em] uppercase", style.eyebrow)}>
              {eyebrowFor(current, segments)}
            </p>
            <h1
              className="font-display text-fg mt-1 text-5xl leading-none font-bold uppercase md:text-6xl"
              data-testid="race-segment"
            >
              {current.label}
            </h1>
            <p className="text-fg-2 mt-2 text-lg">{describe(current, race.division, overrides)}</p>
            <p className="font-display tabular text-fg mt-6 text-[min(24vw,15dvh,128px)] leading-none font-bold">
              {clock(segMs)}
            </p>
          </>
        ) : null}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        {upNext ? (
          <p className="text-fg-2 mb-3 text-center text-sm">
            Up next: <span className="text-fg font-semibold">{upNext.label}</span> ·{" "}
            {describe(upNext, race.division, overrides)}
          </p>
        ) : (
          <p className="text-fg-2 mb-3 text-center text-sm">Last one. Empty the tank.</p>
        )}
        <button
          type="button"
          autoFocus
          onClick={tap}
          data-testid="race-next"
          className={cn(
            "font-display flex h-[26dvh] min-h-28 w-full items-center justify-center gap-2 rounded-[28px] text-3xl font-bold uppercase transition-transform active:scale-[0.98]",
            style.button,
          )}
        >
          {upNext ? (
            <>
              Done · next <ChevronRight className="size-8" aria-hidden />
            </>
          ) : (
            "Finish"
          )}
        </button>
      </footer>
      <ConfirmDialog
        open={quit}
        onOpenChange={setQuit}
        title="Stop this race?"
        description="Your splits so far will be discarded."
        confirmLabel="Stop race"
        danger
        onConfirm={() => {
          race.reset();
          router.push("/hyrox");
        }}
      />
    </div>
  );
}
