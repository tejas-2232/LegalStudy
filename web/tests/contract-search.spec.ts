import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "@playwright/test";

const origin = "https://lawloop-test.supabase.co";
const actPdf =
  "https://cdn.jsdelivr.net/gh/Hero0p/CourtClerk@3b280be33d03b4ee49c6ed1f01c1cddb3ddf70e2/docs/civil/indian-contract-act-1872.pdf";
const finderPassage = {
  reference: "71",
  heading: "Responsibility of a finder of goods",
  excerpt:
    "A person who finds goods belonging to another, and takes them into his custody, is subject to the same responsibility as a bailee.",
  pdf_page: 29,
  source_url: actPdf + "#page=29",
};

async function signIn(context: BrowserContext) {
  await context.addInitScript(() => {
    localStorage.setItem(
      "sb-lawloop-test-auth-token",
      JSON.stringify({
        access_token: "contract-search-test",
        refresh_token: "contract-search-refresh",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: {
          id: "10000000-0000-0000-0000-000000000001",
          email: "learner@example.test",
        },
      }),
    );
  });
  await context.route(origin + "/rest/v1/rpc/lawloop_read_library", (route) =>
    route.fulfill({
      json: {
        generation: 1,
        sourceDevice: null,
        verifiedAt: null,
        records: [],
      },
    }),
  );
}

test("a keyboard search on a laptop opens the exact citation page", async ({
  page,
  context,
}, testInfo) => {
  await signIn(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.route(
    origin + "/rest/v1/rpc/lawloop_search_contract_act",
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(await route.request().headerValue("authorization")).toBe(
        "Bearer contract-search-test",
      );
      expect(route.request().postDataJSON()).toEqual({
        search_text: "Section 71",
      });
      await route.fulfill({ json: [finderPassage] });
    },
  );
  await page.goto("/#/flashcards");
  await page
    .getByRole("link", { name: "Search the Indian Contract Act" })
    .click();
  const input = page.getByRole("searchbox", {
    name: "Section number or keywords",
  });
  await input.fill("Section 71");
  await input.press("Enter");
  await expect(page.getByText("1 matching excerpt")).toBeVisible();
  await expect(
    page.getByText(finderPassage.excerpt, { exact: true }),
  ).toBeVisible();
  const citation = page.getByRole("link", {
    name: /PDF page 29: open section 71 in the source PDF/,
  });
  await expect(citation).toHaveAttribute("href", actPdf + "#page=29");
  await expect(citation).toHaveAttribute("target", "_blank");
  await expect(citation).toHaveAttribute("rel", "noreferrer");
  expect(page.url()).toMatch(/#\/contract-act$/);
  await page.screenshot({
    path: testInfo.outputPath("contract-search-laptop.png"),
  });
  await context.route(actPdf, (route) =>
    route.fulfill({ contentType: "text/html", body: "Source PDF fixture" }),
  );
  const [sourceTab] = await Promise.all([
    page.waitForEvent("popup"),
    citation.click(),
  ]);
  await expect(sourceTab).toHaveURL(actPdf + "#page=29");
});

test.describe("Contract Act search on a touch-enabled phone", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });

  test("tap an example, recover from a failed search, and show a useful empty result", async ({
    page,
    context,
  }, testInfo) => {
    await signIn(context);
    let missingSetup = true;
    await context.route(
      origin + "/rest/v1/rpc/lawloop_search_contract_act",
      async (route) => {
        const term = route.request().postDataJSON().search_text;
        if (missingSetup) {
          missingSetup = false;
          await route.fulfill({ status: 404, json: { code: "PGRST202" } });
        } else if (term === "Section 71") {
          await route.fulfill({ json: [finderPassage] });
        } else if (term === "Section 73") {
          await route.fulfill({ json: [{ ...finderPassage, pdf_page: 31 }] });
        } else {
          await route.fulfill({ json: [] });
        }
      },
    );
    await page.goto("/#/features");
    await page.getByRole("link", { name: "Search the Act" }).tap();
    const example = page.getByRole("button", {
      name: "Section 71",
      exact: true,
    });
    await example.tap();
    await expect(page.getByRole("alert")).toHaveText(
      "Contract Act search is still being set up for this site.",
    );
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    await expect(page.getByText("1 matching excerpt")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    const axe = await new AxeBuilder({ page })
      .include(".contractSearch")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map(({ id }) => id)).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath("contract-search-phone.png"),
      fullPage: true,
    });

    const input = page.getByRole("searchbox");
    await input.fill("Section 73");
    await input.press("Enter");
    await expect(page.getByRole("alert")).toHaveText(
      "The search citations could not be loaded. Try again.",
    );
    await expect(
      page.getByRole("link", { name: /in the source PDF/ }),
    ).toHaveCount(0);

    await input.fill("criminal stalking");
    await input.press("Enter");
    await expect(
      page.getByText(
        "No matching excerpts. Try fewer words or a section number.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /in the source PDF/ }),
    ).toHaveCount(0);
  });
});
