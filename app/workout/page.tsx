import type { Metadata } from "next";
import { WorkoutView } from "@/components/workout/workout-view";

export const metadata: Metadata = { title: "Workout" };

export default function WorkoutPage() {
  return <WorkoutView />;
}
