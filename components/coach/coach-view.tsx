"use client";

import { PageHeader } from "@/components/ui/misc";
import { ChatPanel } from "./chat-panel";
import { CoachNote } from "./coach-note";

/** Full-screen coach on mobile; a two-column layout with the weekly note on desktop. */
export function CoachView() {
  return (
    <div className="flex h-[calc(100dvh-10.5rem-env(safe-area-inset-bottom))] min-h-[480px] flex-col lg:h-[calc(100dvh-5rem)]">
      <PageHeader title="Coach" subtitle="Data-grounded advice, explained." />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-h-0 flex-col">
          <div className="mb-3 lg:hidden">
            <CoachNoteCompact />
          </div>
          <ChatPanel variant="page" />
        </div>
        <aside className="hidden lg:block">
          <CoachNote />
        </aside>
      </div>
    </div>
  );
}

function CoachNoteCompact() {
  return (
    <details className="group">
      <summary className="border-line bg-surface-1 text-fg flex min-h-11 cursor-pointer list-none items-center justify-between rounded-2xl border px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        Coach&apos;s note for this week
        <span aria-hidden className="text-fg-2 transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="mt-2">
        <CoachNote />
      </div>
    </details>
  );
}
