"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { useUI } from "@/lib/stores/ui";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useActiveSession } from "@/lib/hooks/data";
import { ChatPanel } from "./chat-panel";

const HIDE_FAB = ["/coach", "/workout", "/timer/run", "/hyrox/race", "/onboarding"];

/** Floating coach button everywhere; a docked panel on desktop, the full-screen /coach page on mobile. */
export function CoachDock() {
  const open = useUI((s) => s.coachOpen);
  const setOpen = useUI((s) => s.setCoachOpen);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const path = usePathname();
  const router = useRouter();
  const active = useActiveSession();

  // On phones, "open the coach" means the full-screen page (it picks up any prefilled question).
  React.useEffect(() => {
    if (open && !desktop) {
      setOpen(false);
      if (!path.startsWith("/coach")) router.push("/coach");
    }
  }, [open, desktop, path, router, setOpen]);

  React.useEffect(() => {
    if (open && path.startsWith("/coach")) setOpen(false);
  }, [open, path, setOpen]);

  React.useEffect(() => {
    if (!open || !desktop) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, desktop, setOpen]);

  const hideFab = HIDE_FAB.some((p) => path.startsWith(p)) || open || (!desktop && !!active);

  return (
    <>
      <AnimatePresence>
        {!hideFab ? (
          <motion.button
            key="fab"
            type="button"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            onClick={() => useUI.getState().openCoach()}
            className="fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-4 z-40 grid size-14 place-items-center rounded-full bg-accent text-accent-fg shadow-xl accent-glow lg:bottom-6 lg:right-6"
            aria-label="Ask the coach"
            data-testid="coach-fab"
          >
            <Sparkles className="size-6" />
          </motion.button>
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {open && desktop ? (
          <motion.aside
            key="dock"
            role="dialog"
            aria-label="Coach"
            initial={{ x: 440, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 440, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            className="fixed bottom-3 right-3 top-3 z-[60] flex w-[420px] flex-col overflow-hidden rounded-[24px] border border-line-strong bg-[color-mix(in_oklab,var(--surface-1),transparent_3%)] shadow-2xl backdrop-blur-xl"
          >
            <ChatPanel variant="dock" onClose={() => setOpen(false)} />
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </>
  );
}
