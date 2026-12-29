import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:4175" });

test("a linked browser shows a readable sign-in page after signing out", async ({
  context,
  page,
}, testInfo) => {
  const authOrigin = "https://lawloop-test.supabase.co";
  const session = {
    access_token: "synthetic-access-token",
    refresh_token: "synthetic-refresh-token",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: "10000000-0000-0000-0000-000000000001",
      email: "learner@example.test",
    },
  };
  await context.addInitScript((session) => {
    if (!sessionStorage.getItem("signed-in-fixture")) {
      localStorage.setItem(
        "sb-lawloop-test-auth-token",
        JSON.stringify(session),
      );
      sessionStorage.setItem("signed-in-fixture", "true");
    }
  }, session);
  await context.route(authOrigin + "/auth/v1/logout**", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.goto("/#/library");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Link this local library" }).click();
  await page.getByRole("button", { name: "Confirm link" }).click();
  await expect(page.getByText("Local library linked.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  const heading = page.getByRole("heading", { name: "Welcome back" });
  const signIn = page.getByRole("button", { name: "Continue with Google" });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByText(/still saved in this browser/)).toBeVisible();

  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(signIn).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await signIn.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    if (width !== 320)
      await page.screenshot({
        path: testInfo.outputPath("welcome-" + width + ".png"),
      });
  }

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await page.setViewportSize({ width: 320, height: 700 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });

  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map(({ id }) => id)).toEqual([]);
  await page.keyboard.press("Tab");
  await expect(signIn).toBeFocused();

  await context.route(authOrigin + "/auth/v1/authorize?**", (route) =>
    route.fulfill({
      status: 302,
      headers: {
        location: "http://localhost:4175/?error=access_denied#/library",
      },
    }),
  );
  await Promise.all([
    page.waitForRequest((request) =>
      request
        .url()
        .startsWith(authOrigin + "/auth/v1/authorize?provider=google"),
    ),
    page.keyboard.press("Enter"),
  ]);
  await expect(page.getByRole("alert")).toHaveText(
    "Google sign-in did not complete. Please try again.",
  );
  await expect(signIn).toBeEnabled();
});
