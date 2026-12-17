import { Suspense } from "react";
import type { Metadata } from "next";
import { HyroxView } from "@/components/hyrox/hyrox-view";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Hyrox" };

export default function HyroxPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HyroxView />
    </Suspense>
  );
}
