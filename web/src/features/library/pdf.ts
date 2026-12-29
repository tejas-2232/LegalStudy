import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { LibraryError } from "../../storage/library";

GlobalWorkerOptions.workerSrc = worker;
export function openPdf(data: ArrayBuffer) {
  const base =
    location.origin +
    (import.meta.env.DEV ? "/node_modules/pdfjs-dist/" : "/pdf/");
  const task = getDocument({
    data,
    cMapUrl: base + "cmaps/",
    standardFontDataUrl: base + "standard_fonts/",
    wasmUrl: base + "wasm/",
    iccUrl: base + "iccs/",
    maxImageSize: 24000000,
    stopAtErrors: true,
  });
  task.onPassword = () => {
    void task.destroy();
  };
  return task;
}
export async function inspectPdf(data: ArrayBuffer) {
  const task = openPdf(data);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const failed = new Promise<never>((_, reject) => {
    task.onPassword = () =>
      reject(new LibraryError("Choose a PDF without password protection."));
    timeout = setTimeout(
      () =>
        reject(
          new LibraryError(
            "This PDF took too long to open. Try a smaller copy.",
          ),
        ),
      30000,
    );
  });
  try {
    const doc = await Promise.race([task.promise, failed]);
    if (doc.numPages > 300)
      throw new LibraryError("Choose a shorter PDF, up to 300 pages.");
    await Promise.race([doc.getPage(1), failed]);
    return doc.numPages;
  } catch (e) {
    if (e instanceof LibraryError) throw e;
    throw new LibraryError(
      "Could not read this PDF. Check the file and try again.",
    );
  } finally {
    clearTimeout(timeout);
    await task.destroy().catch(() => {});
  }
}
