import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ROUTES = [
  "/",
  "/explore",
  "/explore?view=library",
  "/train",
  "/progress",
  "/coach",
  "/exercise?id=barbell-bench-press",
  "/body",
  "/cardio",
  "/timer",
  "/hyrox",
  "/settings",
  "/profile",
];

async function enterDemo(page: Page) {
  await page.goto("/?demo=1");
  await page.waitForURL((u) => u.pathname === "/" && !u.search.includes("demo"), {
    timeout: 60_000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
}

async function audit(page: Page, label: string) {
  // Let entrance animations settle so colours are measured at rest.
  await page.waitForTimeout(900);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = bad.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
  expect(summary, `${label}\n${summary.join("\n")}`).toEqual([]);
}

for (const theme of ["dark", "light"] as const) {
  test(`no serious or critical axe issues · ${theme} theme`, async ({ page }) => {
    test.setTimeout(240_000);
    await enterDemo(page);
    if (theme === "light") {
      await page.goto("/settings#appearance");
      await page.getByRole("radio", { name: "Light" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      await audit(page, `${theme} ${route}`);
    }
  });
}

test("onboarding and full-screen modes have no serious axe issues", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByTestId("onboarding-next")).toBeVisible({ timeout: 30_000 });
  await audit(page, "onboarding");
  await page.getByTestId("onboarding-skip-all").click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/timer");
  await page.getByTestId("start-timer").click();
  await expect(page.getByTestId("timer-run")).toBeVisible();
  await audit(page, "timer run");
  await page.goto("/hyrox");
  await page.getByTestId("start-race").click();
  await expect(page.getByTestId("race-run")).toBeVisible();
  await audit(page, "race");
});

test("routine builder and live workout have no serious axe issues", async ({ page }) => {
  test.setTimeout(120_000);
  await enterDemo(page);
  await page.goto("/train");
  await page.locator('a[href^="/routine?id="]').first().click();
  await expect(page).toHaveURL(/\/routine\?id=/);
  await audit(page, "routine builder");
  await page.getByRole("button", { name: /^Start$/ }).click();
  await expect(page).toHaveURL(/\/workout/);
  await audit(page, "workout check-in");
  await page
    .getByRole("region", { name: "Quick check-in" })
    .getByRole("button", { name: "Skip" })
    .click();
  await expect(page.getByTestId("complete-set")).toBeVisible();
  await audit(page, "workout");
});
