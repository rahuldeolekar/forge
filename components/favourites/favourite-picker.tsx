"use client";

import * as React from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { useFavouriteLists } from "@/lib/hooks/data";
import { Sheet } from "@/components/ui/overlays";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/inputs";
import { haptic, HAPTIC } from "@/lib/feedback";
import { cn } from "@/lib/utils";

export const LIST_EMOJI = ["⭐", "💪", "🔥", "🏋️", "🦵", "🏃", "🎯", "⚡", "🧘", "🏠"];
export const LIST_COLOURS = ["#C6FF3D", "#3DE0FF", "#FF8A3D", "#A98BFF", "#3DFFB4", "#FF5C8A"];

export function NewListForm({
  onCreated,
  compact,
}: {
  onCreated?: (id: string) => void;
  compact?: boolean;
}) {
  const [name, setName] = React.useState("");
  const [emoji, setEmoji] = React.useState(LIST_EMOJI[0]);
  const [colour, setColour] = React.useState(LIST_COLOURS[0]);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const l = await repos.favouriteLists.create({
      name: name.trim(),
      emoji,
      colour,
      exerciseIds: [],
    });
    setName("");
    onCreated?.(l.id);
  };
  return (
    <form
      onSubmit={create}
      className={cn("border-line-strong rounded-2xl border border-dashed p-3", compact && "p-2")}
    >
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New list, e.g. Leg day staples"
          aria-label="New list name"
          maxLength={60}
        />
        <Button
          type="submit"
          variant="primary"
          size="icon"
          aria-label="Create list"
          disabled={!name.trim()}
        >
          <Plus />
        </Button>
      </div>
      <div
        className="mt-2 flex flex-wrap items-center gap-1"
        role="radiogroup"
        aria-label="List emoji"
      >
        {LIST_EMOJI.map((em) => (
          <button
            key={em}
            type="button"
            role="radio"
            aria-checked={emoji === em}
            aria-label={`Emoji ${em}`}
            onClick={() => setEmoji(em)}
            className={cn(
              "grid size-9 place-items-center rounded-xl text-lg",
              emoji === em ? "bg-surface-3 ring-2 ring-[var(--accent-ink)]" : "hover:bg-surface-2",
            )}
          >
            {em}
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5" role="radiogroup" aria-label="List colour">
        {LIST_COLOURS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={colour === c}
            aria-label={`Colour ${c}`}
            onClick={() => setColour(c)}
            className={cn(
              "size-8 rounded-full border-2",
              colour === c ? "border-[var(--text)]" : "border-transparent",
            )}
            style={{ background: c }}
          />
        ))}
      </div>
    </form>
  );
}

/** Pick which favourite lists an exercise belongs to; create a list inline. */
export function FavouritePicker({
  exerciseId,
  exerciseName,
  open,
  onOpenChange,
}: {
  exerciseId: string;
  exerciseName: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const lists = useFavouriteLists();
  const toggle = async (id: string) => {
    const l = await repos.favouriteLists.get(id);
    if (!l) return;
    const has = l.exerciseIds.includes(exerciseId);
    await repos.favouriteLists.update(id, {
      exerciseIds: has
        ? l.exerciseIds.filter((x) => x !== exerciseId)
        : [...l.exerciseIds, exerciseId],
    });
    haptic(HAPTIC.tap);
    toast(has ? `Removed from ${l.name}` : `Added to ${l.emoji} ${l.name}`);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Favourite"
      description={`Save ${exerciseName} to a list`}
    >
      <ul className="mb-4 space-y-1">
        {(lists ?? []).map((l) => {
          const on = l.exerciseIds.includes(exerciseId);
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => toggle(l.id)}
                aria-pressed={on}
                className="hover:bg-surface-2 flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left"
              >
                <span
                  className="grid size-10 place-items-center rounded-xl text-xl"
                  style={{ background: `color-mix(in oklab, ${l.colour} 18%, transparent)` }}
                >
                  {l.emoji}
                </span>
                <span className="flex-1">
                  <span className="text-fg block font-semibold">{l.name}</span>
                  <span className="text-fg-2 text-sm">
                    {l.exerciseIds.length} exercise{l.exerciseIds.length === 1 ? "" : "s"}
                  </span>
                </span>
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-full border-2",
                    on ? "bg-accent text-accent-fg border-transparent" : "border-line-strong",
                  )}
                >
                  {on ? <Check className="size-4" /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <NewListForm onCreated={(id) => void toggle(id)} />
    </Sheet>
  );
}
