"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CloudOff } from "lucide-react";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/** Calm offline banner — everything works locally, so this is information, not an alarm. */
export function OfflineBanner() {
  const online = useOnline();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center pt-[max(8px,env(safe-area-inset-top))]"
    >
      <AnimatePresence>
        {!online ? (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="glass border-line-strong text-fg-2 flex items-center gap-2 rounded-full border px-4 py-2 text-sm shadow-lg"
          >
            <CloudOff className="text-cyan-ink size-4" />
            Offline. Everything&apos;s saved and will sync later.
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
