"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Camera, ImagePlus, Lock, Trash2 } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useSettings } from "@/lib/hooks/data";
import { displayWeight, toKg } from "@/lib/calc/units";
import { isoDate, formatDate } from "@/lib/calc/format";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/inputs";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/misc";
import { WeightChart } from "@/components/charts/simple-charts";
import type { BodyMetric } from "@/lib/schemas";

const MEASURES = [
  { key: "chest", label: "Chest" },
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "arm", label: "Arm" },
  { key: "thigh", label: "Thigh" },
] as const;
type MeasureKey = (typeof MEASURES)[number]["key"];

/** Downscale a photo before storing it so IndexedDB stays small. */
async function shrink(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error("Couldn't read that image"))),
      "image/jpeg",
      0.85,
    ),
  );
}

function usePhotoUrl(id?: string) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!id) return;
    let u: string | null = null;
    let alive = true;
    void repos.photos.get(id).then((b) => {
      if (!alive || !b) return;
      u = URL.createObjectURL(b);
      setUrl(u);
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return id ? url : null;
}

function LogForm({ autoFocus }: { autoFocus: boolean }) {
  const settings = useSettings();
  const [date, setDate] = React.useState(() => isoDate());
  const [weight, setWeight] = React.useState("");
  const [fat, setFat] = React.useState("");
  const [m, setM] = React.useState<Partial<Record<MeasureKey, string>>>({});
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const unit = settings.units;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weight);
    const f = Number(fat);
    const measurements = Object.fromEntries(
      Object.entries(m)
        .filter(([, v]) => v && Number(v) > 0)
        .map(([k, v]) => [k, Number(v)]),
    );
    if (!weight && !fat && !Object.keys(measurements).length && !photo) {
      toast.error("Add a weight, a measurement or a photo first");
      return;
    }
    if (weight && (!(w > 0) || toKg(w, unit) < 20 || toKg(w, unit) > 400)) {
      toast.error("That weight looks off — check the number and units");
      return;
    }
    setBusy(true);
    try {
      const photoBlobId = photo ? await repos.photos.put(await shrink(photo)) : undefined;
      const existing = (await repos.bodyMetrics.all()).find((x) => x.date === date);
      const patch: Partial<BodyMetric> = {
        ...(weight ? { weightKg: Math.round(toKg(w, unit) * 100) / 100 } : {}),
        ...(fat && f > 0 ? { bodyFatPct: f } : {}),
        ...(Object.keys(measurements).length
          ? { measurements: { ...existing?.measurements, ...measurements } }
          : {}),
        ...(photoBlobId ? { photoBlobId } : {}),
      };
      if (existing) await repos.bodyMetrics.update(existing.id, patch);
      else await repos.bodyMetrics.create({ date, ...patch });
      toast.success("Saved");
      setWeight("");
      setFat("");
      setM({});
      setPhoto(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="card space-y-4 p-5" aria-labelledby="log-title">
      <h2
        id="log-title"
        className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
      >
        Log
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Date" htmlFor="bm-date">
            <Input
              id="bm-date"
              type="date"
              value={date}
              max={isoDate()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
        </div>
        <Field label={`Weight (${unit})`} htmlFor="bm-weight">
          <Input
            id="bm-weight"
            inputMode="decimal"
            type="number"
            step="0.1"
            min="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            autoFocus={autoFocus}
            placeholder={unit === "kg" ? "80.0" : "176.0"}
            data-testid="weight-input"
          />
        </Field>
        <Field label="Body fat (%)" htmlFor="bm-fat" hint="Optional">
          <Input
            id="bm-fat"
            inputMode="decimal"
            type="number"
            step="0.1"
            min="0"
            max="70"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
          />
        </Field>
      </div>
      <details className="group">
        <summary className="text-fg-2 hover:text-fg flex min-h-10 cursor-pointer list-none items-center text-sm font-semibold [&::-webkit-details-marker]:hidden">
          + Measurements (cm)
        </summary>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {MEASURES.map((x) => (
            <Field key={x.key} label={x.label} htmlFor={`bm-${x.key}`}>
              <Input
                id={`bm-${x.key}`}
                inputMode="decimal"
                type="number"
                step="0.5"
                min="0"
                value={m[x.key] ?? ""}
                onChange={(e) => setM((c) => ({ ...c, [x.key]: e.target.value }))}
              />
            </Field>
          ))}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <label className="border-line-strong text-fg hover:bg-surface-2 inline-flex h-12 cursor-pointer items-center gap-2 rounded-2xl border px-4 text-[15px] font-medium focus-within:outline focus-within:outline-2 focus-within:outline-[var(--accent-ink)]">
          <Camera className="size-[18px]" aria-hidden />
          {photo ? "Photo ready" : "Add photo"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
        </label>
        <Button type="submit" variant="primary" disabled={busy} data-testid="save-body">
          Save
        </Button>
      </div>
      <p className="text-fg-3 flex items-center gap-1.5 text-xs">
        <Lock className="size-3.5" aria-hidden /> Photos never leave this device: they aren&apos;t
        synced, exported or shared with the coach.
      </p>
    </form>
  );
}

function CompareSlider({ before, after }: { before: BodyMetric; after: BodyMetric }) {
  const a = usePhotoUrl(before.photoBlobId);
  const b = usePhotoUrl(after.photoBlobId);
  const [pos, setPos] = React.useState(50);
  if (!a || !b) return <div className="bg-surface-2 aspect-[3/4] animate-pulse rounded-2xl" />;
  return (
    <div>
      {/* Decorative overlay; the range input below is the accessible control. */}
      <div className="bg-surface-2 relative aspect-[3/4] overflow-hidden rounded-2xl select-none">
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL */}
        <img
          src={b}
          alt={`Progress photo from ${after.date}`}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL */}
          <img
            src={a}
            alt={`Progress photo from ${before.date}`}
            className="size-full object-cover"
          />
        </div>
        <div
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
          style={{ left: `${pos}%` }}
          aria-hidden
        />
        <span className="absolute top-2 left-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-semibold text-white">
          {before.date}
        </span>
        <span className="absolute top-2 right-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-semibold text-white">
          {after.date}
        </span>
      </div>
      <label htmlFor="compare" className="sr-only">
        Compare photos
      </label>
      <input
        id="compare"
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        className="mt-3 w-full accent-[var(--accent)]"
      />
    </div>
  );
}

function Thumb({ metric, onDelete }: { metric: BodyMetric; onDelete: () => void }) {
  const url = usePhotoUrl(metric.photoBlobId);
  return (
    <li className="relative">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob URL
        <img
          src={url}
          alt={`Progress photo from ${metric.date}`}
          className="aspect-[3/4] w-full rounded-xl object-cover"
        />
      ) : (
        <div className="bg-surface-2 aspect-[3/4] rounded-xl" />
      )}
      <span className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-semibold text-white">
        {metric.date}
      </span>
      <button
        type="button"
        onClick={onDelete}
        className="absolute top-1 right-1 grid size-9 place-items-center rounded-lg bg-black/60 text-white"
        aria-label={`Delete photo from ${metric.date}`}
      >
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}

export function BodyView() {
  const settings = useSettings();
  const params = useSearchParams();
  const metrics = useLiveQuery(
    async () => (await repos.bodyMetrics.all()).sort((a, b) => a.date.localeCompare(b.date)),
    [],
  );
  const unit = settings.units;
  const weights = (metrics ?? []).filter((m) => m.weightKg);
  const withPhotos = (metrics ?? []).filter((m) => m.photoBlobId);
  const withMeasures = (metrics ?? [])
    .filter((m) => m.measurements && Object.keys(m.measurements).length)
    .slice()
    .reverse();
  const latest = weights.at(-1);

  const deletePhoto = async (m: BodyMetric) => {
    if (!m.photoBlobId) return;
    await repos.photos.remove(m.photoBlobId);
    await repos.bodyMetrics.update(m.id, { photoBlobId: undefined });
    toast("Photo deleted");
  };

  return (
    <div>
      <PageHeader title="Body" subtitle="Weight, measurements and progress photos." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <section className="card p-5" aria-labelledby="trend-title">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2
                id="trend-title"
                className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
              >
                Weight trend
              </h2>
              {latest ? (
                <p className="font-display tabular text-fg text-2xl font-bold">
                  {displayWeight(latest.weightKg!, unit)} {unit}
                </p>
              ) : null}
            </div>
            {weights.length >= 2 ? (
              <WeightChart
                points={weights.map((w) => ({
                  date: new Date(`${w.date}T12:00:00`).getTime(),
                  value: displayWeight(w.weightKg!, unit),
                }))}
                unit={unit}
                height={240}
              />
            ) : (
              <EmptyState
                icon="chart"
                title="Two weigh-ins make a trend"
                body="Weigh in a few mornings a week, same time, before breakfast. The 7-day average smooths out water swings."
                className="py-6"
              />
            )}
          </section>
          {withMeasures.length ? (
            <section className="card overflow-x-auto p-5" aria-labelledby="m-title">
              <h2
                id="m-title"
                className="text-fg-2 mb-3 text-[13px] font-semibold tracking-[0.12em] uppercase"
              >
                Measurements (cm)
              </h2>
              <table className="w-full text-sm">
                <thead className="text-fg-2 text-left">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Date
                    </th>
                    {MEASURES.map((x) => (
                      <th key={x.key} scope="col" className="py-2 pr-3 font-medium">
                        {x.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular">
                  {withMeasures.slice(0, 12).map((r) => (
                    <tr key={r.id} className="border-line border-t">
                      <th scope="row" className="text-fg py-2 pr-3 font-medium whitespace-nowrap">
                        {formatDate(new Date(`${r.date}T12:00:00`), {
                          day: "numeric",
                          month: "short",
                          year: "2-digit",
                        })}
                      </th>
                      {MEASURES.map((x) => (
                        <td key={x.key} className="text-fg py-2 pr-3">
                          {r.measurements?.[x.key] !== undefined
                            ? Number(r.measurements[x.key]!.toFixed(1))
                            : "–"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
          <section aria-labelledby="photos-title">
            <SectionTitle id="photos-title">Progress photos</SectionTitle>
            {withPhotos.length >= 2 ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="card p-4">
                  <CompareSlider before={withPhotos[0]} after={withPhotos[withPhotos.length - 1]} />
                </div>
                <ul className="grid grid-cols-3 gap-2 self-start">
                  {withPhotos
                    .slice()
                    .reverse()
                    .map((m) => (
                      <Thumb key={m.id} metric={m} onDelete={() => void deletePhoto(m)} />
                    ))}
                </ul>
              </div>
            ) : withPhotos.length === 1 ? (
              <ul className="grid max-w-xs grid-cols-2 gap-2">
                <Thumb metric={withPhotos[0]} onDelete={() => void deletePhoto(withPhotos[0])} />
              </ul>
            ) : (
              <EmptyState
                icon="image"
                title="Photos show what the scale can't"
                body="Add one every few weeks in the same light and pose, then drag the slider to compare."
                className="py-6"
                action={
                  <span className="text-fg-2 inline-flex items-center gap-1.5 text-sm">
                    <ImagePlus className="size-4" aria-hidden /> Use “Add photo” when you log
                  </span>
                }
              />
            )}
          </section>
        </div>
        <div className="order-first lg:sticky lg:top-6 lg:order-none lg:self-start">
          <LogForm autoFocus={params.get("log") === "1"} />
        </div>
      </div>
    </div>
  );
}
