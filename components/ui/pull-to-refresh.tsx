"use client";

import * as React from "react";
import { motion, useMotionValue, useTransform, animate, useReducedMotion } from "motion/react";
import { RefreshCw } from "lucide-react";
import { haptic, HAPTIC } from "@/lib/feedback";

const THRESHOLD = 72;

/**
 * Touch-only pull-to-refresh. Engages only when the page is scrolled to the very top,
 * so it never fights normal scrolling. Desktop users get the same refresh from the
 * page's own controls.
 */
export function PullToRefresh({
  onRefresh,
  children,
}: {
  onRefresh: () => Promise<unknown> | void;
  children: React.ReactNode;
}) {
  const y = useMotionValue(0);
  const reduce = useReducedMotion();
  const [busy, setBusy] = React.useState(false);
  const start = React.useRef<number | null>(null);
  const armed = React.useRef(false);
  const rotate = useTransform(y, [0, THRESHOLD], [0, 270]);
  const opacity = useTransform(y, [0, 24, THRESHOLD], [0, 0.4, 1]);
  const indicatorY = useTransform(y, (v) => v * 0.6 - 8);

  const onTouchStart = (e: React.TouchEvent) => {
    if (busy || window.scrollY > 0) return;
    start.current = e.touches[0].clientY;
    armed.current = false;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (start.current === null) return;
    const dy = e.touches[0].clientY - start.current;
    if (dy <= 0 || window.scrollY > 0) {
      y.set(0);
      return;
    }
    const damped = Math.min(THRESHOLD * 1.6, dy * 0.5);
    y.set(damped);
    if (!armed.current && damped >= THRESHOLD) {
      armed.current = true;
      haptic(HAPTIC.tick);
    } else if (armed.current && damped < THRESHOLD) {
      armed.current = false;
    }
  };
  const onTouchEnd = async () => {
    if (start.current === null) return;
    start.current = null;
    if (armed.current) {
      setBusy(true);
      animate(y, THRESHOLD * 0.75, { type: "spring", stiffness: 400, damping: 34 });
      try {
        await Promise.all([onRefresh(), new Promise((r) => setTimeout(r, 600))]);
      } finally {
        setBusy(false);
        haptic(HAPTIC.success);
      }
    }
    armed.current = false;
    animate(y, 0, reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 34 });
  };

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className="relative"
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-2 z-10 flex justify-center"
        style={{ y: indicatorY, opacity }}
      >
        <span className="border-line bg-surface-2 text-accent-ink grid size-10 place-items-center rounded-full border shadow-lg">
          <motion.span style={{ rotate }} className={busy ? "animate-spin" : undefined}>
            <RefreshCw className="size-4" />
          </motion.span>
        </span>
      </motion.div>
      <motion.div style={{ y }}>{children}</motion.div>
      <span role="status" aria-live="polite" className="sr-only">
        {busy ? "Refreshing" : ""}
      </span>
    </div>
  );
}
