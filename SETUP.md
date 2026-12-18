# Setting up Forge

Forge runs fully on your own machine with no keys and no accounts. Every section after "Run it
locally" is optional. Each step marked **(owner)** needs something only you can do, such as
creating an account, pasting a key or clicking a button in a dashboard.

- [1. Run it locally](#1-run-it-locally)
- [2. Install it on your phone](#2-install-it-on-your-phone)
- [3. Turn on the AI coach](#3-turn-on-the-ai-coach-optional)
- [4. Deploy to Vercel](#4-deploy-to-vercel-optional)
- [5. Accounts and cloud sync with Supabase](#5-accounts-and-cloud-sync-with-supabase-optional)
- [6. Backups: export and import](#6-backups-export-and-import)
- [7. Demo mode](#7-demo-mode)
- [8. Running the tests](#8-running-the-tests)

## 1. Run it locally

You need Node.js 20.9 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. You'll land on onboarding, which takes under a minute and lets you skip
any step. To try a production build locally:

```bash
npm run build && npm start
```

The service worker, offline mode and "Install app" only run in a production build. The dev server
leaves them off so hot reload behaves.

## 2. Install it on your phone

A PWA needs HTTPS to install, except on `localhost`. There are two easy ways to get it onto your phone.

**A. Deploy it (recommended).** Follow [section 4](#4-deploy-to-vercel-optional), open the
`https://…vercel.app` address on your phone, then:

- **iPhone (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap the ⋮ menu, then **Install app** (or **Add to Home screen**).

**B. Use your laptop over Wi-Fi, for testing.** Run `npm run build && npm start -- -H 0.0.0.0`.
Find your laptop's local IP address (macOS: `ipconfig getifaddr en0`) and open `http://<that-ip>:3000`
on your phone. Plain HTTP won't install as an app or run the service worker. For that, use an HTTPS
tunnel such as `npx localtunnel --port 3000`, or deploy as in option A.

Once installed, Forge opens full-screen and works offline: logging workouts, timers, the Hyrox
simulator, progress and the exercise library all keep working. Only the AI coach needs a
connection, and it falls back to the built-in rule-based coach when you're offline.

## 3. Turn on the AI coach (optional)

Without a key, the coach uses rule-based suggestions. With a key, it becomes a conversational coach
that can propose routines and weight changes.

### Get a key **(owner)**

1. Sign in at **https://console.anthropic.com**. This is a Claude Console account, which is separate
   from a claude.ai chat subscription. Add billing if asked.
2. Go to **Settings → API keys → Create key**. Copy it; it starts with `sk-ant-`.
3. **Set a spend limit:** in **Settings → Limits** (or **Billing → Spend limits**), set a monthly
   limit you're comfortable with, such as $5–$10, and an email alert below it. Forge also caps
   usage itself (see below), but the Console limit is your real safety net.

> Tip for local experiments: if you have the `ant` CLI, `ant auth login` signs you in with a browser
> instead of a key, and the Anthropic SDK picks that up automatically. Forge's server route checks
> for `ANTHROPIC_API_KEY` before calling the API, though, so set a key for the coach to switch on. A
> deployed server always needs a key.

### Use it locally

```bash
cp .env.example .env.local
```

Put the key in `.env.local`:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Restart `npm run dev`. **Settings → AI coach** should now say the coach is on.

`.env.local` is git-ignored, so never commit your key. The key is read only by the server route
`app/api/coach/route.ts` and is never sent to the browser.

### Tuning (all optional)

| Variable | Default | What it does |
| --- | --- | --- |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | Model the coach uses |
| `AI_DAILY_MESSAGE_LIMIT` | `50` | Coach messages per client per day |

The route also caps each reply at 1,500 tokens, allows 8 messages per minute per client, and makes
at most 3 tool rounds per reply. If the model declines a request on safety grounds, the API retries
it on a fallback model within the same call (the server-side `fallbacks` option).

## 4. Deploy to Vercel (optional)

1. **(owner)** Push this folder to a GitHub, GitLab or Bitbucket repository.
2. **(owner)** At **https://vercel.com/new**, import the repository. Vercel detects Next.js, so leave
   the build settings at their defaults.
3. **(owner)** Under **Environment Variables**, add whichever you want, all optional:
   - `ANTHROPIC_API_KEY`: your key from section 3. Mark it **Sensitive** and don't give it a
     `NEXT_PUBLIC_` prefix.
   - `ANTHROPIC_MODEL`, `AI_DAILY_MESSAGE_LIMIT`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (section 5)
4. Click **Deploy**. When it finishes, open the URL and install it on your phone (section 2).

After you change environment variables, redeploy (**Deployments → ⋯ → Redeploy**), because values
are read at build and boot time. The Supabase variables are inlined into the browser bundle at
build time, and the Content Security Policy allows the Supabase origin only if it's set during
the build.

Vercel CLI alternative:

```bash
npx vercel
```

```bash
npx vercel env add ANTHROPIC_API_KEY
```

```bash
npx vercel --prod
```

> The coach's per-client limits live in server memory, so on serverless each instance counts
> separately. Your Console spend limit (section 3) is what really bounds cost.

## 5. Accounts and cloud sync with Supabase (optional)

Forge is local-first and never needs an account. Turn on sync only if you want your data on more
than one device. Progress photos never leave the device.

1. **(owner)** Create a free project at **https://supabase.com/dashboard**.
2. **(owner)** Open **SQL Editor → New query**, paste the contents of
   [`supabase/migrations/20261217000000_forge_sync.sql`](supabase/migrations/20261217000000_forge_sync.sql),
   and click **Run**. This creates a single `forge_records` table with row-level security, so each
   user can only read and write their own rows.
   If you use the Supabase CLI instead: `supabase link` then `supabase db push`.
3. **(owner)** In **Authentication → URL Configuration**:
   - Set **Site URL** to your app's URL, such as `https://your-app.vercel.app`.
   - Add these to **Redirect URLs**: `https://your-app.vercel.app/**` and, for local use,
     `http://localhost:3000/**`. The magic link returns to `/settings#sync`.
4. **(owner)** In **Authentication → Providers**, make sure **Email** is enabled. Forge signs in
   with a magic link, so there's no password. The built-in email sender is rate-limited; for real
   use, add your own SMTP under **Authentication → Emails**.
5. **(owner)** In **Project Settings → API**, copy the **Project URL** and the **anon public** key
   into `.env.local` locally, or into Vercel's environment variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   The anon key is designed to be public, and row-level security keeps the data safe. Never use the
   `service_role` key in Forge.
6. Rebuild or redeploy, then open **Settings → Sync**, enter your email and tap the link you're sent.
   Tap **Sync now** on each device whenever you want to push and pull changes.

How conflicts work: each record carries an `updatedAt` time, and the newer edit wins, per record.
Deletes sync as soft deletes. Sync pauses while demo mode is on.

## 6. Backups: export and import

All of these are in **Settings → Your data**.

- **Export JSON** saves a full backup (`forge-backup-YYYY-MM-DD.json`; `forge-demo-…` in demo mode): settings, workouts, sets,
  routines, programs, favourites, custom exercises, body metrics, Hyrox results, badges and coach
  chats. Progress photos are not included.
- **Workouts CSV** and **Body CSV** are for spreadsheets.
- **Import** reads a Forge JSON backup and shows a preview of what's inside, then lets you choose:
  - **Merge**, which keeps your data and adds or updates records, with the newer edit winning;
  - **Replace**, which wipes this device first.
  Invalid files are rejected with a clear message and nothing is changed.
- **Delete all data** erases everything on this device after you type `DELETE`.

A good habit is a monthly JSON export to your cloud drive. To move to a new phone without Supabase,
export on the old phone and import on the new one.

## 7. Demo mode

Demo mode loads 12 weeks of realistic sample training into a **separate database**, so your real
data is never touched.

- Turn it on: **Settings → Demo mode → Try demo mode**, the link on the onboarding welcome screen, or
  open `/?demo=1`.
- Turn it off: **Settings → Demo mode → Turn off demo mode**, or open `/?demo=0`.

A banner shows on every screen while demo mode is on, with its own **Leave demo** button. Sync is paused in demo mode, and exports contain the demo data.

## 8. Running the tests

```bash
npm run ci
```

This runs lint, typecheck, unit tests, a production build and the Playwright suite in order. You
can also run them one at a time:

```bash
npm test
```

```bash
npm run build && npm run e2e
```

```bash
npm run screenshots
```

The e2e tests start their own production server on port 3100 (override with `E2E_PORT`) and reuse
an existing build. Playwright uses `/opt/pw-browsers/chromium` if it exists (or set
`PW_CHROMIUM_PATH`); otherwise run `npx playwright install chromium` once.
