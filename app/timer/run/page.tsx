import type { Metadata } from "next";
import { TimerRun } from "@/components/timer/timer-run";

export const metadata: Metadata = { title: "Timer" };

export default function TimerRunPage() {
  return <TimerRun />;
}
