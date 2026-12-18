import { createClient } from "@supabase/supabase-js";
import type { RemoteRow, SyncProvider, SyncUser } from "./index";

const TABLE = "forge_records";

/** Supabase implementation: magic-link auth plus one RLS-protected table (see supabase/migrations). */
export function createSupabaseProvider(): SyncProvider {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "forge:supabase-auth",
      },
    },
  );
  const toUser = (u: { id: string; email?: string } | null | undefined): SyncUser | null =>
    u ? { id: u.id, email: u.email } : null;

  return {
    name: "Supabase",
    async getUser() {
      const { data } = await client.auth.getSession();
      return toUser(data.session?.user);
    },
    async signIn(email) {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/settings#sync` },
      });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await client.auth.signOut();
    },
    async push(rows: RemoteRow[]) {
      if (!rows.length) return;
      const { error } = await client
        .from(TABLE)
        .upsert(rows, { onConflict: "user_id,table_name,id" });
      if (error) throw new Error(error.message);
    },
    async pull(since) {
      const out: RemoteRow[] = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        const { data, error } = await client
          .from(TABLE)
          .select("table_name,id,data,updated_at,deleted_at")
          .gte("updated_at", since)
          .order("updated_at", { ascending: true })
          .range(from, from + page - 1);
        if (error) throw new Error(error.message);
        out.push(...((data ?? []) as RemoteRow[]));
        if (!data || data.length < page) break;
      }
      return out;
    },
    onAuthChange(cb) {
      const { data } = client.auth.onAuthStateChange((_e, session) => cb(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },
  };
}
