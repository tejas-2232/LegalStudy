import type { Language } from "../../storage/notes";

interface DeviceTranslator {
  translate(text: string): Promise<string>;
  destroy(): void;
}
type Pair = { sourceLanguage: string; targetLanguage: string };
interface TranslationService {
  availability(options: Pair): Promise<string>;
  create(options: Pair & { signal: AbortSignal }): Promise<DeviceTranslator>;
}
export const translator = (
  window as Window & { Translator?: TranslationService }
).Translator;
export async function translateText(
  text: string,
  language: Language,
  signal: AbortSignal,
) {
  if (language === "en-IN") return text;
  const pair = { sourceLanguage: language.slice(0, 2), targetLanguage: "en" };
  if (!translator || (await translator.availability(pair)) === "unavailable")
    throw Error();
  signal.throwIfAborted();
  const model = await translator.create({ ...pair, signal });
  try {
    return (await model.translate(text)).trim();
  } finally {
    model.destroy();
  }
}
