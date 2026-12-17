"use client";

import { RestRunner } from "@/components/workout/rest-timer";
import { PRCelebration } from "@/components/workout/pr-celebration";

/** App-wide overlays and background workers (command palette, coach dock, rest timer, achievements). */
export function GlobalLayer() {
  return (
    <>
      <RestRunner />
      <PRCelebration />
    </>
  );
}
