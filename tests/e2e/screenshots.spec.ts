import { expect, test, type Page } from "@playwright/test";

/** Captures every main screen at phone and desktop widths into docs/screenshots (npm run screenshots). */
const SCREENS: { name: string; path: string; prepare?: (page: Page) => Promise<void> }[] = [
  { name: "home", path: "/" },
  { name: "explore-body-map", path: "/explore" },
  {
    name: "explore-muscle-panel",
    path: "/explore",
    prepare: async (p) => {
      await p.locator('[data-region="f-mid-chest"] path').first().click();
      await p.waitForTimeout(700);
    },
  },
  { name: "explore-recovery", path: "/explore?mode=heat" },
  { name: "library", path: "/explore?view=library" },
  { name: "exercise-detail", path: "/exercise?id=barbell-bench-press" },
  { name: "train", path: "/train" },
  { name: "progress", path: "/progress" },
  { name: "coach", path: "/coach" },
  { name: "body", path: "/body" },
  { name: "cardio", path: "/cardio" },
  { name: "timer", path: "/timer" },
  { name: "hyrox", path: "/hyrox" },
  { name: "profile", path: "/profile" },
  { name: "settings", path: "/settings" },
  {
    name: "command-palette",
    path: "/",
    prepare: async (p) => {
      await p.keyboard.press("Control+k");
      await p.getByTestId("command-input").fill("squat");
      await p.waitForTimeout(400);
    },
  },
];

for (const width of [390, 1440]) {
  test(`screenshots at ${width}px`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await page.goto("/?demo=1");
    await page.waitForURL((u) => u.pathname === "/" && !u.search.includes("demo"), {
      timeout: 60_000,
    });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
    for (const s of SCREENS) {
      await page.goto(s.path);
      await expect(page.locator("main")).toBeVisible();
      await page.waitForTimeout(1200);
      await s.prepare?.(page);
      await page.screenshot({ path: `docs/screenshots/${s.name}-${width}.png` });
    }
    // Full-screen modes.
    await page.goto("/train");
    const href = await page.locator('a[href^="/routine?id="]').first().getAttribute("href");
    await page.goto(href!);
    await expect(page.locator("main")).toBeVisible();
    await page.getByRole("button", { name: /^Start$/ }).click();
    await page
      .getByRole("region", { name: "Quick check-in" })
      .getByRole("button", { name: "Skip" })
      .click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/screenshots/workout-${width}.png` });
    await page.goto("/timer");
    await page.getByTestId("start-timer").click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/screenshots/timer-run-${width}.png` });
    await page.goto("/hyrox");
    await page.getByTestId("start-race").click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `docs/screenshots/hyrox-race-${width}.png` });
  });
}

test("onboarding screenshots", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await page.goto("/onboarding");
    await expect(page.getByTestId("onboarding-next")).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: `docs/screenshots/onboarding-${width}.png` });
  }
});
