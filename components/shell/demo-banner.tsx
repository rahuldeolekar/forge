"use client";

import { useSyncExternalStore } from "react";
import { FlaskConical } from "lucide-react";
import { isDemoMode } from "@/lib/db/db";

const noop = () => () => {};

/** Slim, persistent notice that the sample database is active, with a one-tap way out. */
export function DemoBanner() {
  // The flag only changes with a full page load, so there is nothing to subscribe to.
  const demo = useSyncExternalStore(noop, isDemoMode, () => false);
  if (!demo) return null;
  return (
    <div
      role="status"
      data-testid="demo-banner"
      className="border-line bg-surface-2 text-fg-2 mb-4 flex items-center gap-3 rounded-2xl border px-4 py-2 text-sm"
    >
      <FlaskConical className="text-cyan-ink size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">Demo data. Your own data is untouched.</span>
      <button
        type="button"
        onClick={() => window.location.assign(new URL("/?demo=0", window.location.origin).href)}
        className="text-fg hover:text-accent-ink min-h-9 font-semibold underline underline-offset-4"
      >
        Leave demo
      </button>
    </div>
  );
}
