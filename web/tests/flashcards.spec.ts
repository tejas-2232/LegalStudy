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
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 1" });
  await page
    .getByRole("combobox", { name: "Subject", exact: true })
    .selectOption("Law of Contract");
  await expect(page.getByText("3 due · 0 of 3 studied")).toBeVisible();
  await page.getByRole("button", { name: "Review next card" }).click();
  await expect(
    page.getByRole("heading", { name: /A offers B a desk/ }),
  ).toBeVisible();
  await expect(page.getByText("Legal source", { exact: true })).toHaveCount(0);
  const check = page.getByRole("button", { name: "Check answer" });
  await expect(check).toBeDisabled();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page
    .getByRole("radio", { name: /B introduced a new condition/ })
    .check();
  await check.click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByText(/Indian Contract Act, 1872, s\. 7/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Good I remembered" }).click();
  await expect(
    page.getByRole("heading", { name: "Flashcards", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("status").filter({ hasText: "Review saved" }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 1" });
  await page
    .getByRole("combobox", { name: "Subject", exact: true })
    .selectOption("Law of Contract");
  await expect(page.getByText("2 due · 1 of 3 studied")).toBeVisible();
  await page.getByRole("button", { name: "Review next card" }).click();
  await expect(check).toBeDisabled();
  await page.getByRole("radio", { name: /minor personally/ }).check();
  await check.click();
  await expect(
    page.getByRole("heading", { name: "Incorrect", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Correct answer · From the minor’s property/),
  ).toBeVisible();
});

test("practice when caught up and retry misses without changing review dates", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: "Flashcards" }).click();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 1" });
  await page
    .getByRole("combobox", { name: "Subject" })
    .selectOption("Law of Contract");
  const correct = [
    /B introduced a new condition/,
    /From the minor’s property/,
    /Loss arising naturally/,
  ];

  async function answer(option: RegExp) {
    await page.getByRole("radio", { name: option }).check();
    await page.getByRole("button", { name: "Check answer" }).click();
  }

  for (const [index, option] of correct.entries()) {
    await page.getByRole("button", { name: "Review next card" }).click();
    await answer(option);
    await page.getByRole("button", { name: "Good I remembered" }).click();
    await expect(
      page.getByText(`${2 - index} due · ${index + 1} of 3 studied`),
    ).toBeVisible();
  }
  const nextReview = page.getByText(/^All caught up\. Next review/);
  const schedule = await nextReview.innerText();
  const reviewHistory = () =>
    page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("LegalStudy");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<unknown[]>((resolve, reject) => {
          const request = database
            .transaction("reviews")
            .objectStore("reviews")
            .getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      } finally {
        database.close();
      }
    });
  const before = await reviewHistory();
  expect(before).toHaveLength(3);
  await page.getByRole("button", { name: "Practice any time" }).click();
  await answer(/B used the words/);
  await expect(
    page.getByRole("heading", { name: "Incorrect", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Good I remembered" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Next question" }).click();
  await answer(correct[1]);
  await page.getByRole("button", { name: "Next question" }).click();
  await answer(correct[2]);
  await page.getByRole("button", { name: "See practice results" }).click();
  await expect(page.getByText("2 of 3 correct")).toBeVisible();
  await page.getByRole("button", { name: "Retry missed questions" }).click();
  await expect(page.getByText("Practice · Question 1 of 1")).toBeVisible();
  await answer(correct[0]);
  await page.getByRole("button", { name: "See practice results" }).click();
  await expect(page.getByText("1 of 1 correct")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry missed questions" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Back to flashcards" }).click();
  const deckHeading = page.getByRole("heading", {
    name: "Flashcards",
    exact: true,
  });
  await expect(deckHeading).toBeFocused();
  await page.getByRole("button", { name: "Practice any time" }).click();
  await page.getByRole("button", { name: "End practice" }).click();
  await expect(deckHeading).toBeFocused();
  await expect(nextReview).toHaveText(schedule);
  await page.reload();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 1" });
  await page
    .getByRole("combobox", { name: "Subject" })
    .selectOption("Law of Contract");
  await expect(page.getByText("0 due · 3 of 3 studied")).toBeVisible();
  await expect(nextReview).toHaveText(schedule);
  expect(await reviewHistory()).toEqual(before);
});

test("practice the second set under the selected subject", async ({ page }) => {
  await page.goto("/#/flashcards");
  await expect(page.getByText("25 due · 0 of 25 studied")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Subject" })
    .selectOption("Law of Contract");
  await expect(page.getByText("5 due · 0 of 5 studied")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 2" });
  await expect(page.getByText("2 due · 0 of 2 studied")).toBeVisible();
  await page.getByRole("button", { name: "Practice any time" }).click();
  await expect(page.getByText("Practice · Question 1 of 2")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /undue influence/ }),
  ).toBeVisible();
  await page
    .getByRole("radio", { name: /consent caused by undue influence/i })
    .check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Indian Contract Act, 1872, s\. 14/),
  ).toBeVisible();
});
