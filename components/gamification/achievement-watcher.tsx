"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { repos } from "@/lib/db/repos";
import { ACHIEVEMENT_BY_KEY } from "@/lib/achievements";
import { haptic, HAPTIC, playSound } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { BadgeIcon } from "./badge-icon";

/**
 * Celebrates badges unlocked anywhere in the app (workouts, Hyrox races, program weeks).
 * The workout summary shows its own badges, so this stays quiet there.
 */
export function AchievementWatcher() {
  const path = usePathname();
  const unseen = useLiveQuery(
    async () =>
      (await repos.achievements.all())
        .filter((a) => !a.seen)
        .sort((a, b) => a.unlockedAt - b.unlockedAt),
    [],
  );
  const current =
    path.startsWith("/summary") || path.startsWith("/workout") || path.startsWith("/onboarding")
      ? undefined
      : unseen?.[0];
  const def = current ? ACHIEVEMENT_BY_KEY[current.key] : undefined;

  React.useEffect(() => {
    if (!current) return;
    if (!def) {
      void repos.achievements.update(current.id, { seen: true });
      return;
    }
    haptic(HAPTIC.pr);
    playSound("pr");
  }, [current, def]);

  const dismiss = () => current && void repos.achievements.update(current.id, { seen: true });

  return (
    <AnimatePresence>
      {current && def ? (
        <motion.div
          key={current.id}
          className="fixed inset-0 z-[95] grid place-items-center bg-[var(--overlay)] p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismiss}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="badge-title"
            aria-describedby="badge-desc"
            className="card w-full max-w-sm p-7 text-center"
            initial={{ scale: 0.8, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-accent-ink text-sm font-semibold tracking-[0.14em] uppercase">
              Badge unlocked
            </p>
            <motion.div
              className="mx-auto my-5 w-fit"
              initial={{ rotate: -25, scale: 0.4 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
            >
              <BadgeIcon def={def} size={112} />
            </motion.div>
            <h2 id="badge-title" className="font-display text-fg text-3xl font-bold uppercase">
              {def.title}
            </h2>
            <p id="badge-desc" className="text-fg-2 mt-1">
              {def.description}
            </p>
            <Button variant="primary" className="mt-6 w-full" onClick={dismiss} autoFocus>
              Nice
            </Button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
