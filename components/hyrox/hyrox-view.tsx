"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Flag,
  Flame,
  Lightbulb,
  Pencil,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useHyroxRace } from "@/lib/stores/hyrox-race";
import { useUI } from "@/lib/stores/ui";
import { usePrograms, useSettings } from "@/lib/hooks/data";
import {
  breakdown,
  compareSplits,
  DIVISION_OVERRIDES_KEY,
  EDITABLE_FIELDS,
  getDivision,
  HYROX,
  hyroxSuggestions,
  resolveDivision,
  stationSpec,
  weakestStation,
  type DivisionOverrides,
} from "@/lib/hyrox";
import { applyProgramTemplate } from "@/lib/programs";
import { formatDuration, relativeDays, formatDate } from "@/lib/calc/format";
import { primeAudio } from "@/lib/feedback";
import type { HyroxSimulation } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, NativeSelect, SwitchRow } from "@/components/ui/inputs";
import { Badge, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Dialog } from "@/components/ui/overlays";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";

const clock = (ms: number) => formatDuration(Math.round(ms / 1000));
const PARTS = [
  { key: "runMs", label: "Runs", colour: "var(--series-1)" },
  { key: "stationMs", label: "Stations", colour: "var(--series-2)" },
  { key: "roxzoneMs", label: "Roxzone", colour: "var(--series-3)" },
] as const;

function Delta({ ms, className }: { ms: number | null; className?: string }) {
  if (ms === null || Math.abs(ms) < 1000)
    return <span className={cn("text-fg-3", className)}>—</span>;
  const faster = ms < 0;
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5",
        faster ? "text-accent-ink" : "text-fg-2",
        className,
      )}
    >
      {faster ? (
        <ArrowDown className="size-3.5" aria-hidden />
      ) : (
        <ArrowUp className="size-3.5" aria-hidden />
      )}
      <span className="sr-only">{faster ? "faster by" : "slower by"} </span>
      {clock(Math.abs(ms))}
    </span>
  );
}

function DivisionEditor({
  open,
  onOpenChange,
  divisionId,
  overrides,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  divisionId: string;
  overrides: DivisionOverrides | undefined;
}) {
  const resolved = resolveDivision(divisionId, overrides);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [loadedFor, setLoadedFor] = React.useState<string | null>(null);
  const key = open ? `${divisionId}:${JSON.stringify(overrides?.[divisionId] ?? {})}` : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (key)
      setDraft(Object.fromEntries(EDITABLE_FIELDS.map((f) => [f.key, String(resolved[f.key])])));
  }
  const save = async () => {
    const standard = getDivision(divisionId);
    const patch: Record<string, number> = {};
    for (const f of EDITABLE_FIELDS) {
      const v = Number(draft[f.key]);
      if (Number.isFinite(v) && v > 0 && v !== standard[f.key]) patch[f.key] = v;
    }
    await repos.kv.set<DivisionOverrides>(DIVISION_OVERRIDES_KEY, {
      ...(overrides ?? {}),
      [divisionId]: patch,
    });
    toast.success("Division weights saved");
    onOpenChange(false);
  };
  const resetToStandard = async () => {
    const next = { ...(overrides ?? {}) };
    delete next[divisionId];
    await repos.kv.set(DIVISION_OVERRIDES_KEY, next);
    toast("Reset to the standard weights");
    onOpenChange(false);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit ${resolved.label}`}
      description="Match your event's standards. Changes apply to the race screen and station specs."
      footer={
        <>
          <Button variant="ghost" onClick={() => void resetToStandard()}>
            Reset
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {EDITABLE_FIELDS.map((f) => (
          <Field key={f.key} label={f.label} htmlFor={`div-${f.key}`}>
            <Input
              id={`div-${f.key}`}
              inputMode="decimal"
              value={draft[f.key] ?? ""}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
            />
          </Field>
        ))}
      </div>
    </Dialog>
  );
}

function ResultCard({
  sim,
  previous,
  onDelete,
}: {
  sim: HyroxSimulation;
  previous?: HyroxSimulation;
  onDelete: () => void;
}) {
  const openCoach = useUI((s) => s.openCoach);
  const b = breakdown(sim.splits);
  const deltas = compareSplits(sim.splits, previous?.splits);
  const weak = weakestStation(sim.splits);
  const suggestions = hyroxSuggestions(sim.splits);
  const total = b.runMs + b.stationMs + b.roxzoneMs || 1;

  return (
    <>
      <section className="card hero-glow p-5" aria-labelledby="result-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p id="result-title" className="text-fg-2 text-sm font-medium">
              {formatDate(sim.date, {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              · {getDivision(sim.division).label}
            </p>
            <p
              className="font-display tabular text-fg text-6xl leading-none font-bold"
              data-testid="hyrox-total"
            >
              {clock(sim.totalMs)}
            </p>
            {previous ? (
              <p className="text-fg-2 mt-2 flex items-center gap-1.5 text-sm">
                <Delta ms={sim.totalMs - previous.totalMs} className="font-semibold" /> vs your
                previous run ({clock(previous.totalMs)})
              </p>
            ) : (
              <p className="text-fg-2 mt-2 text-sm">
                Your first simulation: this is the baseline to beat.
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Delete this result" onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>

        <div className="mt-5">
          <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" aria-hidden>
            {PARTS.map((p) =>
              b[p.key] > 0 ? (
                <span
                  key={p.key}
                  style={{ width: `${(b[p.key] / total) * 100}%`, background: p.colour }}
                />
              ) : null,
            )}
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {PARTS.map((p) => (
              <div key={p.key}>
                <dt className="text-fg-2 flex items-center gap-1.5 text-xs font-medium tracking-wider uppercase">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: p.colour }}
                    aria-hidden
                  />
                  {p.label}
                </dt>
                <dd className="font-display tabular text-fg text-2xl font-bold">
                  {clock(b[p.key])}
                </dd>
                <dd className="text-fg-2 text-xs">{Math.round((b[p.key] / total) * 100)}%</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <SectionTitle
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              openCoach(
                "Look at my latest Hyrox simulation. What should I focus on for the next four weeks?",
              )
            }
          >
            <Sparkles /> Ask coach
          </Button>
        }
      >
        What to work on
      </SectionTitle>
      <ul className="grid gap-3 md:grid-cols-2" data-testid="hyrox-suggestions">
        {suggestions.map((s) => (
          <li key={s.title} className="card p-4">
            <p className="text-fg flex items-center gap-2 font-semibold">
              <Lightbulb className="text-accent-ink size-4" aria-hidden />
              {s.title}
            </p>
            <p className="text-fg-2 mt-1 text-sm">{s.body}</p>
          </li>
        ))}
      </ul>

      <SectionTitle>Splits</SectionTitle>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Race splits{previous ? " compared with your previous simulation" : ""}
          </caption>
          <thead className="text-fg-2 text-xs tracking-wider uppercase">
            <tr className="border-line border-b">
              <th scope="col" className="px-4 py-3 font-medium">
                Segment
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Time
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                vs previous
              </th>
            </tr>
          </thead>
          <tbody>
            {sim.splits.map((s, i) => {
              const isWeak = weak?.key === s.key;
              return (
                <tr
                  key={`${s.key}-${i}`}
                  className={cn(
                    "border-line border-b last:border-0",
                    s.kind === "roxzone" && "text-fg-2",
                  )}
                >
                  <th
                    scope="row"
                    className={cn(
                      "px-4 font-medium",
                      s.kind === "roxzone" ? "py-1.5 text-xs font-normal" : "text-fg py-2.5",
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      {s.kind === "run" ? (
                        <span className="size-2 rounded-full bg-[var(--series-1)]" aria-hidden />
                      ) : s.kind === "station" ? (
                        <span className="size-2 rounded-full bg-[var(--series-2)]" aria-hidden />
                      ) : (
                        <span className="size-2" aria-hidden />
                      )}
                      {s.label}
                      {isWeak ? <Badge tone="heat">Weakest</Badge> : null}
                    </span>
                  </th>
                  <td
                    className={cn(
                      "tabular px-4 text-right",
                      s.kind === "roxzone" ? "py-1.5 text-xs" : "text-fg py-2.5",
                    )}
                  >
                    {clock(s.ms)}
                  </td>
                  <td
                    className={cn(
                      "px-4 text-right",
                      s.kind === "roxzone" ? "py-1.5 text-xs" : "py-2.5",
                    )}
                  >
                    <Delta ms={deltas[i]} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sim.notes ? (
        <p className="text-fg-2 mt-3 text-sm">
          <span className="text-fg font-semibold">Notes:</span> {sim.notes}
        </p>
      ) : null}
    </>
  );
}

export function HyroxView() {
  const router = useRouter();
  const params = useSearchParams();
  const settings = useSettings();
  const programs = usePrograms();
  const race = useHyroxRace();
  const sims = useLiveQuery(
    async () => (await repos.hyroxSims.all()).sort((a, b) => b.date - a.date),
    [],
  );
  const overrides = useLiveQuery(() => repos.kv.get<DivisionOverrides>(DIVISION_OVERRIDES_KEY), []);
  const [includeRoxzone, setIncludeRoxzone] = React.useState(race.includeRoxzone);
  const [editing, setEditing] = React.useState(false);
  const [deleting, setDeleting] = React.useState<HyroxSimulation | null>(null);
  const [programConfirm, setProgramConfirm] = React.useState(false);
  const desktop = useMediaQuery("(min-width: 1024px)");

  const divisionId = getDivision(settings.hyroxDivision).id;
  const division = resolveDivision(divisionId, overrides);
  const edited = Object.keys(overrides?.[divisionId] ?? {}).length > 0;
  const selectedId = params.get("sim");
  const selectedIndex = Math.max(0, sims?.findIndex((s) => s.id === selectedId) ?? 0);
  const selected = sims?.[selectedIndex];
  const previous = sims?.[selectedIndex + 1];
  const hyroxProgram = programs?.find((p) => p.templateKey === "hyrox-12" && !p.deletedAt);

  const start = () => {
    primeAudio();
    race.start(divisionId, includeRoxzone);
    router.push("/hyrox/race");
  };

  const setup = (
    <Card>
      <CardHeader title="Race simulator" subtitle="One tap per segment" icon={<Flag />} />
      <div className="space-y-4">
        <Field label="Division" htmlFor="hyrox-division">
          <NativeSelect
            id="hyrox-division"
            value={divisionId}
            onChange={(e) => void repos.settings.update({ hyroxDivision: e.target.value })}
          >
            {HYROX.divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <SwitchRow
          id="hyrox-roxzone"
          label="Time Roxzone transitions"
          description="Off for gym sims with no transition area."
          checked={includeRoxzone}
          onCheckedChange={setIncludeRoxzone}
        />
        {race.startedAt ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => router.push("/hyrox/race")}
          >
            <Play /> Resume race
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={start}
            data-testid="start-race"
          >
            <Play /> Start race simulation
          </Button>
        )}
      </div>
    </Card>
  );

  const stations = (
    <Card>
      <CardHeader
        title="Stations"
        subtitle={`${division.label}${edited ? " · edited" : ""} · season ${HYROX.season}`}
        icon={<Flame />}
        action={
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </Button>
        }
      />
      <ol className="space-y-1">
        {HYROX.stations.map((st, i) => (
          <li key={st.key} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
            <span className="bg-surface-3 tabular text-fg grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold">
              {i + 1}
            </span>
            <Link href={`/exercise?id=${st.exerciseId}`} className="min-w-0 flex-1 hover:underline">
              <span className="text-fg block font-medium">{st.label}</span>
              <span className="text-fg-2 block text-sm">{stationSpec(st.key, division)}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-fg-3 mt-3 text-xs">
        Each station follows a {HYROX.runDistanceM / 1000} km run. Check your event&apos;s rulebook:
        standards can change between seasons.
      </p>
    </Card>
  );

  const program = (
    <Card>
      <CardHeader
        title="12-week Hyrox prep"
        subtitle="Strength, engine, stations, long run"
        icon={<CalendarRange />}
      />
      {hyroxProgram?.active ? (
        <>
          <p className="text-fg-2 text-sm">
            This program is running. Today&apos;s session is on Home.
          </p>
          <Button variant="secondary" className="mt-3 w-full" onClick={() => router.push("/train")}>
            View program
          </Button>
        </>
      ) : (
        <>
          <p className="text-fg-2 text-sm">
            Four sessions a week with lighter weeks 4 and 8 and a taper into race week.
          </p>
          <Button
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => setProgramConfirm(true)}
          >
            Start the program
          </Button>
        </>
      )}
    </Card>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Hyrox"
        subtitle="8 × 1 km runs, 8 stations. Simulate the race and find your weakest link."
      />
      {/* Paint the page in one go once results load, so cards don't jump as the result card arrives. */}
      {sims === undefined ? (
        <Skeleton className="h-[60dvh] rounded-3xl" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-0">
            {desktop ? null : <div className="mb-6">{setup}</div>}
            {sims === undefined ? null : selected ? (
              <ResultCard
                sim={selected}
                previous={previous}
                onDelete={() => setDeleting(selected)}
              />
            ) : (
              <Card className="hero-glow text-center">
                <Flag className="text-accent-ink mx-auto size-8" aria-hidden />
                <h2 className="text-fg mt-3 text-xl font-semibold">No simulations yet</h2>
                <p className="text-fg-2 mx-auto mt-1 max-w-md">
                  Run a full or partial simulation. Tap once as you finish each run, transition and
                  station, and Forge does the splits, comparisons and the weakest-station maths.
                </p>
              </Card>
            )}

            {sims && sims.length > 1 ? (
              <>
                <SectionTitle>History</SectionTitle>
                <ul className="card divide-line divide-y p-0">
                  {sims.map((s, i) => (
                    <li key={s.id}>
                      <Link
                        href={`/hyrox?sim=${s.id}`}
                        scroll={false}
                        aria-current={s.id === selected?.id ? "true" : undefined}
                        className={cn(
                          "hover:bg-surface-2 flex min-h-12 items-center justify-between gap-3 px-4 py-3",
                          s.id === selected?.id && "bg-surface-2",
                        )}
                      >
                        <span className="text-fg">
                          {relativeDays(s.date)}{" "}
                          <span className="text-fg-2 text-sm">
                            · {getDivision(s.division).label}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          <Delta
                            ms={sims[i + 1] ? s.totalMs - sims[i + 1].totalMs : null}
                            className="text-sm"
                          />
                          <span className="tabular text-fg font-semibold">{clock(s.totalMs)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <aside className="space-y-6">
            {desktop ? setup : null}
            {stations}
            {program}
          </aside>
        </div>
      )}

      <DivisionEditor
        open={editing}
        onOpenChange={setEditing}
        divisionId={divisionId}
        overrides={overrides}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this result?"
        description="The splits for this simulation will be removed."
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (deleting) {
            await repos.hyroxSims.remove(deleting.id);
            router.replace("/hyrox", { scroll: false });
          }
        }}
      />
      <ConfirmDialog
        open={programConfirm}
        onOpenChange={setProgramConfirm}
        title="Start Hyrox 12-Week Prep?"
        description="It schedules four sessions a week from this Monday and replaces your active program's schedule."
        confirmLabel="Start program"
        onConfirm={async () => {
          await applyProgramTemplate("hyrox-12");
          toast.success("Hyrox 12-Week Prep scheduled", {
            description: "Your first session is on Home.",
          });
        }}
      />
    </div>
  );
}
