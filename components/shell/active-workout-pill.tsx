"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Play } from "lucide-react";
import { useActiveSession } from "@/lib/hooks/data";
import { formatDuration } from "@/lib/calc/format";
import { cn } from "@/lib/utils";

function useElapsed(start?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [start]);
  return start ? Math.max(0, (now - start) / 1000) : 0;
}

/** "Push Day · 23:14" — appears whenever a workout is in progress. */
export function ActiveWorkoutPill({
  variant,
  collapsed,
}: {
  variant: "floating" | "sidebar";
  collapsed?: boolean;
}) {
  const session = useActiveSession();
  const path = usePathname();
  const elapsed = useElapsed(session?.startedAt);
  const show = !!session && !path.startsWith("/workout");
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className={variant === "floating" ? "mb-2 flex justify-center px-3" : ""}
        >
          <Link
            href="/workout"
            className={cn(
              "bg-accent text-accent-fg accent-glow flex items-center gap-2.5 rounded-full font-semibold",
              variant === "floating" ? "h-12 px-5 text-[15px]" : "h-12 justify-center px-4 text-sm",
              collapsed && "px-0",
            )}
            aria-label={`Resume workout: ${session!.name}, ${formatDuration(elapsed)} elapsed`}
          >
            <span className="relative grid size-6 place-items-center rounded-full bg-[#0a0b0d]/15">
              <Play className="size-3.5 fill-current" />
              <span className="absolute inset-0 animate-ping rounded-full bg-[#0a0b0d]/20" />
            </span>
            {!collapsed ? (
              <span className="truncate">
                {session!.name} · <span className="tabular">{formatDuration(elapsed)}</span>
              </span>
            ) : null}
          </Link>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
