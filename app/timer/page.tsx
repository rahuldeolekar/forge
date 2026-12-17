import type { Metadata } from "next";
import { TimerBuilder } from "@/components/timer/timer-builder";

export const metadata: Metadata = { title: "Interval timer" };

export default function TimerPage() {
  return <TimerBuilder />;
}
