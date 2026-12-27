import { expect, test } from "@playwright/test";

test("review a syllabus flashcard by subject and reopen offline", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: "Flashcards" }).click();
  await page
    .getByRole("combobox", { name: "Subject", exact: true })
    .selectOption("Law of Contract");
  await expect(page.getByText("3 due · 0 of 3 studied")).toBeVisible();
  await page.getByRole("button", { name: "Review next card" }).click();
  await expect(
    page.getByRole("heading", { name: /A offers B a desk/ }),
  ).toBeVisible();
  await expect(page.getByText("Legal source", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(
    page.getByText(/Indian Contract Act, 1872, s\. 7/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Good I remembered" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Review saved" }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("combobox", { name: "Subject", exact: true })
    .selectOption("Law of Contract");
  await expect(page.getByText("2 due · 1 of 3 studied")).toBeVisible();
});
