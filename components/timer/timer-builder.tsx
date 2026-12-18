"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Play, Plus, Save, Trash2, X } from "lucide-react";
import { useTimer } from "@/lib/stores/timer";
import {
  buildPhases,
  DEFAULT_CONFIGS,
  MODE_HELP,
  MODE_LABELS,
  totalSeconds,
  type TimerConfig,
  type TimerMode,
} from "@/lib/timer";
import { formatDuration } from "@/lib/calc/format";
import { primeAudio } from "@/lib/feedback";
import { Stepper } from "@/components/workout/stepper";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Segmented } from "@/components/ui/inputs";
import { PageHeader, SectionTitle } from "@/components/ui/misc";

const MODES: TimerMode[] = ["emom", "amrap", "tabata", "fortime", "custom"];
const mmss = (v: number) => formatDuration(v);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-line flex items-center justify-between gap-4 border-t py-3 first:border-t-0">
      <span className="text-fg font-medium">{label}</span>
      {children}
    </div>
  );
}

export function TimerBuilder() {
  const router = useRouter();
  const stored = useTimer((s) => s.config);
  const saved = useTimer((s) => s.saved);
  const running = useTimer((s) => s.startedAt !== null && s.finishedAt === null);
  const [c, setC] = React.useState<TimerConfig>(stored);
  const phases = React.useMemo(() => buildPhases(c), [c]);
  const total = totalSeconds(phases) - c.prepSec;
  const patch = (p: Partial<TimerConfig>) => setC((x) => ({ ...x, ...p }));

  const start = () => {
    if (c.mode === "custom" && !c.intervals.some((i) => i.sec > 0)) {
      toast.error("Add at least one interval");
      return;
    }
    primeAudio();
    const st = useTimer.getState();
    st.setConfig(c);
    st.start();
    router.push("/timer/run");
  };

  return (
    <div>
      <PageHeader title="Interval timer" subtitle="EMOM, AMRAP, Tabata, For Time or your own." />
      {running ? (
        <button
          type="button"
          onClick={() => router.push("/timer/run")}
          className="bg-accent text-accent-fg mb-4 flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-semibold"
        >
          A timer is running — tap to return <Play className="size-5" aria-hidden />
        </button>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card min-w-0 p-4 sm:p-5" aria-label="Timer settings">
          <Segmented
            label="Timer type"
            value={c.mode}
            onChange={(m) => setC({ ...DEFAULT_CONFIGS[m], prepSec: c.prepSec })}
            options={MODES.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
            className="flex w-full [&_button]:px-1 sm:[&_button]:px-3"
            size="sm"
          />
          <p className="text-fg-2 mt-3 text-sm">{MODE_HELP[c.mode]}</p>
          <div className="mt-4">
            <Field label="Name" htmlFor="t-name">
              <Input
                id="t-name"
                value={c.name}
                maxLength={40}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </Field>
          </div>
          <div className="mt-3">
            {c.mode === "emom" ? (
              <>
                <Row label="Rounds">
                  <Stepper
                    size="md"
                    label="Rounds"
                    value={c.rounds}
                    onChange={(v) =>
                      patch({ rounds: v, name: c.workSec === 60 ? `EMOM ${v}` : c.name })
                    }
                    step={1}
                    min={1}
                    max={90}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
                <Row label="Every">
                  <Stepper
                    size="md"
                    label="Interval length"
                    value={c.workSec}
                    onChange={(v) => patch({ workSec: v })}
                    step={15}
                    min={15}
                    max={600}
                    format={mmss}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
              </>
            ) : c.mode === "tabata" ? (
              <>
                <Row label="Rounds">
                  <Stepper
                    size="md"
                    label="Rounds"
                    value={c.rounds}
                    onChange={(v) => patch({ rounds: v })}
                    step={1}
                    min={1}
                    max={40}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
                <Row label="Work">
                  <Stepper
                    size="md"
                    label="Work seconds"
                    value={c.workSec}
                    onChange={(v) => patch({ workSec: v })}
                    step={5}
                    min={5}
                    max={300}
                    format={mmss}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
                <Row label="Rest">
                  <Stepper
                    size="md"
                    label="Rest seconds"
                    value={c.restSec}
                    onChange={(v) => patch({ restSec: v })}
                    step={5}
                    min={0}
                    max={300}
                    format={mmss}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
              </>
            ) : c.mode === "amrap" ? (
              <Row label="Duration">
                <Stepper
                  size="md"
                  label="AMRAP duration"
                  value={c.capSec}
                  onChange={(v) => patch({ capSec: v, name: `AMRAP ${Math.round(v / 60)}` })}
                  step={60}
                  min={60}
                  max={7200}
                  format={mmss}
                  decimals={0}
                  inputMode="numeric"
                />
              </Row>
            ) : c.mode === "fortime" ? (
              <Row label="Time cap">
                <Stepper
                  size="md"
                  label="Time cap (0 for none)"
                  value={c.capSec}
                  onChange={(v) => patch({ capSec: v })}
                  step={60}
                  min={0}
                  max={7200}
                  format={(v) => (v ? mmss(v) : "None")}
                  decimals={0}
                  inputMode="numeric"
                />
              </Row>
            ) : (
              <>
                <Row label="Rounds">
                  <Stepper
                    size="md"
                    label="Rounds"
                    value={c.rounds}
                    onChange={(v) => patch({ rounds: v })}
                    step={1}
                    min={1}
                    max={50}
                    decimals={0}
                    inputMode="numeric"
                  />
                </Row>
                <ol className="mt-2 space-y-2" aria-label="Intervals in one round">
                  {c.intervals.map((iv, i) => (
                    <li
                      key={i}
                      className="border-line bg-surface-2 grid grid-cols-[1fr_auto] gap-2 rounded-2xl border p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center"
                    >
                      <label className="sr-only" htmlFor={`iv-${i}`}>
                        Interval {i + 1} name
                      </label>
                      <Input
                        id={`iv-${i}`}
                        value={iv.label}
                        maxLength={30}
                        onChange={(e) =>
                          patch({
                            intervals: c.intervals.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove interval ${i + 1}`}
                        className="sm:order-last"
                        onClick={() => patch({ intervals: c.intervals.filter((_, j) => j !== i) })}
                      >
                        <X />
                      </Button>
                      <label className="sr-only" htmlFor={`ivk-${i}`}>
                        Interval {i + 1} type
                      </label>
                      <NativeSelect
                        id={`ivk-${i}`}
                        value={iv.kind}
                        onChange={(e) =>
                          patch({
                            intervals: c.intervals.map((x, j) =>
                              j === i ? { ...x, kind: e.target.value as "work" | "rest" } : x,
                            ),
                          })
                        }
                        className="w-28"
                      >
                        <option value="work">Work</option>
                        <option value="rest">Rest</option>
                      </NativeSelect>
                      <Stepper
                        size="md"
                        label={`Interval ${i + 1} length`}
                        value={iv.sec}
                        onChange={(v) =>
                          patch({
                            intervals: c.intervals.map((x, j) => (j === i ? { ...x, sec: v } : x)),
                          })
                        }
                        step={15}
                        min={5}
                        max={3600}
                        format={mmss}
                        decimals={0}
                        inputMode="numeric"
                      />
                    </li>
                  ))}
                </ol>
                <Button
                  variant="outline"
                  className="mt-2"
                  onClick={() =>
                    patch({
                      intervals: [
                        ...c.intervals,
                        { label: `Interval ${c.intervals.length + 1}`, sec: 60, kind: "work" },
                      ],
                    })
                  }
                >
                  <Plus /> Add interval
                </Button>
              </>
            )}
            <Row label="Countdown">
              <Stepper
                size="md"
                label="Get-ready countdown"
                value={c.prepSec}
                onChange={(v) => patch({ prepSec: v })}
                step={5}
                min={0}
                max={60}
                format={(v) => (v ? `${v}s` : "Off")}
                decimals={0}
                inputMode="numeric"
              />
            </Row>
          </div>
        </section>
        <aside className="space-y-4">
          <section className="card hero-glow p-5" aria-label="Summary">
            <p className="text-accent-ink text-sm font-medium">{MODE_LABELS[c.mode]}</p>
            <p className="font-display tabular text-fg text-5xl font-bold">
              {c.mode === "fortime" && !c.capSec ? "Open" : mmss(total)}
            </p>
            <p className="text-fg-2">
              {c.mode === "fortime"
                ? c.capSec
                  ? "time cap"
                  : "no time cap"
                : `${phases.filter((p) => p.kind !== "prep").length} intervals`}
            </p>
            <Button
              variant="primary"
              size="lg"
              className="mt-4 w-full"
              onClick={start}
              data-testid="start-timer"
            >
              <Play /> Start
            </Button>
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => {
                useTimer.getState().save(c);
                toast.success(`Saved “${c.name}”`);
              }}
            >
              <Save /> Save timer
            </Button>
          </section>
          {saved.length ? (
            <section aria-labelledby="saved-title">
              <SectionTitle id="saved-title">Saved</SectionTitle>
              <ul className="space-y-2">
                {saved.map((t) => (
                  <li
                    key={t.name}
                    className="border-line bg-surface-1 flex items-center gap-2 rounded-2xl border p-2 pl-4"
                  >
                    <button
                      type="button"
                      className="min-h-10 flex-1 text-left"
                      onClick={() => setC(t)}
                    >
                      <span className="text-fg block font-semibold">{t.name}</span>
                      <span className="text-fg-2 text-sm">
                        {MODE_LABELS[t.mode]} · {mmss(totalSeconds(buildPhases(t)) - t.prepSec)}
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${t.name}`}
                      onClick={() => useTimer.getState().removeSaved(t.name)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
