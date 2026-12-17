import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomExerciseForm } from "@/components/exercise/custom-exercise-form";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Custom exercise" };

export default function NewExercisePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CustomExerciseForm />
    </Suspense>
  );
}
