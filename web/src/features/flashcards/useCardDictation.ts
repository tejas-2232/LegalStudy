import { useEffect, useRef, useState } from "react";
import { record } from "../notes/recorder";
import { draftProblem } from "../notes/review";
import { createSpeechWorker, decodeSpeech } from "../notes/speechAudio";
import type { Language } from "../../storage/notes";

type DictationSession = { stop?: () => void; worker?: Worker; timer?: number };

export function useCardDictation(
  onText: (index: number, text: string) => void,
) {
  const [field, setField] = useState<number>();
  const [phase, setPhase] = useState<"request" | "recording" | "processing">();
  const [error, setError] = useState("");
  const [audio, setAudio] = useState("");
  const session = useRef<DictationSession | undefined>(undefined);
  const playback = useRef("");
  function cancel() {
    const active = session.current;
    session.current = undefined;
    if (!active) return;
    window.clearTimeout(active.timer);
    active.stop?.();
    active.worker?.terminate();
  }

  useEffect(
    () => () => {
      cancel();
      if (playback.current) URL.revokeObjectURL(playback.current);
    },
    [],
  );

  function stop() {
    if (!session.current?.stop) return;
    window.clearTimeout(session.current.timer);
    setPhase("processing");
    session.current.stop();
  }

  async function start(index: number, language: Language) {
    if (session.current) return;
    const active: DictationSession = {};
    session.current = active;
    setField(index);
    setPhase("request");
    setError("");
    if (playback.current) URL.revokeObjectURL(playback.current);
    playback.current = "";
    setAudio("");

    function finish(reason = "") {
      if (session.current !== active) return;
      cancel();
      setPhase(undefined);
      setError(reason);
    }

    async function transcribe(blob: Blob) {
      if (session.current !== active) return;
      setPhase("processing");
      if (blob.size) {
        playback.current = URL.createObjectURL(blob);
        setAudio(playback.current);
      }
      try {
        const samples = await decodeSpeech(blob);
        if (session.current !== active) return;
        const worker = createSpeechWorker();
        active.worker = worker;
        worker.onmessage = ({ data }) => {
          if (session.current !== active) return;
          if (data.phase === "done") {
            const problem = draftProblem(
              language,
              data.transcript,
              data.english,
            );
            if (problem) finish(problem + " Try a shorter recording.");
            else if (data.english.length > 500)
              finish("Try a shorter answer, up to 500 characters.");
            else {
              onText(index, data.english.trim());
              finish();
            }
          } else if (data.phase === "failed") {
            finish(
              data.loading
                ? "The speech model could not load. Connect to download it on first use."
                : "Could not recognize speech. Listen to the recording and try again.",
            );
          }
        };
        worker.onerror = () =>
          finish("Speech processing stopped. Try a shorter recording.");
        worker.postMessage({ samples, language }, [samples.buffer]);
      } catch {
        finish(
          "No audible speech was captured. Check your microphone and try again.",
        );
      }
    }

    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session.current !== active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const controller = record(
        stream,
        language,
        false,
        () => {},
        () => {},
        transcribe,
      );
      active.stop = controller.stop;
      active.timer = window.setTimeout(stop, 30_000);
      setPhase("recording");
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      finish(
        "Could not start recording. Allow microphone access and try again.",
      );
    }
  }

  return {
    field,
    phase,
    error,
    audio,
    start,
    stop,
    cancel() {
      cancel();
      setPhase(undefined);
      setError("");
    },
  };
}
