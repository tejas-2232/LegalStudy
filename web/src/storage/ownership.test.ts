import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { addMaterial, db, getBody, linkLocalLibrary } from "./library";

test("linking preserves study material and concurrent accounts cannot take over the library", async () => {
  const document = await addMaterial("Contract", "", "Original text");
  const results = await Promise.allSettled([
    linkLocalLibrary("project|first"),
    linkLocalLibrary("project|second"),
  ]);
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  const owner = await db.ownership.get("library");
  expect(owner).toBeDefined();
  await linkLocalLibrary(owner!.account);
  expect((await getBody(document))?.content).toEqual(["Original text"]);
  expect(await db.ownership.count()).toBe(1);
});
