import { expect, test, type Page } from "@playwright/test";
test.use({
  channel: "chromium",
  viewport: { width: 360, height: 800 },
});
// Supply repeatable audio on runners without a microphone. MediaRecorder,
// encoding, IndexedDB storage and playback still run in the real browser.
async function useSyntheticMicrophone(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const output = audio.createMediaStreamDestination();
      const tone = audio.createOscillator();
      tone.connect(output);
      await audio.resume();
      tone.start();
      return output.stream;
    };
  });
}

test("record and play a linked draft offline, save and reopen the right paragraph", async ({
  page,
  context,
}) => {
  await useSyntheticMicrophone(page);
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("How to read a Bare Act").click();
  await page.getByLabel("Next Paragraph").click();
  await page.getByText("Record note").click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Recording$/ }),
  ).toBeVisible();
  await expect(page.locator(".counter")).toHaveText(/0:0[1-9]|0:[1-5]\d/);
  await page.getByText("Pause", { exact: true }).click();
  await page.getByText("Resume", { exact: true }).click();
  await page.getByText("Stop", { exact: true }).click();
  await expect(page.getByText(/Audio saved/)).toBeVisible();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Next Paragraph").click();
  await page.getByRole("link", { name: "Notes" }).click();
  await page.reload();
  await page.getByText(/Draft ·/).click();
  await page.locator("audio").evaluate(async (audio) => {
    await (audio as HTMLAudioElement).play();
  });
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0);
  await page.getByLabel("Transcript (optional)").fill("First reading 123.");
  await page.getByText("Use English transcript").click();
  await page.getByText("Compare with paragraph 2").click();
  await expect(page.getByRole("alert")).toContainText("123");
  await page.getByText("Discard English draft").click();
  await page.getByText("Save note").click();
  await page.getByLabel("Search notes").fill("first");
  await page.locator(".recording").click();
  await page.getByRole("link", { name: /Paragraph 2/ }).click();
  await expect(page.getByLabel("Paragraph", { exact: true })).toHaveValue("2");
});
test("denied microphone is explained without creating a note", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Denied", "NotAllowedError"));
  });
  await page.goto("/#/notes");
  await page.getByText("Record note", { exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Microphone access denied",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".recording")).toHaveCount(0);
});
test("opt-in captions and on-device translation preserve the original words after accepting and saving", async ({
  page,
}) => {
  await useSyntheticMicrophone(page);
  await page.addInitScript(() => {
    class Recognition {
      lang = "";
      onresult?: (event: unknown) => void;
      onend?: () => void;
      start() {}
      stop() {
        setTimeout(() => {
          if (this.lang === "mr-IN")
            this.onresult?.({
              resultIndex: 0,
              results: [{ isFinal: true, 0: { transcript: "अनुच्छेद १४" } }],
            });
          this.onend?.();
        }, 150);
      }
    }
    Object.assign(window, { SpeechRecognition: Recognition });
    Object.defineProperty(window, "Translator", {
      value: {
        availability: async () => "available",
        create: async ({
          sourceLanguage,
          targetLanguage,
        }: {
          sourceLanguage: string;
          targetLanguage: string;
        }) => ({
          translate: async (text: string) =>
            text === "अनुच्छेद १४" &&
            sourceLanguage === "mr" &&
            targetLanguage === "en"
              ? "Article 14"
              : "",
          destroy() {},
        }),
      },
    });
  });
  await page.goto("/#/notes");
  await page.getByLabel("Speech language").selectOption("mr-IN");
  await page.getByLabel("Live captions here").check();
  await page.getByText("Record note", { exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Recording$/ }),
  ).toBeVisible();
  await expect(page.locator(".counter")).toHaveText(/0:0[1-9]|0:[1-5]\d/);
  await page.getByText("Stop", { exact: true }).click();
  await page.getByText("Translate transcript").click();
  await expect(page.getByText("Article 14")).toBeVisible();
  await page.getByText("Use draft").click();
  await page.getByText("Save note").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByLabel("Search notes").fill("Article");
  await page.locator(".recording").click();
  await expect(page.getByLabel("English study note")).toHaveValue("Article 14");
  await expect(page.getByLabel("Transcript (optional)")).toHaveValue(
    "अनुच्छेद १४",
  );
});

test("offline first use without a speech model still allows saving and deleting the recording", async ({
  page,
  context,
}) => {
  await useSyntheticMicrophone(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/#/notes");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("Record note", { exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Recording$/ }),
  ).toBeVisible();
  await expect(page.locator(".counter")).toHaveText(/0:0[1-9]|0:[1-5]\d/);
  await page.getByText("Stop", { exact: true }).click();
  await expect(page.getByText(/Audio saved/)).toBeVisible();
  expect(requests.some((url) => url.includes("/speech-v1/"))).toBe(false);
  await page.getByText("Create English note").click();
  await expect(page.getByRole("alert")).toContainText(
    "Unable to load the speech model",
  );
  await page.getByText("Save note").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.reload();
  await page.locator(".recording").click();
  await expect(page.locator("audio")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByText("Confirm deletion").click();
  await expect(page.locator(".recording")).toHaveCount(0);
});
