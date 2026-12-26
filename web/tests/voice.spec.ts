import { expect, test } from "@playwright/test";
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--use-fake-device-for-media-stream"],
  },
  viewport: { width: 360, height: 800 },
});
test("record and play a linked draft offline, save and reopen the right paragraph", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["microphone"]);
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("How to read a Bare Act").click();
  await page.getByLabel("Next Paragraph").click();
  await page.getByText("Record note").click();
  await expect(page.getByText("0:01")).toBeVisible();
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
    .poll(() => page.locator("audio").evaluate((a) => (a as HTMLAudioElement).currentTime))
    .toBeGreaterThan(0);
  await page.getByLabel("Transcript (optional)").fill("First reading");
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
