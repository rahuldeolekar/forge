"use client";

import { RestRunner } from "@/components/workout/rest-timer";
import { PRCelebration } from "@/components/workout/pr-celebration";
import { CommandPalette } from "./command-palette";
import { CoachDock } from "@/components/coach/coach-dock";
import { AchievementWatcher } from "@/components/gamification/achievement-watcher";

/** App-wide overlays and background workers (command palette, coach dock, rest timer, achievements). */
export function GlobalLayer() {
  return (
    <>
      <RestRunner />
      <PRCelebration />
      <CommandPalette />
      <CoachDock />
      <AchievementWatcher />
    </>
  );
}
