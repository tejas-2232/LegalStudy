import { expect, test, type Page } from "@playwright/test";

function readReviewHistory(page: Page) {
  return page.evaluate(async () => {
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
}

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
  const before = await readReviewHistory(page);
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
  expect(await readReviewHistory(page)).toEqual(before);
});

test("practice the second set under the selected subject", async ({ page }) => {
  await page.goto("/#/flashcards");
  await expect(page.getByText("40 due · 0 of 40 studied")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Subject" })
    .selectOption("Law of Contract");
  await expect(page.getByText("8 due · 0 of 8 studied")).toBeVisible();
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

test("Set 3 filters to three questions per subject on a laptop", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/flashcards");
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "Set 3" });
  await expect(page.getByText("15 due · 0 of 15 studied")).toBeVisible();

  const subject = page.getByRole("combobox", { name: "Subject", exact: true });
  for (const label of [
    "Law of Crime",
    "Family Law I",
    "Constitutional Law I",
    "Law of Contract",
    "Environmental Law",
  ]) {
    await subject.selectOption({ label });
    await expect(page.getByText("3 due · 0 of 3 studied")).toBeVisible();
  }
  const start = page.getByRole("button", { name: "Practice any time" });
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Practice · Question 1 of 3")).toBeVisible();
  await page
    .getByRole("radio", { name: /State Government, after consulting/ })
    .check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByText(
      /Air \(Prevention and Control of Pollution\) Act, 1981, s\. 19\(1\)/,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open legal source" }),
  ).toHaveAttribute("target", "_blank");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(1440);
  await page.screenshot({ path: testInfo.outputPath("set-3-laptop.png") });
});

test.describe("Set 3 on a touch-enabled phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("every question has four choices, an explanation and a source, and practice keeps the schedule", async ({
    page,
  }, testInfo) => {
    await page.goto("/#/flashcards");
    await page
      .getByRole("combobox", { name: "Question set" })
      .selectOption({ label: "Set 3" });
    await page.getByRole("button", { name: "Review next card" }).tap();
    await page
      .getByRole("radio", {
        name: /An agreement to commit an offence can be enough/,
      })
      .check();
    await page.getByRole("button", { name: "Check answer" }).tap();
    await expect(
      page.getByRole("heading", { name: "Correct", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Good I remembered" }).tap();
    await expect(page.getByText("14 due · 1 of 15 studied")).toBeVisible();
    const before = await readReviewHistory(page);
    expect(before).toEqual([expect.objectContaining({ cardId: "L101-06" })]);

    await page.getByRole("button", { name: "Practice any time" }).tap();
    for (let index = 1; index <= 15; index++) {
      await expect(
        page.getByText("Practice · Question " + index + " of 15"),
      ).toBeVisible();
      await expect(page.getByRole("radio")).toHaveCount(4);
      const check = page.getByRole("button", { name: "Check answer" });
      await expect(check).toBeDisabled();
      const option =
        index === 1
          ? page.getByRole("radio", { name: /agreement must be in writing/ })
          : page.getByRole("radio").first();
      await option.check();
      await check.tap();
      if (index === 1) {
        await expect(
          page.getByRole("heading", { name: "Incorrect", exact: true }),
        ).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath("set-3-phone.png") });
      }
      await expect(
        page.getByText("Explanation", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Legal source", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Open legal source" }),
      ).toHaveAttribute("href", /^https:\/\//);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(390);
      await page
        .getByRole("button", {
          name: index === 15 ? "See practice results" : "Next question",
        })
        .tap();
    }
    await expect(
      page.getByRole("heading", { name: "Practice complete" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to flashcards" }).tap();
    await expect(page.getByText("14 due · 1 of 15 studied")).toBeVisible();
    expect(await readReviewHistory(page)).toEqual(before);
  });
});
