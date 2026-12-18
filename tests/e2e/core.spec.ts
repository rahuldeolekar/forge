import { expect, test, type Page } from "@playwright/test";

/** Waits for the client app to boot (local database seeded). */
async function boot(page: Page, path = "/") {
  await page.goto(path);
  await expect(
    page.locator("main, [data-testid=timer-run], [data-testid=race-run]").first(),
  ).toBeVisible({ timeout: 30_000 });
}

async function skipOnboarding(page: Page) {
  await boot(page, "/onboarding");
  await page.getByTestId("onboarding-skip-all").click();
  await expect(page).toHaveURL(/\/$/);
}

test("onboarding → muscle → favourite → routine → 3-set workout → PR → dashboard", async ({
  page,
}) => {
  // Onboarding: a fresh install is sent there automatically.
  await boot(page, "/");
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByTestId("disclaimer")).toContainText("not medical advice");
  await page.getByTestId("onboarding-next").click();
  await page.getByTestId("goal-muscle").click();
  await page.getByTestId("onboarding-next").click();
  await page.getByTestId("onboarding-next").click();
  await page.getByTestId("onboarding-next").click();
  await page.getByTestId("template-blank").click();
  await page.getByTestId("onboarding-finish").click();
  await expect(page).toHaveURL(/\/$/);

  // Click a muscle on the body map, open an exercise from the panel.
  await page.goto("/explore");
  // A region is two shapes (left and right); tap one of them, as a person would.
  await page.locator('[data-region="f-mid-chest"] path').first().click();
  const panelLink = page.locator('[role=dialog] a[href="/exercise?id=barbell-bench-press"]');
  await expect(panelLink).toBeVisible();
  await panelLink.click();
  await expect(page.getByRole("heading", { level: 1, name: /bench press/i })).toBeVisible();

  // Favourite it into a new list.
  await page.getByRole("button", { name: /^Favourite$/ }).click();
  await page.getByLabel("New list name").fill("Push staples");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByText(/Added to .*Push staples/)).toBeVisible();
  await page.keyboard.press("Escape");

  // Build a routine from the list and start it.
  await page.goto("/train");
  await page.getByRole("button", { name: /Make routine/ }).click();
  await expect(page).toHaveURL(/\/routine\?id=/);
  await page.getByRole("button", { name: /^Start$/ }).click();
  await expect(page).toHaveURL(/\/workout/);

  const checkIn = page.getByRole("region", { name: "Quick check-in" });
  if (await checkIn.isVisible().catch(() => false))
    await checkIn.getByRole("button", { name: "Skip" }).click();

  // Three working sets ramping 60 → 62.5 → 65 kg: the heavier sets beat the first one.
  for (const kg of ["60", "62.5", "65"]) {
    const weight = page.getByRole("button", { name: /^Weight: .* Tap to type$/ });
    await weight.click();
    await page.getByRole("textbox", { name: "Weight" }).fill(kg);
    await page.keyboard.press("Enter");
    await page.getByTestId("complete-set").click();
    await page
      .getByRole("button", { name: "Skip rest" })
      .click({ timeout: 5_000 })
      .catch(() => {});
  }
  await page.getByTestId("finish-workout").click();
  await page.getByTestId("confirm-finish").click();

  // Summary shows the PRs.
  await expect(page).toHaveURL(/\/summary/);
  await expect(page.getByText(/personal records?/i).first()).toBeVisible();

  // Dashboard reflects the workout.
  await page.goto("/progress");
  await expect(page.getByText(/Barbell Bench Press/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /No workouts yet/i })).toHaveCount(0);
});

test("Hyrox full race simulation", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/hyrox");
  await page.getByTestId("start-race").click();
  await expect(page.getByTestId("race-run")).toBeVisible();
  // Fast-forward: the double-tap guard ignores taps within 1.5 s, so move the clock between taps.
  await page.clock.install();
  let taps = 0;
  while (await page.getByTestId("race-next").isVisible()) {
    await page.clock.fastForward(60_000);
    await page.getByTestId("race-next").click();
    taps++;
    if (taps > 40) throw new Error("race never finished");
  }
  expect(taps).toBe(31);
  await expect(page.getByTestId("race-finished")).toBeVisible();
  await page.getByTestId("save-race").click();
  await expect(page).toHaveURL(/\/hyrox\?sim=/);
  await expect(page.getByTestId("hyrox-total")).toBeVisible();
  await expect(page.getByTestId("hyrox-suggestions")).toContainText("Weakest station");
});

test("export, then import into a fresh device", async ({ page, browser }) => {
  await skipOnboarding(page);
  await page.goto("/body?log=1");
  await page.getByTestId("weight-input").fill("81.5");
  await page.getByTestId("save-body").click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();

  await page.goto("/settings#data");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-json").click(),
  ]);
  const path = await download.path();
  expect(download.suggestedFilename()).toMatch(/^forge-backup-\d{4}-\d{2}-\d{2}\.json$/);

  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await fresh.newPage();
  await skipOnboarding(p2);
  await p2.goto("/settings#data");
  await p2.getByTestId("import-file").setInputFiles(path);
  await expect(p2.getByTestId("import-preview")).toContainText("Body entries");
  await p2.getByTestId("confirm-import").click();
  await expect(p2.getByText(/Imported \d+ records/)).toBeVisible();
  await p2.goto("/body");
  await expect(p2.getByText("81.5").first()).toBeVisible();

  // A broken file is rejected with a clear message.
  await p2.goto("/settings#data");
  await p2.getByTestId("import-file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"app":"other"}'),
  });
  await expect(p2.locator("p[role=alert]")).toContainText("Forge export");
  await fresh.close();
});

test("demo mode on and off", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/settings#demo");
  await page.getByTestId("demo-toggle").click();
  // Demo data is generated on the way in, then the app reloads on Home.
  await page.waitForURL((u) => u.pathname === "/" && !u.search.includes("demo"), {
    timeout: 60_000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("demo-banner")).toBeVisible();
  await page.goto("/hyrox");
  await expect(page.getByTestId("hyrox-total")).toBeVisible();
  await page.goto("/settings#demo");
  await expect(page.getByTestId("demo-toggle")).toHaveText(/Turn off demo mode/);
  await page.getByTestId("demo-toggle").click();
  await page.waitForURL((u) => u.pathname === "/" && !u.search.includes("demo"), {
    timeout: 60_000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("demo-banner")).toHaveCount(0);
  await page.goto("/hyrox");
  await expect(page.getByRole("heading", { name: "No simulations yet" })).toBeVisible();
  // The banner's own exit link works too.
  await page.goto("/?demo=1");
  await page.waitForURL((u) => u.pathname === "/" && !u.search.includes("demo"), {
    timeout: 60_000,
  });
  await expect(page.getByTestId("demo-banner")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Leave demo" }).click();
  await expect(page.getByTestId("demo-banner")).toHaveCount(0, { timeout: 30_000 });
});
