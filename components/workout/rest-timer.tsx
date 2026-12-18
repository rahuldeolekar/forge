"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, SkipForward } from "lucide-react";
import { useRest, remainingSec } from "@/lib/stores/rest";
import { formatDuration } from "@/lib/calc/format";
import { haptic, HAPTIC, playSound } from "@/lib/feedback";
import { useSettings } from "@/lib/hooks/data";
import { Ring } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export function useNow(interval = 250, active = true) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval, active]);
  return now;
}

/** Inline rest bar for live workout mode. */
export function RestBar() {
  const { endsAt, duration, label, adjust, skip } = useRest();
  const now = useNow(250, !!endsAt);
  const left = remainingSec(endsAt, now);
  return (
    <AnimatePresence>
      {endsAt && left > 0 ? (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="glass border-line-strong flex items-center gap-3 rounded-[24px] border p-2.5 pr-3 shadow-2xl"
          role="timer"
          aria-live="off"
          aria-label={`${label}: ${formatDuration(left)} remaining`}
        >
          <Ring value={duration ? left / duration : 0} size={56} stroke={6} color="var(--cyan)">
            <span className="text-cyan-ink text-[11px] font-bold">REST</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="font-display tabular text-fg text-3xl leading-none font-bold">
              {formatDuration(left)}
            </p>
            <p className="text-fg-2 truncate text-xs">{label}</p>
          </div>
          <Button
            size="icon"
            variant="secondary"
            onClick={() => adjust(-15)}
            aria-label="15 seconds less"
          >
            <Minus />
            <span className="sr-only">15</span>
          </Button>
          <Button
            size="icon"
            variant="secondary"
            onClick={() => adjust(15)}
            aria-label="15 seconds more"
          >
            <Plus />
          </Button>
          <Button size="icon" variant="ghost" onClick={skip} aria-label="Skip rest">
            <SkipForward />
          </Button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

async function notify(title: string, body: string) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg)
      await reg.showNotification(title, {
        body,
        tag: "forge-rest",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
      });
    else new Notification(title, { body, tag: "forge-rest" });
  } catch {
    /* notifications unavailable */
  }
}

/** Mounted once globally: fires sound, vibration and an optional notification when rest ends. */
export function RestRunner() {
  const endsAt = useRest((s) => s.endsAt);
  const markFinished = useRest((s) => s.markFinished);
  const settings = useSettings();
  React.useEffect(() => {
    if (!endsAt) return;
    const fire = () => {
      markFinished();
      haptic(HAPTIC.timerEnd);
      playSound("timer");
      if (document.visibilityState === "hidden" && settings.restNotifications)
        void notify("Rest's up", "Time for your next set.");
    };
    const ms = endsAt - Date.now();
    if (ms <= 0) {
      fire();
      return;
    }
    // Short ticks keep it accurate when tabs are throttled.
    const t = setInterval(() => {
      if (Date.now() >= endsAt) {
        clearInterval(t);
        fire();
      }
    }, 500);
    return () => clearInterval(t);
  }, [endsAt, markFinished, settings.restNotifications]);
  return null;
}
