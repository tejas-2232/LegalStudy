import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("Today resumes the last reading and updates progress on phone and laptop", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const daily = page.getByRole("region", { name: "Daily study" });
  const reading = daily.getByRole("region", { name: "Continue reading" });
  const due = daily.getByRole("region", { name: "Cards due" });
  const reviewed = daily.getByRole("region", { name: "Reviewed this week" });
  await expect(
    reading.getByRole("link", { name: "Open library" }),
  ).toBeVisible();
  await expect(due.getByText("25", { exact: true })).toBeVisible();
  await expect(reviewed.getByText("0", { exact: true })).toBeVisible();

  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("First page");
  pdf.addPage().drawText("Contracts and consent");
  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("PDF file").setInputFiles({
    name: "Contract reading.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.getByRole("button", { name: "Save and read" }).click();
  await page.getByLabel("Page", { exact: true }).selectOption("2");
  await expect(page.getByText("Position saved")).toBeVisible();

  const today = page
    .getByRole("navigation")
    .getByRole("link", { name: "Today" });
  const resume = reading.getByRole("link", {
    name: /Contract reading.*Page 2 of 2/,
  });
  await today.click();
  await resume.click();
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("2");
  await today.click();

  const reviewCards = due.getByRole("link", { name: "Review cards" });
  await reviewCards.click();
  await page.getByRole("button", { name: "Practice any time" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "End practice" }).click();
  await today.click();
  await expect(due.getByText("25", { exact: true })).toBeVisible();
  await expect(reviewed.getByText("0", { exact: true })).toBeVisible();

  await reviewCards.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Review next card" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Good I remembered" }).click();
  await expect(page.getByText(/Review saved/)).toBeVisible();
  await today.click();
  await expect(due.getByText("24", { exact: true })).toBeVisible();
  await expect(reviewed.getByText("1", { exact: true })).toBeVisible();

  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(resume).toBeVisible();
    await expect(reviewCards).toBeVisible();
    expect((await reviewCards.boundingBox())!.height).toBeGreaterThanOrEqual(
      48,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width !== 320)
      await page.screenshot({
        path: testInfo.outputPath("today-" + width + ".png"),
      });
  }
  const result = await new AxeBuilder({ page })
    .include(".dailyStudy")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map(({ id }) => id)).toEqual([]);

  await page.reload();
  await expect(resume).toBeVisible();
  await expect(due.getByText("24", { exact: true })).toBeVisible();
  await expect(reviewed.getByText("1", { exact: true })).toBeVisible();
});
