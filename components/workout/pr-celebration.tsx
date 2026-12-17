"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Trophy } from "lucide-react";
import { useWorkout } from "@/lib/stores/workout";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { PR_LABELS } from "@/lib/calc/prs";
import { haptic, HAPTIC, playSound } from "@/lib/feedback";
import { liveSetText } from "./set-editor";

const SPARKS = Array.from({ length: 18 }, (_, i) => i);

/** Full-screen burst when a set beats a personal record. Auto-dismisses. */
export function PRCelebration() {
  const c = useWorkout((s) => s.celebration);
  const clear = useWorkout((s) => s.clearCelebration);
  const { map } = useExercises();
  const settings = useSettings();
  const reduce = useReducedMotion();
  React.useEffect(() => {
    if (!c) return;
    haptic(HAPTIC.pr);
    playSound("pr");
    const t = setTimeout(clear, 2600);
    return () => clearTimeout(t);
  }, [c, clear]);
  const e = c ? map[c.exerciseId] : undefined;
  return (
    <AnimatePresence>
      {c && e ? (
        <motion.div
          key={c.id}
          className="fixed inset-0 z-[90] grid place-items-center bg-[var(--overlay)] p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={clear}
          role="alert"
        >
          <motion.div
            className="relative w-full max-w-sm rounded-[28px] border border-line-strong bg-surface-1 p-8 text-center shadow-2xl"
            initial={{ scale: 0.6, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 18 }}
          >
            {!reduce ? SPARKS.map((i) => {
              const a = (i / SPARKS.length) * Math.PI * 2;
              return (
                <motion.span
                  key={i}
                  aria-hidden
                  className="absolute left-1/2 top-16 size-2 rounded-full"
                  style={{ background: i % 3 === 0 ? "var(--cyan)" : i % 3 === 1 ? "var(--accent)" : "var(--heat-1)" }}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: Math.cos(a) * 140, y: Math.sin(a) * 140, opacity: 0, scale: 0.4 }}
                  transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                />
              );
            }) : null}
            <div className="mx-auto grid size-20 place-items-center rounded-full bg-accent text-accent-fg accent-glow">
              <Trophy className="size-10" />
            </div>
            <p className="mt-5 font-display text-4xl font-bold uppercase text-fg">New PR</p>
            <p className="mt-1 text-fg-2">{e.name}</p>
            <p className="mt-3 font-display text-2xl font-bold tabular text-accent-ink">{liveSetText(c.set, e, settings.units)}</p>
            <p className="mt-2 text-sm text-fg-2">{c.prs.map((p) => PR_LABELS[p]).join(" · ")}</p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
