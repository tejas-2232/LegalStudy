import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import AxeBuilder from "@axe-core/playwright";

async function open(page: Page) {
  await page.goto("/");
  await expect(page.getByText("Offline ready")).toBeVisible();
}
test("phone reader restores PDF page 7 offline, including extracted text", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const pdf = await PDFDocument.create();
  for (let n = 1; n <= 10; n++) pdf.addPage().drawText("Study topic " + n);
  await open(page);
  await page.getByText("Add material").click();
  await page
    .locator("[type=file]")
    .setInputFiles({
      name: "Law.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    });
  await page.getByText("Save and read").click();
  await page.getByLabel("Page", { exact: true }).selectOption("7");
  await expect(page.locator("canvas")).toHaveAttribute("aria-label", "Page 7");
  await expect(page.locator(".reader p[role=status]")).toHaveText("");
  await expect(page.getByText("Position saved")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("7");
  await page.getByText("Show text").click();
  await expect(page.getByText("Study topic 7")).toBeVisible();
  await page.getByLabel("Increase size").click();
  await expect(page.getByText("125%")).toBeVisible();
  await page.getByLabel("Next Page").click();
  await expect(page.getByText("Study topic 8")).toBeVisible();
});
test("subject management, offline Unicode text, resume, search and deletion", async ({
  page,
  context,
}) => {
  await open(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Library" })
    .click();
  await page.getByRole("link", { name: "Manage subjects" }).click();
  await page.getByText("Add subject").click();
  await page.getByLabel("Subject name").fill("Contract");
  await page.getByText("Save subject").click();
  await page.getByLabel("Edit Contract").click();
  await page.getByLabel("Subject name").fill("Contracts");
  await page.getByText("Save subject").click();
  await page.getByRole("link", { name: /Contracts/ }).click();
  await context.setOffline(true);
  await page.getByText("Add material").click();
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.getByLabel("Study text").fill("नमस्कार\n\nकायदा\nThird");
  await page.getByLabel("Title", { exact: true }).fill("Terms");
  await page.getByText("Save and read").click();
  await page.getByLabel("Next Paragraph").click();
  await expect(page.locator("p[aria-current]")).toHaveText("कायदा");
  await expect(page.getByText("Position saved")).toBeVisible();
  await page.getByText("Today", { exact: true }).click();
  await page.reload();
  await page.getByRole("link", { name: /Terms/ }).click();
  await expect(page.getByLabel("Paragraph", { exact: true })).toHaveValue("2");
  await page.getByRole("navigation").getByText("Library").click();
  await page.getByLabel("Search by title").fill("xyz");
  await expect(page.getByText("No matching materials.")).toBeVisible();
  await page.getByText("Clear filters").click();
  await expect(page.getByText(/Contracts · Text/)).toBeVisible();
  await page.getByLabel("Manage Terms").click();
  await page.getByText("Delete", { exact: true }).click();
  await page.getByText("Confirm deletion").click();
  await expect(page.getByText(/start your library/)).toBeVisible();
});
test("bad PDF and failed storage write keep the form open", async ({
  page,
}) => {
  await open(page);
  await page.getByText("Add material").click();
  await page
    .locator("[type=file]")
    .setInputFiles({
      name: "Bad.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("bad"),
    });
  await page.getByText("Save and read").click();
  await expect(page.getByRole("alert")).toContainText("Invalid PDF");
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Draft");
  await page.getByLabel("Study text").fill("Unsaved reading");
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = function () {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.getByText("Save and read").click();
  await expect(page.getByRole("alert")).toContainText("Storage is full");
  await expect(page.getByLabel("Study text")).toHaveValue("Unsaved reading");
  await page.reload();
  await page.getByText("Open library").click();
  await expect(page.getByText(/start your library/)).toBeVisible();
});
test("mobile reflow, keyboard access and automated accessibility", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Add material")).toBeFocused();
  for (const action of ["home", "dialog", "reader"]) {
    if (action === "dialog") await page.keyboard.press("Enter");
    if (action === "reader") {
      await page.keyboard.press("Escape");
      await page.getByText("How to read a Bare Act").click();
      await expect(page.getByText("Position saved")).toBeVisible();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
});

test("the installed browser checks for a fresh app before using its offline copy", async ({
  page,
  context,
}) => {
  await open(page);
  await context.route("**/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "x-lawloop-network-test": "fresh" },
    });
  });
  const response = await page.reload();
  expect(await response?.headerValue("x-lawloop-network-test")).toBe("fresh");
  await context.unroute("**/");
  await expect(page.getByText("Offline ready")).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Good / })).toBeVisible();
});

test.describe("PDF reader load failure", () => {
  test.use({ serviceWorkers: "block" });

  test("reports a missing PDF reader separately from a storage failure", async ({
    page,
    context,
  }) => {
    await context.route("**/assets/pdf-*.js", (route) => route.abort());
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText("Study material");
    await page.goto("/");
    await page.getByText("Add material").click();
    await page.getByLabel("PDF file").setInputFiles({
      name: "Study.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    });
    await page.getByText("Save and read").click();
    await expect(page.getByRole("alert")).toHaveText(
      "The PDF reader could not load. Reload Lawloop, then choose the file again.",
    );
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "Study",
    );
    await expect(
      page.getByRole("dialog", { name: "Add material" }),
    ).toBeVisible();
  });
});
