import { startCaptions } from "./captions";
import type { Language } from "../../storage/notes";

export const maxSeconds = 300;
export function record(
  stream: MediaStream,
  language: Language,
  captions: boolean,
  onCaption: (text: string) => void,
  onCaptionError: () => void,
  finish: (audio: Blob, interrupted: boolean) => void,
) {
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  let interrupted = false;
  let stopping = false;
  let stopCaptions: ReturnType<typeof startCaptions>;
  const pending: Promise<void>[] = [];
  function endCaptions() {
    if (!stopCaptions) return;
    pending.push(stopCaptions());
    stopCaptions = undefined;
  }
  function listen() {
    if (!captions) return;
    try {
      stopCaptions = startCaptions(language, onCaption, onCaptionError);
    } catch {
      onCaptionError();
    }
  }
  function stop() {
    if (stopping) return;
    stopping = true;
    endCaptions();
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.onerror = () => {
    interrupted = true;
    stop();
  };
  recorder.onstop = async () => {
    interrupted ||= !stopping;
    stop();
    await Promise.all(pending);
    finish(
      new Blob(chunks, { type: chunks[0]?.type || recorder.mimeType }),
      interrupted,
    );
  };
  recorder.start(1000);
  listen();
  return {
    stop,
    pause() {
      recorder.pause();
      endCaptions();
    },
    resume() {
      recorder.resume();
      listen();
    },
  };
}
