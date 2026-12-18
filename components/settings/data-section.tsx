"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileJson, FileSpreadsheet, Trash2, Upload } from "lucide-react";
import {
  applyImport,
  bodyCsv,
  buildExport,
  dateStamp,
  deleteAllData,
  download,
  parseImport,
  workoutsCsv,
  type ImportPreview,
} from "@/lib/data-io";
import { isDemoMode } from "@/lib/db/db";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/inputs";
import { Dialog } from "@/components/ui/overlays";

const TABLE_LABELS: Record<string, string> = {
  sessions: "Workouts",
  setLogs: "Logged sets",
  routines: "Routines",
  programs: "Programs",
  favouriteLists: "Favourite lists",
  exercises: "Custom exercises",
  bodyMetrics: "Body entries",
  hyroxSims: "Hyrox results",
  achievements: "Badges",
  chatThreads: "Coach chats",
  chatMessages: "Coach messages",
};

export function DataSection() {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<ImportPreview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<"merge" | "replace">("merge");
  const [busy, setBusy] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const prefix = isDemoMode() ? "forge-demo" : "forge";

  const exportJson = async () => {
    const bundle = await buildExport();
    download(
      `${prefix}-backup-${dateStamp()}.json`,
      JSON.stringify(bundle, null, 2),
      "application/json",
    );
    toast.success("Backup downloaded", {
      description: "Keep it somewhere safe, like a cloud drive.",
    });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > 50 * 1024 * 1024) {
      setError("That file is over 50 MB, which is larger than any Forge export.");
      return;
    }
    const res = parseImport(await file.text());
    if (res.ok) setPreview(res.preview);
    else setError(res.error);
    if (fileRef.current) fileRef.current.value = "";
  };

  const runImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const n = await applyImport(preview.bundle, mode);
      toast.success(`Imported ${n.toLocaleString()} records`);
      setPreview(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The import failed. Nothing was changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="text-fg-2 text-sm">
        Everything lives on this device. Export a backup regularly, especially before clearing your
        browser data.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Button variant="secondary" onClick={() => void exportJson()} data-testid="export-json">
          <FileJson /> Backup (JSON)
        </Button>
        <Button
          variant="secondary"
          onClick={async () =>
            download(`${prefix}-workouts-${dateStamp()}.csv`, await workoutsCsv(), "text/csv")
          }
          data-testid="export-csv"
        >
          <FileSpreadsheet /> Workouts CSV
        </Button>
        <Button
          variant="secondary"
          onClick={async () =>
            download(`${prefix}-body-${dateStamp()}.csv`, await bodyCsv(), "text/csv")
          }
        >
          <Download /> Body CSV
        </Button>
      </div>
      <div className="mt-2">
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          id="import-file"
          aria-label="Choose a Forge backup file to import"
          tabIndex={-1}
          data-testid="import-file"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
          <Upload /> Import a backup
        </Button>
      </div>
      {error ? (
        <p role="alert" className="bg-danger-soft text-danger mt-3 rounded-2xl p-3 text-sm">
          {error}
        </p>
      ) : null}

      <div className="mt-6 rounded-2xl border border-[color-mix(in_oklab,var(--danger),transparent_70%)] p-4">
        <p className="text-fg font-semibold">Delete all data</p>
        <p className="text-fg-2 mt-1 text-sm">
          Removes every workout, routine, body entry and photo from this device
          {isDemoMode() ? " (demo data only)" : ""}. This can&apos;t be undone.
        </p>
        <Button
          variant="danger"
          className="mt-3"
          onClick={() => {
            setConfirmText("");
            setDeleteOpen(true);
          }}
          data-testid="delete-all"
        >
          <Trash2 /> Delete everything
        </Button>
      </div>

      <Dialog
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        title="Import this backup?"
        description={
          preview ? `Exported ${new Date(preview.exportedAt).toLocaleString()}` : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => void runImport()}
              disabled={busy}
              data-testid="confirm-import"
            >
              Import
            </Button>
          </>
        }
      >
        {preview ? (
          <div data-testid="import-preview">
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {Object.entries(preview.counts)
                .filter(([, n]) => n)
                .map(([t, n]) => (
                  <li key={t} className="flex justify-between">
                    <span className="text-fg-2">{TABLE_LABELS[t] ?? t}</span>
                    <span className="tabular text-fg font-semibold">{n}</span>
                  </li>
                ))}
              {preview.hasSettings ? (
                <li className="text-fg-2 col-span-2">Plus your settings</li>
              ) : null}
            </ul>
            <p className="text-fg mt-5 mb-2 text-sm font-medium">How should it be applied?</p>
            <Segmented
              label="Import mode"
              className="w-full"
              value={mode}
              onChange={setMode}
              options={[
                { value: "merge", label: "Merge" },
                { value: "replace", label: "Replace" },
              ]}
            />
            <p className="text-fg-2 mt-2 text-sm">
              {mode === "merge"
                ? "Adds new records and keeps whichever copy of a record was edited most recently."
                : "Deletes your current data first, then restores this backup exactly."}
            </p>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete all data?"
        description="Type DELETE to confirm. Consider downloading a backup first."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={confirmText !== "DELETE"}
              data-testid="confirm-delete"
              onClick={async () => {
                await deleteAllData();
                window.location.assign(
                  new URL(isDemoMode() ? "/?demo=0" : "/", window.location.origin).href,
                );
              }}
            >
              Delete everything
            </Button>
          </>
        }
      >
        <Field label="Confirmation" htmlFor="delete-confirm">
          <Input
            id="delete-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
            placeholder="DELETE"
          />
        </Field>
      </Dialog>
    </>
  );
}
