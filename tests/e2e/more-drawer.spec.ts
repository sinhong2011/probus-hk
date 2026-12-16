import { expect, test } from "@playwright/test";
import { mockTransit } from "./support/mock";

test.beforeEach(async ({ page }) => {
  await mockTransit(page);
});

const ROUTES = ["/", "/starred", "/search", "/rail", "/notices"] as const;

for (const route of ROUTES) {
  test(`more opens a full-height panel over a tab bar that stays put on ${route}`, async ({
    page,
  }) => {
    await page.goto(route);
    await expect(page.getByRole("button", { name: "更多" })).toBeVisible({ timeout: 10_000 });

    const phoneBar = page.locator("nav.lg\\:hidden").first();
    await expect(phoneBar).toBeVisible();
    const barBefore = await phoneBar.boundingBox();

    await page.getByRole("button", { name: "更多" }).click();
    const panel = page.getByRole("dialog", { name: "更多" });
    await expect(panel).toBeVisible();

    // A panel from the side, top to bottom of the window - not a sheet
    // rising from the foot over the bar.
    await expect
      .poll(async () => {
        const box = await panel.boundingBox();
        const vh = page.viewportSize()!.height;
        return box !== null && box.y <= 1 && box.y + box.height >= vh - 1 && box.x > 0;
      })
      .toBe(true);

    // The bar neither withdraws nor moves, and the page behind is not
    // scaled away from it.
    expect(await phoneBar.evaluate((el) => el.classList.contains("hidden"))).toBe(false);
    expect(await phoneBar.boundingBox()).toEqual(barBefore);
    expect(
      await page.locator("[data-drawer-wrapper]").evaluate((el) => getComputedStyle(el).transform),
    ).toBe("none");
    // The page is held by overflow, not by fixing the body in place: on an
    // iPhone a fixed body brings Safari's toolbar back and moves the bar.
    expect(await page.evaluate(() => document.body.style.position)).toBe("");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      "hidden",
    );

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    expect(await phoneBar.boundingBox()).toEqual(barBefore);
    expect(
      await page.evaluate(() => document.documentElement.classList.contains("app-panel-locked")),
    ).toBe(false);
  });
}

test("starred sort sheet hides the bottom tab bar", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "probus:saved",
      JSON.stringify([
        {
          id: "1+1+CHUK YUEN ESTATE+STAR FERRY@9ED7E93749ABAE67",
          routeKey: "1+1+CHUK YUEN ESTATE+STAR FERRY",
          co: "kmb",
          stopId: "9ED7E93749ABAE67",
          seq: 2,
          group: "返工",
        },
      ]),
    );
  });

  await page.goto("/starred");
  await expect(page.getByRole("button", { name: "排序" })).toBeVisible({ timeout: 10_000 });

  const phoneBar = page.locator("nav.lg\\:hidden").first();
  await page.getByRole("button", { name: "排序" }).click();
  await expect(page.getByRole("dialog", { name: "排序" })).toBeVisible();

  await expect
    .poll(async () => phoneBar.evaluate((el) => el.classList.contains("hidden")))
    .toBe(true);
});
