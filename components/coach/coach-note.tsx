"use client";

import * as React from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { aiAvailable, streamCoach } from "@/lib/ai/client";
import { buildCoachContext } from "@/lib/ai/context";
import { ruleBasedNote } from "@/lib/ai/rules";
import { startOfWeek } from "@/lib/calc/volume";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";

interface Note {
  text: string;
  source: "ai" | "rules";
  at: number;
}

/** Weekly "Coach's note", cached per week and regenerable. */
export function CoachNote() {
  const settings = useSettings();
  const { list } = useExercises();
  const [note, setNote] = React.useState<Note | null | undefined>(undefined);
  const [busy, setBusy] = React.useState(false);
  const [now] = React.useState(() => Date.now());
  const key = `coach-note:${startOfWeek(now, settings.weekStartsOn)}`;

  const generate = React.useCallback(async () => {
    setBusy(true);
    try {
      const ctx = await buildCoachContext();
      let text = "";
      let source: Note["source"] = "rules";
      if (await aiAvailable()) {
        try {
          await streamCoach({
            mode: "note",
            messages: [{ role: "user", content: "Write my weekly note." }],
            context: ctx,
            customExercises: list
              .filter((e) => e.isCustom)
              .map((e) => ({ id: e.id, name: e.name, primaryMuscles: e.primaryMuscles })),
            onText: (d) => {
              text += d;
              setNote({ text, source: "ai", at: Date.now() });
            },
          });
          source = "ai";
        } catch {
          text = "";
        }
      }
      if (!text.trim()) text = ruleBasedNote(ctx);
      const n = { text: text.trim(), source, at: Date.now() };
      setNote(n);
      await repos.kv.set(key, n);
    } finally {
      setBusy(false);
    }
  }, [key, list]);

  React.useEffect(() => {
    if (!settings.loaded || !list.length) return;
    let alive = true;
    void repos.kv.get<Note>(key).then((n) => {
      if (!alive) return;
      if (n) setNote(n);
      else void generate();
    });
    return () => {
      alive = false;
    };
  }, [key, settings.loaded, list.length, generate]);

  return (
    <section className="card hero-glow p-5" aria-labelledby="note-title" aria-busy={busy}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2
          id="note-title"
          className="text-accent-ink flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] uppercase"
        >
          <Sparkles className="size-4" aria-hidden /> Coach&apos;s note · this week
        </h2>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Regenerate note"
          onClick={() => void generate()}
          disabled={busy}
        >
          <RefreshCw className={busy ? "animate-spin" : undefined} />
        </Button>
      </div>
      {note ? (
        <p className="text-fg text-[15px] leading-relaxed">{note.text}</p>
      ) : (
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      )}
    </section>
  );
}
