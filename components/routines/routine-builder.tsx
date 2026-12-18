"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  ChevronDown,
  Copy,
  GripVertical,
  Link2,
  Play,
  Plus,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { duplicateRoutine } from "@/lib/programs";
import { estimateRoutineSeconds } from "@/lib/calc/duration";
import { DAY_SHORT, formatDuration } from "@/lib/calc/format";
import { displayWeight, toKg } from "@/lib/calc/units";
import { usesDistance, usesReps, usesTime, usesWeight } from "@/lib/workout/engine";
import type { Exercise, Routine, RoutineBlock, RoutineItem } from "@/lib/schemas";
import { haptic, HAPTIC } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Chip, Field, Input, NativeSelect, Textarea } from "@/components/ui/inputs";
import { EmptyState, PageSkeleton } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlays";
import { MuscleThumb } from "@/components/body-map/body-map";
import { ExercisePicker } from "@/components/exercise/exercise-picker";
import { Stepper } from "@/components/workout/stepper";
import { LIST_COLOURS } from "@/components/favourites/favourite-picker";
import { cn } from "@/lib/utils";

const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

function itemSummary(it: RoutineItem, e: Exercise | undefined, units: "kg" | "lb") {
  if (!e) return "";
  const parts = [`${it.sets} ×`];
  if (usesReps(e))
    parts.push(it.repMin === it.repMax ? `${it.repMax}` : `${it.repMin}–${it.repMax}`);
  if (usesTime(e) && it.durationSec && !usesDistance(e)) parts.push(formatDuration(it.durationSec));
  if (usesDistance(e) && it.distanceM) parts.push(`${it.distanceM} m`);
  if (usesWeight(e) && it.targetWeightKg)
    parts.push(`@ ${displayWeight(it.targetWeightKg, units)} ${units}`);
  if (it.targetRpe) parts.push(`RPE ${it.targetRpe}`);
  if (it.perSide) parts.push("/ side");
  return `${parts.join(" ")} · rest ${formatDuration(it.restSec)}`;
}

function ItemEditor({
  it,
  e,
  units,
  onChange,
  onRemove,
}: {
  it: RoutineItem;
  e: Exercise;
  units: "kg" | "lb";
  onChange: (p: Partial<RoutineItem>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="bg-surface-1 mt-3 space-y-3 rounded-2xl p-3">
      <Stepper
        size="md"
        label="Sets"
        unit="sets"
        value={it.sets}
        step={1}
        min={1}
        max={20}
        decimals={0}
        onChange={(v) => onChange({ sets: v })}
      />
      {usesReps(e) ? (
        <div className="grid grid-cols-2 gap-2">
          <Stepper
            size="md"
            label="Min reps"
            unit="min reps"
            value={it.repMin}
            step={1}
            min={1}
            max={100}
            decimals={0}
            onChange={(v) => onChange({ repMin: v, repMax: Math.max(v, it.repMax) })}
          />
          <Stepper
            size="md"
            label="Max reps"
            unit="max reps"
            value={it.repMax}
            step={1}
            min={1}
            max={100}
            decimals={0}
            onChange={(v) => onChange({ repMax: v, repMin: Math.min(v, it.repMin) })}
          />
        </div>
      ) : null}
      {usesWeight(e) ? (
        <Stepper
          size="md"
          label="Target weight"
          unit={`${units} (0 = use last)`}
          value={displayWeight(it.targetWeightKg ?? 0, units)}
          step={units === "kg" ? 2.5 : 5}
          max={600}
          onChange={(v) => onChange({ targetWeightKg: v > 0 ? toKg(v, units) : undefined })}
        />
      ) : null}
      {usesTime(e) && !usesDistance(e) ? (
        <Stepper
          size="md"
          label="Duration"
          unit="min:sec"
          value={it.durationSec ?? 30}
          step={5}
          min={5}
          max={7200}
          decimals={0}
          format={(v) => formatDuration(v)}
          onChange={(v) => onChange({ durationSec: v })}
        />
      ) : null}
      {usesDistance(e) ? (
        <Stepper
          size="md"
          label="Distance"
          unit="metres"
          value={it.distanceM ?? 0}
          step={e.trackingType === "distance_weight" ? 10 : 100}
          max={100000}
          decimals={0}
          onChange={(v) => onChange({ distanceM: v })}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Rest" htmlFor={`rest-${it.id}`}>
          <NativeSelect
            id={`rest-${it.id}`}
            value={it.restSec}
            onChange={(ev) => onChange({ restSec: Number(ev.target.value) })}
          >
            {[...new Set([...REST_OPTIONS, it.restSec])]
              .sort((a, b) => a - b)
              .map((r) => (
                <option key={r} value={r}>
                  {r ? formatDuration(r) : "None"}
                </option>
              ))}
          </NativeSelect>
        </Field>
        <Field label="Target RPE" htmlFor={`rpe-${it.id}`}>
          <NativeSelect
            id={`rpe-${it.id}`}
            value={it.targetRpe ?? ""}
            onChange={(ev) =>
              onChange({ targetRpe: ev.target.value ? Number(ev.target.value) : undefined })
            }
          >
            <option value="">—</option>
            {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Input
        value={it.notes ?? ""}
        onChange={(ev) => onChange({ notes: ev.target.value || undefined })}
        placeholder="Notes, e.g. pause at the bottom"
        aria-label="Exercise notes"
        maxLength={500}
      />
      <Button size="sm" variant="danger" onClick={onRemove}>
        <Trash2 /> Remove exercise
      </Button>
    </div>
  );
}

function SortableBlock({
  block,
  index,
  count,
  exercises,
  units,
  onChange,
  onRemoveItem,
  onLink,
  onUnlink,
  onRemoveBlock,
}: {
  block: RoutineBlock;
  index: number;
  count: number;
  exercises: Record<string, Exercise>;
  units: "kg" | "lb";
  onChange: (itemId: string, p: Partial<RoutineItem>) => void;
  onRemoveItem: (itemId: string) => void;
  onLink: () => void;
  onUnlink: () => void;
  onRemoveBlock: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  });
  const [open, setOpen] = React.useState<string | null>(null);
  const grouped = block.type !== "single";
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition ?? "transform 260ms cubic-bezier(0.22, 1.2, 0.36, 1)",
      }}
      className={cn(
        "card p-3",
        isDragging && "z-10 scale-[1.02] shadow-2xl ring-2 ring-[var(--accent-ink)]",
        grouped && "border-l-4 border-l-[var(--cyan)]",
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-fg-3 hover:bg-surface-2 grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl active:cursor-grabbing"
          aria-label={`Reorder block ${index + 1}. Use space then arrow keys.`}
        >
          <GripVertical className="size-5" />
        </button>
        <p className="text-fg-3 flex-1 text-xs font-bold tracking-wider uppercase">
          {grouped ? (
            <span className="text-cyan-ink">
              {block.type === "superset"
                ? "Superset"
                : `Circuit · ${block.rounds ?? block.items[0]?.sets} rounds`}
            </span>
          ) : (
            `#${index + 1}`
          )}
        </p>
        {index < count - 1 ? (
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onLink}
            aria-label="Link with the next exercise as a superset"
          >
            <Link2 />
          </Button>
        ) : null}
        {grouped ? (
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onUnlink}
            aria-label="Split this group into single exercises"
          >
            <Unlink />
          </Button>
        ) : null}
        <Button size="icon-sm" variant="ghost" onClick={onRemoveBlock} aria-label="Delete block">
          <Trash2 />
        </Button>
      </div>
      <ul className="mt-1 space-y-1">
        {block.items.map((it) => {
          const e = exercises[it.exerciseId];
          const isOpen = open === it.id;
          return (
            <li key={it.id} className="rounded-2xl">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : it.id)}
                aria-expanded={isOpen}
                className="hover:bg-surface-2 flex min-h-14 w-full items-center gap-3 rounded-2xl px-1 text-left"
              >
                <span className="bg-surface-2 size-11 shrink-0 overflow-hidden rounded-xl">
                  {e ? <MuscleThumb primary={e.primaryMuscles} className="size-full" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-fg block truncate font-semibold">
                    {e?.name ?? "Missing exercise"}
                  </span>
                  <span className="text-fg-2 block truncate text-sm">
                    {itemSummary(it, e, units)}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "text-fg-3 size-5 shrink-0 transition-transform",
                    isOpen && "rotate-180",
                  )}
                  aria-hidden
                />
              </button>
              {isOpen && e ? (
                <ItemEditor
                  it={it}
                  e={e}
                  units={units}
                  onChange={(p) => onChange(it.id, p)}
                  onRemove={() => onRemoveItem(it.id)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export function RoutineBuilder() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const router = useRouter();
  const stored = useLiveQuery(
    () => (id ? repos.routines.get(id) : Promise.resolve(undefined)),
    [id],
  );
  const { map, loading } = useExercises();
  const settings = useSettings();
  const start = useStartWorkout();
  const [r, setR] = React.useState<Routine | null>(null);
  const [picker, setPicker] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [saved, setSaved] = React.useState(true);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  if (stored && (!r || r.id !== stored.id)) setR(stored);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (stored === undefined || loading) return <PageSkeleton />;
  if (!stored || !r)
    return (
      <EmptyState
        icon="list"
        title="Routine not found"
        action={<Button onClick={() => router.push("/train")}>Back to Train</Button>}
      />
    );

  const update = (next: Routine) => {
    setR(next);
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await repos.routines.put(next);
      setSaved(true);
    }, 350);
  };
  const setBlocks = (blocks: RoutineBlock[]) => update({ ...r, blocks });

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = r.blocks.findIndex((b) => b.id === e.active.id);
    const to = r.blocks.findIndex((b) => b.id === e.over!.id);
    setBlocks(arrayMove(r.blocks, from, to));
    haptic(HAPTIC.tap);
  };

  const withUndo = (label: string, next: RoutineBlock[]) => {
    const prev = r.blocks;
    setBlocks(next);
    toast(label, { action: { label: "Undo", onClick: () => update({ ...r, blocks: prev }) } });
  };

  const addExercises = (ids: string[]) => {
    const blocks: RoutineBlock[] = ids.map((exId, k) => {
      const e = map[exId];
      const reps = e ? usesReps(e) : true;
      const first = r.blocks.length === 0 && k === 0;
      return {
        id: uid(),
        type: "single",
        items: [
          {
            id: uid(),
            exerciseId: exId,
            sets: 3,
            repMin: reps ? (e?.mechanic === "compound" ? 6 : 10) : 0,
            repMax: reps ? (e?.mechanic === "compound" ? 10 : 15) : 0,
            restSec:
              first || e?.mechanic === "compound"
                ? settings.restCompoundSec
                : settings.restIsolationSec,
            durationSec: e?.trackingType === "time" ? 45 : undefined,
            distanceM:
              e && usesDistance(e) ? (e.trackingType === "distance_weight" ? 50 : 400) : undefined,
            perSide: e?.perSide,
          },
        ],
      };
    });
    setBlocks([...r.blocks, ...blocks]);
  };

  const minutes = Math.round(estimateRoutineSeconds(r.blocks) / 60);
  const exCount = r.blocks.reduce((a, b) => a + b.items.length, 0);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => router.push("/train")}>
          <ArrowLeft /> Train
        </Button>
        <p className="text-fg-3 text-sm" aria-live="polite">
          {saved ? "Saved" : "Saving…"}
        </p>
      </div>

      <div className="card mb-5 space-y-4 p-5">
        <label className="sr-only" htmlFor="routine-name">
          Routine name
        </label>
        <input
          id="routine-name"
          value={r.name}
          onChange={(e) => update({ ...r, name: e.target.value })}
          onFocus={(e) => params.get("new") && e.target.select()}
          className="font-display text-fg focus-visible:bg-surface-2 placeholder:text-fg-3 w-full rounded-xl bg-transparent text-4xl font-bold uppercase outline-none"
          maxLength={80}
          placeholder="Routine name"
        />
        <Textarea
          value={r.description}
          onChange={(e) => update({ ...r, description: e.target.value })}
          placeholder="What's this session for? (optional)"
          aria-label="Description"
          className="min-h-16"
          maxLength={500}
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1.5" role="radiogroup" aria-label="Colour">
            {LIST_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={r.colour === c}
                aria-label={`Colour ${c}`}
                onClick={() => update({ ...r, colour: c })}
                className={cn(
                  "size-8 rounded-full border-2",
                  r.colour === c ? "border-[var(--text)]" : "border-transparent",
                )}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
        <fieldset>
          <legend className="text-fg-2 mb-1.5 text-sm font-medium">Scheduled days</legend>
          <div className="flex flex-wrap gap-1.5">
            {DAY_SHORT.map((d, i) => (
              <Chip
                key={d}
                active={r.scheduledDays.includes(i)}
                className="h-10 w-12 justify-center px-0"
                onClick={() =>
                  update({
                    ...r,
                    scheduledDays: r.scheduledDays.includes(i)
                      ? r.scheduledDays.filter((x) => x !== i)
                      : [...r.scheduledDays, i].sort(),
                  })
                }
              >
                {d}
              </Chip>
            ))}
          </div>
        </fieldset>
        <p className="text-fg-2 text-sm">
          {exCount} exercise{exCount === 1 ? "" : "s"} · about {minutes} min
        </p>
      </div>

      {r.blocks.length ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          onDragStart={() => haptic(HAPTIC.tick)}
        >
          <SortableContext items={r.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2" aria-label="Exercises in this routine">
              {r.blocks.map((b, i) => (
                <SortableBlock
                  key={b.id}
                  block={b}
                  index={i}
                  count={r.blocks.length}
                  exercises={map}
                  units={settings.units}
                  onChange={(itemId, p) =>
                    setBlocks(
                      r.blocks.map((x) =>
                        x.id === b.id
                          ? {
                              ...x,
                              items: x.items.map((it) => (it.id === itemId ? { ...it, ...p } : it)),
                            }
                          : x,
                      ),
                    )
                  }
                  onRemoveItem={(itemId) => {
                    const items = b.items.filter((it) => it.id !== itemId);
                    const next = items.length
                      ? r.blocks.map((x) =>
                          x.id === b.id
                            ? {
                                ...x,
                                items,
                                type: items.length === 1 ? ("single" as const) : x.type,
                              }
                            : x,
                        )
                      : r.blocks.filter((x) => x.id !== b.id);
                    withUndo(
                      `${map[b.items.find((it) => it.id === itemId)?.exerciseId ?? ""]?.name ?? "Exercise"} removed`,
                      next,
                    );
                  }}
                  onLink={() => {
                    const nextBlock = r.blocks[i + 1];
                    const items = [...b.items, ...nextBlock.items];
                    const merged: RoutineBlock = {
                      ...b,
                      type: items.length >= 3 ? "circuit" : "superset",
                      rounds: items.length >= 3 ? Math.max(...items.map((x) => x.sets)) : undefined,
                      items,
                    };
                    setBlocks([...r.blocks.slice(0, i), merged, ...r.blocks.slice(i + 2)]);
                    haptic(HAPTIC.select);
                  }}
                  onUnlink={() => {
                    const singles: RoutineBlock[] = b.items.map((it) => ({
                      id: uid(),
                      type: "single",
                      items: [it],
                    }));
                    setBlocks([...r.blocks.slice(0, i), ...singles, ...r.blocks.slice(i + 1)]);
                  }}
                  onRemoveBlock={() =>
                    withUndo(
                      "Block removed",
                      r.blocks.filter((x) => x.id !== b.id),
                    )
                  }
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="card">
          <EmptyState
            icon="list"
            title="Add your first exercise"
            body="Search the library or pull from a favourites list."
          />
        </div>
      )}

      <Button
        size="lg"
        variant="outline"
        className="mt-3 w-full border-dashed"
        onClick={() => setPicker(true)}
        data-testid="add-exercises"
      >
        <Plus /> Add exercises
      </Button>
      <p className="text-fg-3 mt-2 text-center text-xs">
        Drag the handle to reorder · link icon makes a superset (3+ becomes a circuit)
      </p>

      <div className="mt-6 grid gap-2 sm:grid-cols-3">
        <Button
          variant="primary"
          size="lg"
          disabled={!exCount}
          onClick={async () => {
            await repos.routines.put(r);
            start({ routineId: r.id });
          }}
        >
          <Play /> Start
        </Button>
        <Button
          size="lg"
          onClick={async () => {
            await repos.routines.put(r);
            const c = await duplicateRoutine(r);
            router.push(`/routine?id=${c.id}`);
            toast("Duplicated");
          }}
        >
          <Copy /> Duplicate
        </Button>
        <Button size="lg" variant="danger" onClick={() => setConfirmDelete(true)}>
          <Trash2 /> Delete
        </Button>
      </div>

      <ExercisePicker
        open={picker}
        onOpenChange={setPicker}
        multi
        onPick={addExercises}
        title="Add exercises"
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${r.name}?`}
        description="Past workouts stay in your history."
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          await repos.routines.remove(r.id);
          router.push("/train");
          toast(`${r.name} deleted`, {
            action: { label: "Undo", onClick: () => void repos.routines.restore(r.id) },
          });
        }}
      />
    </div>
  );
}
