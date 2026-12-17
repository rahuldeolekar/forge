"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { buildCoachContext } from "@/lib/ai/context";

/** Live coach context: re-computes whenever the underlying tables change. */
export function useCoachContext() {
  return useLiveQuery(() => buildCoachContext(), []);
}
