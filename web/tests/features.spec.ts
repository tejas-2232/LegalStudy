import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("find app features on Today and use their shortcuts offline", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: "See all features" }).click();
  await expect(
    page.getByRole("heading", { name: "Features", exact: true }),
  ).toBeVisible();
  const tab = page
    .getByRole("navigation")
    .getByRole("link", { name: "Features" });
  await expect(tab).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".featureGrid article")).toHaveCount(9);
  for (const width of [320, 900, 1051, 1181, 1281, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);

  await page.getByRole("link", { name: "Open subjects" }).click();
  await expect(
    page.getByRole("heading", { name: "Subjects", exact: true }),
  ).toBeVisible();
  await tab.click();
  await page.getByRole("link", { name: "Read the Bare Act guide" }).click();
  await expect(
    page.getByRole("heading", { name: "How to read a Bare Act" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Features" }).click();

  await page
    .getByRole("button", { name: "Open backup and offline settings" })
    .click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download full backup" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Go to practice" }).click();
  await expect(
    page.getByRole("button", { name: "Practice any time" }),
  ).toBeVisible();
});
