"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { repos } from "@/lib/db/repos";
import { startWorkout, type StartOptions } from "@/lib/workout/engine";
import { useWorkout } from "@/lib/stores/workout";
import { primeAudio } from "@/lib/feedback";

/**
 * Start a workout and open live mode. If one is already running, single exercises are
 * added to it instead (so "Start now" never loses an in-progress session).
 */
export function useStartWorkout() {
  const router = useRouter();
  return async (opts: StartOptions) => {
    primeAudio();
    const active = await repos.sessions.active();
    if (active) {
      if (opts.exerciseIds?.length) {
        const store = useWorkout.getState();
        if (store.session?.id !== active.id) await store.load();
        for (const id of opts.exerciseIds) await useWorkout.getState().addExercise(id);
        toast("Added to your current workout");
      } else {
        toast("You already have a workout running", {
          description: "Finish or discard it to start another.",
        });
      }
      router.push("/workout");
      return;
    }
    await startWorkout(opts);
    await useWorkout.getState().load();
    router.push("/workout");
  };
}
