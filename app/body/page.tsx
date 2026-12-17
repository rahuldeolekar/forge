import type { Metadata } from "next";
import { Suspense } from "react";
import { BodyView } from "@/components/body/body-view";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Body" };

export default function BodyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BodyView />
    </Suspense>
  );
}
