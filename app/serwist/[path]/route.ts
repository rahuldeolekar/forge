import { createSerwistRoute } from "@serwist/turbopack";

// Revision for extra precached routes. Vercel provides the commit SHA; elsewhere use the build time.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? `${Date.now()}`;

const PRECACHE_ROUTES = [
  "/",
  "/~offline",
  "/explore",
  "/train",
  "/progress",
  "/coach",
  "/workout",
  "/cardio",
  "/timer",
  "/timer/run",
  "/hyrox",
  "/hyrox/race",
  "/profile",
  "/settings",
  "/onboarding",
  "/exercise",
  "/routine",
  "/session",
  "/summary",
  "/body",
];

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    additionalPrecacheEntries: PRECACHE_ROUTES.map((url) => ({ url, revision })),
    swSrc: "app/sw.ts",
    useNativeEsbuild: true,
  },
);
