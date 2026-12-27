import { env, pipeline } from "@huggingface/transformers";
import type { Language } from "../../storage/notes";

// Only same-origin, pinned assets. Workbox caches the model separately from the reader.
const root = self.location.origin;
env.allowRemoteModels = false;
env.allowLocalModels = true;
// The registry probes local metadata only for relative paths.
env.localModelPath = import.meta.env.DEV
  ? "/node_modules/sts-whisper-base/models/"
  : "/speech-v1/";
env.useBrowserCache = false;
env.useWasmCache = false;
const wasm = env.backends.onnx.wasm!;
wasm.numThreads = 1;
const runtime =
  root +
  (import.meta.env.DEV
    ? "/node_modules/onnxruntime-web/dist/"
    : "/speech-v1/") +
  "ort-wasm-simd-threaded";
wasm.wasmPaths = { mjs: runtime + ".mjs", wasm: runtime + ".wasm" };

self.onmessage = async ({
  data,
}: {
  data: { samples: Float32Array; language: Language };
}) => {
  let phase = "loading";
  try {
    const recognize = await pipeline(
      "automatic-speech-recognition",
      "Xenova/whisper-base",
      { device: "wasm", dtype: "q8", local_files_only: true },
    );
    phase = "transcribing";
    self.postMessage({ phase });
    const options = {
      language: data.language.slice(0, 2),
      chunk_length_s: 25,
      stride_length_s: 4,
    };
    const original = await recognize(data.samples, {
      ...options,
      task: "transcribe",
    });
    const transcript = original.text.trim();
    let english = transcript;
    if (data.language !== "en-IN") {
      phase = "translating";
      self.postMessage({ phase });
      const translated = await recognize(data.samples, {
        ...options,
        task: "translate",
      });
      english = translated.text.trim();
    }
    if (!transcript || !english) throw new Error("No words detected");
    self.postMessage({ phase: "done", transcript, english });
  } catch {
    self.postMessage({ phase: "failed", loading: phase === "loading" });
  }
};
