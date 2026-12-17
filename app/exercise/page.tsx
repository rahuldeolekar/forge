import type { Metadata } from "next";
import { Suspense } from "react";
import { ExerciseDetail } from "@/components/exercise/exercise-detail";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Exercise" };

export default function ExercisePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExerciseDetail />
    </Suspense>
  );
}
