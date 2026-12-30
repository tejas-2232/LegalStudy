import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a first-time learner can use the tour by keyboard and open a study guide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const invite = page.getByRole("region", { name: "New to Lawloop?" });
  await expect(
    page.getByRole("button", { name: "Add material" }),
  ).toBeEnabled();
  await expect(invite).toBeVisible();

  const start = invite.getByRole("link", { name: "Take the tour" });
  await start.focus();
  await page.keyboard.press("Enter");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Read your study material");
  await expect(heading).toBeFocused();
  await expect(heading).toHaveAccessibleDescription(
    "Lawloop tour · Step 1 of 4",
  );

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Next" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("Say it in your own words");
  await expect(heading).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Back" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("Read your study material");

  for (const title of [
    "Say it in your own words",
    "Practise with flashcards",
    "Pick up where you left off",
  ]) {
    await page.getByRole("button", { name: "Next" }).press("Enter");
    await expect(heading).toHaveText(title);
    await expect(heading).toBeFocused();
  }

  await page.getByRole("link", { name: "Try a study guide" }).press("Enter");
  await expect(heading).toHaveText("How to read a Bare Act");
  await page.getByRole("link", { name: "Back to Today" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Add material" }),
  ).toBeVisible();
  await expect(invite).toHaveCount(0);
});

test.describe("on a touch phone", () => {
  test.use({
    viewport: { width: 320, height: 720 },
    isMobile: true,
    hasTouch: true,
  });

  test("dismiss the invitation and replay the tour from Features offline", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Offline ready")).toBeVisible({
      timeout: 25_000,
    });
    await page.getByRole("button", { name: "Maybe later" }).tap();
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Add material" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Take the tour" })).toHaveCount(
      0,
    );

    await page.getByRole("link", { name: "See all features" }).tap();
    await page.getByRole("link", { name: "Take the tour" }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Say it in your own words",
    );
    const axe = await new AxeBuilder({ page })
      .include(".tour")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map(({ id }) => id)).toEqual([]);

    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.getByRole("link", { name: "Skip tour" }).tap();
    await expect(
      page.getByRole("button", { name: "Add material" }),
    ).toBeVisible();
  });
});
