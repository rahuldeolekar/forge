import type { Metadata } from "next";
import { Suspense } from "react";
import { RoutineBuilder } from "@/components/routines/routine-builder";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Routine" };

export default function RoutinePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RoutineBuilder />
    </Suspense>
  );
}
