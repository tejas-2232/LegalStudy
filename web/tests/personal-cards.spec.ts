import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test.use({ channel: "chromium", viewport: { width: 390, height: 844 } });

const pdfFields = [
  "What is the rule on this page?",
  "Acceptance must be unqualified.",
  "Acceptance is presumed from silence.",
  "Acceptance must always be registered.",
  "Acceptance can always add conditions.",
];
const noteFields = [
  "What did the voice note explain?",
  "Registration is always required.",
  "A conditional reply always accepts an offer.",
  "Silence always accepts an offer.",
];
async function dictate(page: Page, labels: string[], values: string[]) {
  for (const [index, label] of labels.entries()) {
    await page
      .getByRole("button", { name: "Dictate " + label.toLowerCase() })
      .click();
    const stop = page.getByRole("button", { name: "Stop recording" });
    await expect(stop).toBeVisible();
    // Let MediaRecorder collect enough real samples for the production decoder.
    await page.waitForTimeout(700);
    await stop.click();
    await expect(
      page.getByRole("textbox", { name: label, exact: true }),
    ).toHaveValue(values[index]);
  }
}

async function selectPersonal(page: Page) {
  await page.getByRole("link", { name: "Flashcards", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "My cards" });
}

async function check(page: Page, answer: string) {
  await page.getByRole("radio", { name: answer, exact: true }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true }),
  ).toBeVisible();
}

test("dictate PDF and voice-note cards, review offline, and restore their source links", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  // Exercise the actual microphone capture and decoding, with deterministic speech model output.
  await page.addInitScript(
    ({ answers }) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const audio = new AudioContext();
        const output = audio.createMediaStreamDestination();
        const tone = audio.createOscillator();
        tone.connect(output);
        await audio.resume();
        tone.start();
        return output.stream;
      };
      let index = 0;
      window.Worker = new Proxy(window.Worker, {
        construct(target, args) {
          if (!String(args[0]).includes("speech.worker"))
            return Reflect.construct(target, args);
          const worker = {
            onmessage: undefined as
              ((event: { data: unknown }) => void) | undefined,
            postMessage() {
              const text = answers[index++];
              const phase = text ? "done" : "failed";
              queueMicrotask(() =>
                worker.onmessage?.({
                  data: { phase, transcript: text, english: text },
                }),
              );
            },
            terminate() {},
          };
          return worker;
        },
      });
    },
    { answers: [...pdfFields, ...noteFields] },
  );
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("First page");
  pdf.addPage().drawText("Acceptance must be unqualified.");
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await page.getByText("Add material").click();
  await page.locator("[type=file]").setInputFiles({
    name: "Contracts.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.getByText("Save and read").click();
  await page.getByLabel("Page", { exact: true }).selectOption("2");
  await expect(page.getByText("Position saved")).toBeVisible();
  await context.setOffline(true);

  await page
    .getByRole("button", { name: "Make flashcard", exact: true })
    .click();
  await dictate(
    page,
    [
      "Question",
      "Correct answer",
      "Incorrect choice 1",
      "Incorrect choice 2",
      "Incorrect choice 3",
    ],
    pdfFields,
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "Make flashcard", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Question", exact: true }),
  ).toHaveValue(pdfFields[0]);
  await page.getByRole("button", { name: "Preview flashcard" }).click();
  await expect(
    page.getByRole("dialog", { name: "Preview flashcard" }),
  ).toContainText("Page 2");
  await page.getByRole("button", { name: "Save flashcard" }).click();
  await page.getByRole("button", { name: "Done" }).click();

  await page.getByRole("button", { name: "Record note" }).click();
  await expect(page.locator(".counter")).toHaveText(/0:0[1-9]/);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  // Prepare an existing English note. All entries during card creation are dictated.
  await page
    .getByRole("textbox", { name: "Transcript (optional)" })
    .fill("A qualified acceptance does not accept the offer as made.");
  await page.getByRole("button", { name: "Save note" }).click();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.locator(".recording").click();
  await page
    .getByRole("button", { name: "Make flashcard from saved note" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Correct answer", exact: true }),
  ).toHaveValue("A qualified acceptance does not accept the offer as made.");
  await dictate(
    page,
    [
      "Question",
      "Incorrect choice 1",
      "Incorrect choice 2",
      "Incorrect choice 3",
    ],
    noteFields,
  );
  await page.getByRole("button", { name: "Preview flashcard" }).click();
  await page.getByRole("button", { name: "Save flashcard" }).click();
  await page.getByRole("link", { name: "Open flashcards" }).click();
  await page
    .getByRole("combobox", { name: "Question set" })
    .selectOption({ label: "My cards" });
  await expect(page.getByText("2 due · 0 of 2 studied")).toBeVisible();
  await page.getByRole("button", { name: "Review next card" }).click();
  const first = await page.getByRole("heading", { level: 2 }).innerText();
  const answer =
    first === pdfFields[0]
      ? pdfFields[1]
      : "A qualified acceptance does not accept the offer as made.";
  await check(page, answer);
  await page.getByRole("button", { name: "Good I remembered" }).click();
  await expect(page.getByText("1 due · 1 of 2 studied")).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full backup" }).click();
  const file = await (await downloading).path();

  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(baseURL!);
    await expect(restored.getByText("Offline ready")).toBeVisible();
    await fresh.setOffline(true);
    await restored.getByRole("button", { name: "Settings" }).click();
    await restored.getByText("Restore backup", { exact: true }).click();
    await restored.getByLabel("Backup to restore").setInputFiles(file!);
    await restored.getByRole("button", { name: "Confirm restore" }).click();
    await expect(restored.getByText(/Restored \d+ items/)).toBeVisible();
    await restored.getByRole("button", { name: "Close", exact: true }).click();
    await selectPersonal(restored);
    await expect(restored.getByText("1 due · 1 of 2 studied")).toBeVisible();
    await restored.getByRole("button", { name: "Practice any time" }).click();
    for (let i = 0; i < 2; i++) {
      const question = await restored
        .getByRole("heading", { level: 2 })
        .innerText();
      const fromPdf = question === pdfFields[0];
      await check(
        restored,
        fromPdf
          ? pdfFields[1]
          : "A qualified acceptance does not accept the offer as made.",
      );
      await expect(
        restored.getByRole("link", { name: /Open source.*Page 2/ }),
      ).toHaveAttribute("href", /\/2$/);
      if (!fromPdf) {
        const noteLink = restored.getByRole("link", {
          name: /Open voice note/,
        });
        await expect(noteLink).toHaveAttribute("href", /^#\/notes\//);
        const notePage = await fresh.newPage();
        await notePage.goto(
          new URL((await noteLink.getAttribute("href"))!, baseURL).href,
        );
        await expect(
          notePage.getByRole("dialog", { name: "Voice note" }),
        ).toBeVisible();
        await expect(
          notePage.getByRole("textbox", { name: "Transcript (optional)" }),
        ).toHaveValue(
          "A qualified acceptance does not accept the offer as made.",
        );
        await notePage.close();
      }
      if (i === 0) {
        await restored.getByRole("button", { name: "Next question" }).click();
      } else {
        await restored
          .getByRole("link", { name: /Open source.*Page 2/ })
          .click();
        await expect(restored.getByLabel("Page", { exact: true })).toHaveValue(
          "2",
        );
      }
    }
  } finally {
    await fresh.close();
  }
});
