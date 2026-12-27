import type { Language, Source } from "../../storage/notes";
import { getBody } from "../../storage/library";
import { guides } from "../library/guides";

function numbers(text: string) {
  return [
    ...new Set(
      text
        .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
        .match(/\d+/g) ?? [],
    ),
  ].sort();
}
export function draftProblem(
  language: Language,
  transcript: string,
  english: string,
) {
  if (
    !english.trim() ||
    !/[a-z]/i.test(english) ||
    /[\u0900-\u097f]/.test(english)
  )
    return "The draft did not translate fully into English.";
  if (language !== "en-IN" && !/[\u0900-\u097f]/.test(transcript))
    return "The transcript may have used the wrong language.";
  if (
    /(?:^|\s)(\S+)(?:\s+\1){2,}(?:\s|$)/iu.test(transcript) ||
    /(.{12,90})[, .]{1,5}\1/i.test(english)
  )
    return "Repeated words suggest the recording was misheard.";
  if (numbers(transcript).join() !== numbers(english).join())
    return "The numbers in the transcript and English draft differ.";
  return "";
}

export function missingNumbers(english: string, source: string) {
  const found = new Set(numbers(source));
  return numbers(english).filter((n) => !found.has(n));
}

export async function readPassage(source: Source) {
  const guide = guides.find((g) => g.id === source.id);
  if (guide) return guide.steps[source.at - 1];
  const body = await getBody(source.id);
  if (!body) return "";
  if (Array.isArray(body.content)) return body.content[source.at - 1];
  const { openPdf } = await import("../library/pdf");
  const task = openPdf(await body.content.arrayBuffer());
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(source.at);
    const result = await page.getTextContent();
    return result.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
  } finally {
    await task.destroy();
  }
}
