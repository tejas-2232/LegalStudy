import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

const origin = "https://lawloop-test.supabase.co";
const account = "10000000-0000-0000-0000-000000000001";
const other = "20000000-0000-0000-0000-000000000002";
const sessionKey = "sb-lawloop-test-auth-token";
const email = "student@example.test";
const cardId = "personal-a1234567-1234-1234-1234-1234567890ab";

function session(user: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return JSON.stringify({
    access_token: "test-" + user,
    refresh_token: "test-refresh",
    expires_at: expiresAt,
    user: { id: user, email },
  });
}

type Row = {
  entry: { kind: string; row: { id: string } };
  path: string | null;
};
async function mockApi(
  context: BrowserContext,
  state: {
    generation: number;
    sourceDevice: string | null;
    verifiedAt: string | null;
    corrupt: boolean;
    readUnavailable?: boolean;
    writeError?: string;
    records: Row[];
    files: Map<string, { bytes: Buffer; type: string }>;
  },
) {
  await context.route(origin + "/**", async (route) => {
    const req = route.request();
    const owner =
      (await req.headerValue("authorization")) === "Bearer test-" + account;
    const path = new URL(req.url()).pathname;
    const json = (value: unknown, status = 200) =>
      route.fulfill({ json: value, status });
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (path.endsWith("/lawloop_read_library")) {
      if (state.readUnavailable) return json({ code: "08006" }, 503);
      return json(
        owner && state.generation
          ? {
              generation: state.generation,
              records: state.records,
              sourceDevice: state.sourceDevice,
              verifiedAt: state.verifiedAt,
            }
          : null,
      );
    }
    if (path.endsWith("/lawloop_write_library")) {
      if (state.writeError) return json({ code: state.writeError }, 400);
      const args = req.postDataJSON();
      if (!owner || args.expected_owner !== account)
        return json({ code: "42501" }, 403);
      if (args.base_generation !== state.generation)
        return json({ code: "40001" }, 409);
      for (const row of args.changes as Row[]) {
        state.records = state.records.filter(
          (r) =>
            r.entry.kind !== row.entry.kind ||
            r.entry.row.id !== row.entry.row.id,
        );
        state.records.push(row);
      }
      for (const { kind, id } of args.removals)
        state.records = state.records.filter(
          (r) => r.entry.kind !== kind || r.entry.row.id !== id,
        );
      state.sourceDevice ??= args.migration_device;
      return json(++state.generation);
    }
    if (path.endsWith("/lawloop_verify_library")) {
      const args = req.postDataJSON();
      if (
        !owner ||
        args.verifier === state.sourceDevice ||
        args.expected_generation !== state.generation
      )
        return json({ code: "22023" }, 400);
      state.verifiedAt = new Date().toISOString();
      return json(state.verifiedAt);
    }
    const filePath = path.split("/lawloop-library/")[1];
    if (filePath) {
      if (!owner) return json({}, 403);
      if (req.method() === "POST") {
        const contentType = (await req.headerValue("content-type"))!;
        const data = await new Request(req.url(), {
          method: "POST",
          headers: { "Content-Type": contentType },
          body: new Uint8Array(req.postDataBuffer()!),
        }).formData();
        const file = data.get("") as File;
        if (state.files.has(filePath))
          return json({ message: "Already exists" }, 409);
        state.files.set(filePath, {
          bytes: Buffer.from(await file.arrayBuffer()),
          type: file.type,
        });
        return json({ Key: "lawloop-library/" + filePath });
      }
      const file = state.files.get(filePath);
      if (!file) return json({}, 404);
      return route.fulfill({
        contentType: file.type,
        body:
          state.corrupt && filePath.includes("/note/")
            ? Buffer.from("bad audio")
            : file.bytes,
      });
    }
    return route.fulfill({ status: 404 });
  });
}

async function seedLegacy(page: Page) {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Synthetic first page");
  pdf.addPage().drawText("Synthetic second page");
  const pdfBytes = Array.from(await pdf.save());
  await page.evaluate(
    async ({ pdfBytes, cardId }) => {
      const module = "/src/storage/library.ts";
      const { db } = await import(module);
      const created = Date.now();
      const source = {
        id: "reading",
        title: "Contracts PDF",
        at: 2,
        unit: "Page",
      };
      const wav = new Uint8Array(48);
      const view = new DataView(wav.buffer);
      for (const [index, text] of [
        [0, "RIFF"],
        [8, "WAVEfmt "],
        [36, "data"],
      ] as const)
        wav.set(new TextEncoder().encode(text), index);
      view.setUint32(4, 40, true);
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, 8000, true);
      view.setUint32(28, 16000, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      view.setUint32(40, 4, true);
      const hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", Uint8Array.from(pdfBytes)),
        ),
        (value) => value.toString(16).padStart(2, "0"),
      ).join("");
      await db.subjects.put({
        id: "contracts",
        name: "Contracts",
        key: "contracts",
      });
      await db.materials.put({
        id: "reading",
        title: "Contracts PDF",
        subjectId: "contracts",
        kind: "PDF",
        count: 2,
        hash,
        bytes: pdfBytes.length,
        created,
      });
      await db.bodies.put({
        id: "reading",
        content: new Blob([Uint8Array.from(pdfBytes)], {
          type: "application/pdf",
        }),
      });
      await db.positions.put({ id: "reading", at: 2, opened: created });
      await db.notes.put({
        id: "note",
        title: "Contract recap",
        draft: false,
        subjectId: "contracts",
        created,
        revision: 1,
        language: "en-IN",
        transcript: "My source is page two.",
        source,
      });
      await db.recordings.put({
        id: "note",
        audio: new Blob([wav], { type: "audio/wav" }),
      });
      await db.personalCards.put({
        id: cardId,
        source,
        note: { id: "note", title: "Contract recap" },
        question: "Which page?",
        answer: "Page two",
        alternatives: ["Page one", "Page three", "Page four"],
        excerpt: "Synthetic passage",
        subject: "Contracts",
      });
      await db.reviews.put({ id: "review", cardId, at: created, rating: 3 });
      db.close();
    },
    { pdfBytes, cardId },
  );
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
}

test("transfer a browser library, read and verify it on another device, and preserve the local copy", async ({
  browser,
  context,
  page,
  baseURL,
}) => {
  const remote = {
    generation: 0,
    sourceDevice: null,
    verifiedAt: null,
    records: [],
    corrupt: false,
    files: new Map(),
  };
  await mockApi(context, remote);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await seedLegacy(page);
  await page.evaluate(({ key, auth }) => localStorage.setItem(key, auth), {
    key: sessionKey,
    auth: session(account),
  });
  await page.reload();
  await expect(page.getByText(/Upload 6 study items/)).toBeVisible();
  await page.getByRole("button", { name: "Upload my library" }).click();
  await expect(
    page.getByRole("heading", { name: "Continue reading" }),
  ).toBeVisible();
  expect(remote.records).toHaveLength(6);
  await expect(
    page
      .getByRole("region", { name: "Cards due" })
      .getByText("40", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Reviewed this week" })
      .getByText("1", { exact: true }),
  ).toBeVisible();

  const second = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await mockApi(second, remote);
    await second.addInitScript(
      ({ key, auth }) => localStorage.setItem(key, auth),
      {
        key: sessionKey,
        auth: session(account),
      },
    );
    const phone = await second.newPage();
    await phone.goto(baseURL!);
    await expect(
      phone
        .getByRole("region", { name: "Cards due" })
        .getByText("40", { exact: true }),
    ).toBeVisible();
    await expect(
      phone
        .getByRole("region", { name: "Reviewed this week" })
        .getByText("1", { exact: true }),
    ).toBeVisible();
    await phone.getByRole("link", { name: "Take the tour" }).tap();
    await expect(
      phone.getByRole("heading", { name: "Read your study material" }),
    ).toBeVisible();
    await phone.getByRole("link", { name: "Skip tour" }).tap();
    await expect(
      phone.getByRole("link", { name: "Take the tour" }),
    ).toHaveCount(0);
    await phone.getByRole("link", { name: /Contracts PDF.*Page 2/ }).tap();
    await expect(phone.getByLabel("Page", { exact: true })).toHaveValue("2");
    await expect(phone.getByText("Position saved")).toBeVisible();

    await phone.getByRole("link", { name: "Notes", exact: true }).click();
    await phone.getByRole("button", { name: /Contract recap/ }).click();
    await expect(phone.getByLabel("Transcript (optional)")).toHaveValue(
      "My source is page two.",
    );
    await expect(
      phone.getByRole("link", { name: /Contracts PDF/ }),
    ).toHaveAttribute("href", "#/read/reading/2");
    await expect
      .poll(() =>
        phone
          .locator("audio")
          .evaluate((audio: HTMLAudioElement) => audio.duration),
      )
      .toBeGreaterThan(0);
    await phone.getByRole("button", { name: "Close", exact: true }).click();

    await phone.getByRole("link", { name: "Flashcards", exact: true }).click();
    await phone
      .getByRole("combobox", { name: "Question set" })
      .selectOption({ label: "My cards" });
    await expect(phone.getByText(/1 of 1 studied/)).toBeVisible();

    await openSettings(phone);
    remote.corrupt = true;
    await phone.getByRole("button", { name: "Verify transfer" }).click();
    await expect(phone.getByRole("alert")).toHaveText(
      "A study file did not match the saved copy.",
    );
    expect(remote.verifiedAt).toBeNull();
    remote.corrupt = false;
    await phone.getByRole("button", { name: "Verify transfer" }).click();
    await expect(phone.getByText(/Verified on another browser/)).toBeVisible();
    await phone.getByRole("button", { name: "Close", exact: true }).click();
    await phone.getByRole("link", { name: "Today", exact: true }).click();
    await phone.getByRole("button", { name: "Add material" }).click();
    const newPdf = await PDFDocument.create();
    newPdf.addPage().drawText("Synthetic new PDF");
    await phone.getByLabel("PDF file").setInputFiles({
      name: "New reading from phone.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await newPdf.save()),
    });
    await phone.getByRole("button", { name: "Save and read" }).click();
    await expect(phone.getByText("Position saved")).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("link", { name: /New reading from phone/ }),
    ).toBeVisible();
    await page.getByRole("link", { name: /New reading from phone/ }).click();
    await expect(page.locator("canvas")).toHaveAttribute(
      "aria-label",
      "Page 1",
    );
    await openSettings(page);
    await expect(page.getByText(/Verified on another browser/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Download full backup" }),
    ).toHaveCount(0);
    const local = await page.evaluate(async () => {
      const module = "/src/storage/library.ts";
      const { db } = await import(module);
      return [
        await db.materials.count(),
        await db.recordings.count(),
        await db.reviews.count(),
      ];
    });
    expect(local).toEqual([1, 1, 1]);

    await page.evaluate(({ key, auth }) => localStorage.setItem(key, auth), {
      key: sessionKey,
      auth: session(other),
    });
    await page.reload();
    await expect(page.getByText(/linked to another account/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Upload my library" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Keep studying on this browser" }),
    ).toHaveCount(0);
    await expect(page.getByText("Contracts PDF")).toHaveCount(0);
  } finally {
    await second.close();
  }
});

test("continue on this browser when online setup or transfer fails, then retry with local edits", async ({
  context,
  page,
}) => {
  const remote = {
    generation: 0,
    sourceDevice: null,
    verifiedAt: null,
    records: [] as Row[],
    corrupt: false,
    files: new Map(),
    readUnavailable: true,
    writeError: "23514",
  };
  await mockApi(context, remote);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await seedLegacy(page);
  await page.evaluate(({ key, auth }) => localStorage.setItem(key, auth), {
    key: sessionKey,
    auth: session(account),
  });
  await page.reload();
  await expect(page.getByRole("alert")).toHaveText(
    /Could not reach your online library/,
  );
  const keepStudying = page.getByRole("button", {
    name: "Keep studying on this browser",
  });
  await keepStudying.click();
  await expect(
    page.getByRole("link", { name: /Contracts PDF.*Page 2/ }),
  ).toBeVisible();
  expect(remote.files.size).toBe(0);
  expect(remote.generation).toBe(0);

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.getByLabel("Title").fill("Reading saved here");
  await page
    .getByLabel("Study text")
    .fill("Saved while online setup was unavailable.");
  await page.getByRole("button", { name: "Save and read" }).click();
  await expect(page.getByText("Position saved")).toBeVisible();
  await openSettings(page);
  await expect(
    page.getByRole("button", { name: "Download full backup" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Studying on this browser" }),
  ).toBeVisible();

  remote.readUnavailable = false;
  await page.getByRole("button", { name: "Open online library setup" }).click();
  const upload = page.getByRole("button", { name: "Upload my library" });
  await upload.click();
  await expect(page.getByRole("alert")).toHaveText(
    "Could not save your online library. Supabase error 23514.",
  );
  expect(remote.generation).toBe(0);

  await keepStudying.click();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Reading saved here")).toBeVisible();
  await openSettings(page);
  await page.getByRole("button", { name: "Open online library setup" }).click();
  remote.writeError = "";
  await upload.click();
  await expect(page.getByText("Reading saved here")).toBeVisible();
  expect(remote.generation).toBe(1);
  expect(
    remote.records.filter(({ entry }) => entry.kind === "document"),
  ).toHaveLength(2);
});
