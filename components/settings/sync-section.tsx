"use client";

import * as React from "react";
import { toast } from "sonner";
import { Cloud, CloudOff, LogOut, RefreshCw } from "lucide-react";
import {
  getSyncProvider,
  lastSyncAt,
  syncConfigured,
  syncNow,
  type SyncProvider,
  type SyncUser,
} from "@/lib/sync";
import { isDemoMode } from "@/lib/db/db";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/inputs";

export function SyncSection() {
  const configured = syncConfigured();
  const [provider, setProvider] = React.useState<SyncProvider | null>(null);
  const [user, setUser] = React.useState<SyncUser | null>(null);
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [last, setLast] = React.useState<number | undefined>();

  React.useEffect(() => {
    if (!configured) return;
    let off: (() => void) | undefined;
    void getSyncProvider().then(async (p) => {
      if (!p) return;
      setProvider(p);
      setUser(await p.getUser());
      setLast(await lastSyncAt());
      off = p.onAuthChange(setUser);
    });
    return () => off?.();
  }, [configured]);

  if (!configured) {
    return (
      <div className="flex gap-3">
        <CloudOff className="text-fg-2 mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-fg-2 text-sm">
          Cloud sync is off, so your data stays on this device. The person who runs this copy of
          Forge can turn on optional sync across devices with a Supabase project (see SETUP.md).
          Until then, use backups to move data between devices.
        </p>
      </div>
    );
  }

  if (isDemoMode())
    return (
      <p className="text-fg-2 text-sm">
        Sync is paused in demo mode so sample data never mixes with yours.
      </p>
    );

  const run = async () => {
    if (!provider) return;
    setBusy(true);
    try {
      const r = await syncNow(provider);
      setLast(r.at);
      toast.success("Synced", {
        description: `${r.pushed} sent · ${r.pulled} received${r.skipped ? ` · ${r.skipped} skipped (invalid)` : ""}`,
      });
    } catch (e) {
      toast.error("Sync failed", {
        description: e instanceof Error ? e.message : "Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  if (user) {
    return (
      <div>
        <p className="text-fg flex items-center gap-2 text-sm">
          <Cloud className="text-accent-ink size-4" aria-hidden /> Signed in as{" "}
          <span className="font-semibold">{user.email}</span>
        </p>
        <p className="text-fg-2 mt-1 text-sm">
          {last ? `Last synced ${new Date(last).toLocaleString()}` : "Not synced yet."} Progress
          photos never leave this device.
        </p>
        <div className="mt-3 flex gap-2">
          <Button variant="primary" onClick={() => void run()} disabled={busy}>
            <RefreshCw className={busy ? "animate-spin" : undefined} /> Sync now
          </Button>
          <Button variant="ghost" onClick={() => void provider?.signOut()}>
            <LogOut /> Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!provider) return;
        setBusy(true);
        try {
          await provider.signIn(email.trim());
          setSent(true);
        } catch (err) {
          toast.error("Couldn't send the link", {
            description: err instanceof Error ? err.message : undefined,
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-fg-2 text-sm">
        Sign in with a magic link to back up and sync across devices. No password needed.
      </p>
      {sent ? (
        <p role="status" className="bg-accent-soft text-fg mt-3 rounded-2xl p-3 text-sm">
          Check your inbox for a sign-in link, then come back here.
        </p>
      ) : (
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <Field label="Email" htmlFor="sync-email">
              <Input
                id="sync-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={busy || !email}>
            Send link
          </Button>
        </div>
      )}
    </form>
  );
}
