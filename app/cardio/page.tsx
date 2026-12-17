import type { Metadata } from "next";
import { CardioView } from "@/components/cardio/cardio-view";

export const metadata: Metadata = { title: "Log cardio" };

export default function CardioPage() {
  return <CardioView />;
}
