"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { ArrowRight, HeartPulse } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { logCardio } from "@/lib/cardio-log";
import { estimatedMaxHr, formatPace, heartRateZones, pacePerUnit, speedKmh, zoneFor } from "@/lib/calc/cardio";
import { formatDuration, relativeDays } from "@/lib/calc/format";
import { kmToMi } from "@/lib/calc/units";
import { Button } from "@/components/ui/button";
import { Chip, Field, Input, Textarea } from "@/components/ui/inputs";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const ACTIVITIES = ["easy-run", "tempo-run", "interval-run", "long-run", "hill-repeats", "walk", "incline-walk", "outdoor-cycle", "stationary-bike", "rowing", "ski-erg", "swimming"];
const ZONE_COLOURS = ["var(--heat-0)", "var(--cyan)", "var(--accent)", "var(--heat-1)", "var(--heat-3)"];

function localInputValue(t: number) {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Five heart-rate zones from max HR, with the logged average highlighted. */
export function HrZones({ maxHr, hr, estimated }: { maxHr: number; hr?: number; estimated: boolean }) {
  const zones = heartRateZones(maxHr);
  const current = hr ? zoneFor(hr, maxHr) : null;
  return (
    <div>
      <ol className="space-y-1.5" aria-label={`Heart-rate zones for a max heart rate of ${maxHr}`}>
        {zones.slice().reverse().map((z) => {
          const active = current?.zone === z.zone;
          return (
            <li key={z.zone} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm", active ? "bg-surface-3 ring-1 ring-[var(--accent-ink)]" : "")} aria-current={active ? "true" : undefined}>
              <span className="h-6 w-1.5 rounded-full" style={{ background: ZONE_COLOURS[z.zone - 1] }} aria-hidden />
              <span className="w-14 font-semibold text-fg">Zone {z.zone}</span>
              <span className="flex-1 text-fg-2">{z.name}</span>
              <span className="tabular text-fg">{z.min}–{z.max}</span>
              {active ? <span className="text-xs font-semibold text-accent-ink">You</span> : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs text-fg-3">
        Max HR {maxHr} bpm{estimated ? " (estimated from your age)" : ""}. <Link href="/settings#training" className="underline">Change in Settings</Link>
      </p>
    </div>
  );
}

export function CardioView() {
  const router = useRouter();
  const settings = useSettings();
  const { map } = useExercises();
  const [activity, setActivity] = React.useState("easy-run");
  const [start, setStart] = React.useState(() => localInputValue(Date.now() - 45 * 60_000));
  const [dist, setDist] = React.useState("");
  const [h, setH] = React.useState("");
  const [m, setM] = React.useState("");
  const [s, setS] = React.useState("");
  const [hr, setHr] = React.useState("");
  const [kcal, setKcal] = React.useState("");
  const [route, setRoute] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const recent = useLiveQuery(async () => (await repos.sessions.completed()).filter((x) => x.kind === "cardio").sort((a, b) => b.startedAt - a.startedAt).slice(0, 6), []);
  const [now] = React.useState(() => Date.now());

  const unit = settings.distanceUnit;
  const durationSec = (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
  const distanceM = Number(dist) > 0 ? Number(dist) * (unit === "mi" ? 1609.344 : 1000) : 0;
  const pace = distanceM && durationSec ? pacePerUnit(distanceM, durationSec, unit) : null;
  const speed = distanceM && durationSec ? speedKmh(distanceM, durationSec) : null;
  const age = settings.birthYear ? new Date(now).getFullYear() - settings.birthYear : undefined;
  const maxHr = settings.maxHr ?? (age ? estimatedMaxHr(age) : 190);
  const ex = map[activity];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (durationSec < 60) {
      toast.error("Add how long it took (at least a minute)");
      return;
    }
    const hrN = Number(hr);
    if (hr && (hrN < 30 || hrN > 250)) {
      toast.error("Average heart rate should be between 30 and 250 bpm");
      return;
    }
    setBusy(true);
    try {
      const res = await logCardio({
        exerciseId: activity,
        name: ex?.name ?? "Cardio",
        startedAt: new Date(start).getTime(),
        durationSec,
        distanceM: distanceM || undefined,
        heartRateAvg: hr ? hrN : undefined,
        calories: Number(kcal) > 0 ? Number(kcal) : undefined,
        routeNotes: route,
      });
      router.push(`/summary?id=${res.session.id}${res.achievements.length ? `&badges=${res.achievements.map((a) => a.key).join(",")}` : ""}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
      setBusy(false);
    }
  };

  const numberCls = "text-center tabular";
  return (
    <div>
      <PageHeader title="Log cardio" subtitle="Runs, rides, rows and swims — with pace and heart-rate zones." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form onSubmit={save} className="card space-y-5 p-5" aria-label="Log a cardio session">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-fg-2">Activity</legend>
            <div className="flex flex-wrap gap-2">
              {ACTIVITIES.filter((id) => map[id]).map((id) => (
                <Chip key={id} active={activity === id} onClick={() => setActivity(id)}>{map[id].name.replace(" (RowErg)", "")}</Chip>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Started" htmlFor="c-start">
              <Input id="c-start" type="datetime-local" value={start} max={localInputValue(now)} onChange={(e) => setStart(e.target.value)} required />
            </Field>
            <Field label={`Distance (${unit})`} htmlFor="c-dist" hint={activity === "swimming" ? "e.g. 1.5 for 1500 m" : undefined}>
              <Input id="c-dist" type="number" inputMode="decimal" step="0.01" min="0" value={dist} onChange={(e) => setDist(e.target.value)} placeholder="5.0" data-testid="cardio-distance" />
            </Field>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-fg">Duration</legend>
            <div className="grid grid-cols-3 gap-2">
              {([["h", h, setH, "Hours"], ["m", m, setM, "Minutes"], ["s", s, setS, "Seconds"]] as const).map(([k, v, set, label]) => (
                <div key={k}>
                  <label htmlFor={`c-${k}`} className="sr-only">{label}</label>
                  <div className="relative">
                    <Input id={`c-${k}`} type="number" inputMode="numeric" min="0" max={k === "h" ? 24 : 59} value={v} onChange={(e) => set(e.target.value)} className={numberCls} placeholder="0" data-testid={`cardio-${k}`} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-fg-3" aria-hidden>{k}</span>
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Average heart rate (bpm)" htmlFor="c-hr" hint="Optional">
              <Input id="c-hr" type="number" inputMode="numeric" min="30" max="250" value={hr} onChange={(e) => setHr(e.target.value)} />
            </Field>
            <Field label="Calories (kcal)" htmlFor="c-kcal" hint="Optional — estimated if blank">
              <Input id="c-kcal" type="number" inputMode="numeric" min="0" value={kcal} onChange={(e) => setKcal(e.target.value)} />
            </Field>
          </div>
          <Field label="Route or notes" htmlFor="c-route" hint="Optional">
            <Textarea id="c-route" value={route} onChange={(e) => setRoute(e.target.value)} maxLength={1000} rows={2} placeholder="Canal loop, felt easy" />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto" disabled={busy} data-testid="save-cardio">Save activity</Button>
        </form>

        <div className="space-y-4">
          <section className="card p-5" aria-live="polite" aria-label="Pace and speed">
            <dl className="grid grid-cols-3 gap-2">
              <div><dt className="text-xs font-semibold uppercase tracking-[0.1em] text-fg-2">Pace</dt><dd className="font-display text-2xl font-bold tabular text-fg">{pace ? formatPace(pace, unit).replace(` /${unit}`, "") : "–"}<span className="text-sm text-fg-2"> /{unit}</span></dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-[0.1em] text-fg-2">Speed</dt><dd className="font-display text-2xl font-bold tabular text-fg">{speed ? (unit === "mi" ? kmToMi(speed) : speed).toFixed(1) : "–"}<span className="text-sm text-fg-2"> {unit === "mi" ? "mph" : "km/h"}</span></dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-[0.1em] text-fg-2">Time</dt><dd className="font-display text-2xl font-bold tabular text-fg">{durationSec ? formatDuration(durationSec) : "–"}</dd></div>
            </dl>
          </section>
          <section className="card p-5" aria-labelledby="zones-title">
            <h2 id="zones-title" className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-fg-2"><HeartPulse className="size-4 text-accent-ink" aria-hidden /> Heart-rate zones</h2>
            <HrZones maxHr={maxHr} hr={Number(hr) || undefined} estimated={!settings.maxHr} />
          </section>
        </div>
      </div>

      {recent?.length ? (
        <section aria-labelledby="recent-cardio" className="mt-6">
          <SectionTitle id="recent-cardio">Recent</SectionTitle>
          <ul className="card divide-y divide-line overflow-hidden">
            {recent.map((r) => (
              <li key={r.id}>
                <Link href={`/session?id=${r.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                  <span><span className="block font-semibold text-fg">{r.name}</span><span className="text-sm text-fg-2">{relativeDays(r.startedAt, now)} · {formatDuration(Math.round(((r.endedAt ?? r.startedAt) - r.startedAt) / 1000))}</span></span>
                  <ArrowRight className="size-4 text-fg-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
