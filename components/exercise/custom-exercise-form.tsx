"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { slugify, uid } from "@/lib/id";
import { useExercises } from "@/lib/hooks/data";
import {
  CATEGORIES,
  EQUIPMENT,
  MOVEMENT_PATTERNS,
  MUSCLE_IDS,
  TRACKING_TYPES,
  exerciseSchema,
  type Exercise,
} from "@/lib/schemas";
import { MUSCLE_BY_ID } from "@/data/muscles";
import { EQUIPMENT_LABELS } from "@/data/equipment";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, PATTERN_LABELS } from "@/lib/library";
import { Button } from "@/components/ui/button";
import { Chip, Field, Input, NativeSelect, SwitchRow, Textarea } from "@/components/ui/inputs";
import { PageHeader, PageSkeleton } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { MuscleMini } from "@/components/body-map/body-map";

const TRACKING_LABELS: Record<(typeof TRACKING_TYPES)[number], string> = {
  weight_reps: "Weight × reps",
  reps: "Reps only",
  time: "Time (holds)",
  distance_time: "Distance + time",
  distance_weight: "Distance + load (carries, sleds)",
  calories: "Calories (machines)",
};

type Draft = Omit<Exercise, "id" | "createdAt" | "updatedAt">;

const EMPTY: Draft = {
  name: "",
  aliases: [],
  category: "strength",
  equipment: ["bodyweight"],
  primaryMuscles: [],
  secondaryMuscles: [],
  movementPattern: "push",
  mechanic: "compound",
  difficulty: 2,
  trackingType: "weight_reps",
  formCues: [],
  commonMistakes: [],
  setup: "",
  breathing: "",
  safetyNotes: "",
  substitutes: [],
  metValue: 5,
  isCustom: true,
};

function lines(s: string) {
  return s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}

function MultiChips<T extends string>({
  legend,
  options,
  value,
  onChange,
  label,
  max,
}: {
  legend: string;
  options: readonly T[];
  value: T[];
  onChange: (v: T[]) => void;
  label: (v: T) => string;
  max?: number;
}) {
  return (
    <fieldset>
      <legend className="text-fg-2 mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip
            key={o}
            active={value.includes(o)}
            onClick={() =>
              onChange(
                value.includes(o)
                  ? value.filter((x) => x !== o)
                  : max && value.length >= max
                    ? value
                    : [...value, o],
              )
            }
          >
            {label(o)}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function CustomExerciseForm() {
  const params = useSearchParams();
  const editId = params.get("edit");
  const router = useRouter();
  const { map, loading } = useExercises();
  const [d, setD] = React.useState<Draft>(EMPTY);
  const [cues, setCues] = React.useState("");
  const [mistakes, setMistakes] = React.useState("");
  const [errors, setErrors] = React.useState<string[]>([]);
  const [loadedFor, setLoadedFor] = React.useState<string | null>(null);
  const editing = editId && !loading && loadedFor !== editId ? map[editId] : undefined;
  if (editId && editing) {
    setLoadedFor(editId);
    setD(editing);
    setCues(editing.formCues.join("\n"));
    setMistakes(editing.commonMistakes.join("\n"));
  }

  if (editId && loading) return <PageSkeleton />;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const now = Date.now();
    const candidate = {
      ...d,
      name: d.name.trim(),
      formCues: lines(cues),
      commonMistakes: lines(mistakes),
      secondaryMuscles: d.secondaryMuscles.filter((m) => !d.primaryMuscles.includes(m)),
      id: editId ?? `custom-${slugify(d.name) || "exercise"}-${uid().slice(0, 6)}`,
      createdAt: editId ? (map[editId]?.createdAt ?? now) : now,
      updatedAt: now,
      isCustom: true,
      mediaUrl: d.mediaUrl?.trim() ? d.mediaUrl.trim() : undefined,
    };
    const parsed = exerciseSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => `${i.path.join(".") || "Exercise"}: ${i.message}`));
      return;
    }
    await repos.exercises.put(parsed.data);
    toast(editId ? "Exercise updated" : `${parsed.data.name} added to your library`);
    router.replace(`/exercise?id=${encodeURIComponent(parsed.data.id)}`);
  };

  return (
    <form onSubmit={save} noValidate>
      <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => router.back()}>
        <ArrowLeft /> Back
      </Button>
      <PageHeader
        title={editId ? "Edit exercise" : "New exercise"}
        subtitle="Custom exercises work everywhere: routines, workouts, history and the coach."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <Card className="space-y-5">
            <Field label="Name" htmlFor="ex-name">
              <Input
                id="ex-name"
                value={d.name}
                onChange={(e) => set("name", e.target.value)}
                required
                maxLength={80}
                placeholder="e.g. Seal row"
              />
            </Field>
            <Field label="Also known as" htmlFor="ex-alias" hint="Comma separated, helps search">
              <Input
                id="ex-alias"
                value={d.aliases.join(", ")}
                onChange={(e) =>
                  set(
                    "aliases",
                    e.target.value
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  )
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="ex-cat">
                <NativeSelect
                  id="ex-cat"
                  value={d.category}
                  onChange={(e) => set("category", e.target.value as Draft["category"])}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Tracking" htmlFor="ex-track">
                <NativeSelect
                  id="ex-track"
                  value={d.trackingType}
                  onChange={(e) => set("trackingType", e.target.value as Draft["trackingType"])}
                >
                  {TRACKING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TRACKING_LABELS[t]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Movement pattern" htmlFor="ex-pat">
                <NativeSelect
                  id="ex-pat"
                  value={d.movementPattern}
                  onChange={(e) =>
                    set("movementPattern", e.target.value as Draft["movementPattern"])
                  }
                >
                  {MOVEMENT_PATTERNS.map((p) => (
                    <option key={p} value={p}>
                      {PATTERN_LABELS[p]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Difficulty" htmlFor="ex-diff">
                <NativeSelect
                  id="ex-diff"
                  value={d.difficulty}
                  onChange={(e) => set("difficulty", Number(e.target.value) as 1 | 2 | 3)}
                >
                  {([1, 2, 3] as const).map((n) => (
                    <option key={n} value={n}>
                      {DIFFICULTY_LABELS[n]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Mechanic" htmlFor="ex-mech">
                <NativeSelect
                  id="ex-mech"
                  value={d.mechanic}
                  onChange={(e) => set("mechanic", e.target.value as Draft["mechanic"])}
                >
                  <option value="compound">Compound</option>
                  <option value="isolation">Isolation</option>
                </NativeSelect>
              </Field>
            </div>
            <SwitchRow
              id="ex-side"
              label="Logged per side"
              description="Single-arm or single-leg movements"
              checked={!!d.perSide}
              onCheckedChange={(v) => set("perSide", v)}
            />
          </Card>
          <Card className="space-y-5">
            <MultiChips
              legend="Primary muscles (1–3)"
              options={MUSCLE_IDS}
              value={d.primaryMuscles}
              onChange={(v) => set("primaryMuscles", v)}
              label={(m) => MUSCLE_BY_ID[m].name}
              max={3}
            />
            <MultiChips
              legend="Secondary muscles"
              options={MUSCLE_IDS.filter((m) => !d.primaryMuscles.includes(m))}
              value={d.secondaryMuscles}
              onChange={(v) => set("secondaryMuscles", v)}
              label={(m) => MUSCLE_BY_ID[m].name}
              max={6}
            />
            <MultiChips
              legend="Equipment"
              options={EQUIPMENT}
              value={d.equipment}
              onChange={(v) => set("equipment", v.length ? v : ["bodyweight"])}
              label={(q) => EQUIPMENT_LABELS[q]}
            />
          </Card>
          <Card className="space-y-5">
            <Field label="Setup" htmlFor="ex-setup">
              <Textarea
                id="ex-setup"
                value={d.setup}
                onChange={(e) => set("setup", e.target.value)}
                maxLength={600}
              />
            </Field>
            <Field label="Form cues" htmlFor="ex-cues" hint="One per line">
              <Textarea id="ex-cues" value={cues} onChange={(e) => setCues(e.target.value)} />
            </Field>
            <Field label="Common mistakes" htmlFor="ex-mis" hint="One per line">
              <Textarea
                id="ex-mis"
                value={mistakes}
                onChange={(e) => setMistakes(e.target.value)}
              />
            </Field>
            <Field
              label="Demo link (optional)"
              htmlFor="ex-media"
              hint="A video you have the right to link to"
            >
              <Input
                id="ex-media"
                type="url"
                inputMode="url"
                value={d.mediaUrl ?? ""}
                onChange={(e) => set("mediaUrl", e.target.value)}
                placeholder="https://"
              />
            </Field>
          </Card>
          {errors.length ? (
            <div role="alert" className="bg-danger-soft text-danger rounded-2xl p-4 text-sm">
              <p className="font-semibold">Check these fields</p>
              <ul className="mt-1 list-disc pl-5">
                {errors.map((er) => (
                  <li key={er}>{er}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full sm:w-auto"
            disabled={!d.name.trim() || !d.primaryMuscles.length}
          >
            {editId ? "Save changes" : "Add to library"}
          </Button>
        </div>
        <div className="lg:sticky lg:top-8 lg:self-start">
          <Card className="hero-glow">
            <MuscleMini
              primary={d.primaryMuscles}
              secondary={d.secondaryMuscles}
              className="mx-auto h-56"
            />
            <p className="text-fg-2 mt-3 text-center text-sm">
              {d.primaryMuscles.length ? "Live preview" : "Pick primary muscles to preview"}
            </p>
          </Card>
        </div>
      </div>
    </form>
  );
}
