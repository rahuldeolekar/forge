import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionView } from "@/components/session/session-view";
import { PageSkeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Session" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SessionView mode="detail" />
    </Suspense>
  );
}
