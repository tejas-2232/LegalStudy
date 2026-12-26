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
  let stopCaptions: (() => void) | undefined;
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
    stopCaptions?.();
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
  recorder.onstop = () => {
    interrupted ||= !stopping;
    stop();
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
      stopCaptions?.();
    },
    resume() {
      recorder.resume();
      listen();
    },
  };
}
