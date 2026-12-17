import type { Metadata } from "next";
import { RaceView } from "@/components/hyrox/race-view";

export const metadata: Metadata = { title: "Hyrox race" };

export default function HyroxRacePage() {
  return <RaceView />;
}
