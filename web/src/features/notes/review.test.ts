import { test, expect } from "vitest";
import { draftProblem, missingNumbers } from "./review";
test("rejects wrong scripts, repetition and changing numbers", () => {
  expect(draftProblem("mr-IN", "aas mi kaayat", "I will go")).toContain(
    "language",
  );
  expect(
    draftProblem(
      "hi-IN",
      "यह पर पर पर पर पून ता",
      "The same goes for the same.",
    ),
  ).toContain("Repeated");
  expect(draftProblem("hi-IN", "अनुच्छेद १४", "Article 15")).toContain("numbers");
  expect(draftProblem("mr-IN", "अनुच्छेद १४", "Article 14")).toBe("");
  expect(draftProblem("en-IN", "My notes", "My notes")).toBe("");
});
test("compares whole numbers across numeral systems without treating substrings as matches", () => {
  expect(missingNumbers("Article 14, 21, 21 and 7", "१४ and 217")).toEqual([
    "21",
    "7",
  ]);
});
