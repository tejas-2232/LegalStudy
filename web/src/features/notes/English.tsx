import { useEffect, useRef, useState } from "react";
import { Languages, Volume2 } from "lucide-react";
import { languages, type Language, type Note } from "../../storage/notes";

import { draftProblem } from "./review";
import { SourceCheck } from "./SourceCheck";
import { translateText, translator } from "./translate";

async function decode(audio: Blob) {
  const context = new OfflineAudioContext(1, 1, 16000);
  const buffer = await context.decodeAudioData(await audio.arrayBuffer());
  const samples = buffer.getChannelData(0);
  if (
    samples.length < 8000 ||
    !samples.some((sample) => Math.abs(sample) > 0.005)
  )
    throw Error();
  return samples;
}

function Speak({ text }: { text: string }) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => window.speechSynthesis?.cancel(), [text]);
  function read() {
    const speech = window.speechSynthesis;
    const voices = speech
      ?.getVoices()
      .filter((v) => v.localService && /^en[-_]/i.test(v.lang));
    if (!voices?.length) {
      setError("Install an English voice on this device to read aloud.");
      return;
    }
    if (reading) {
      speech.cancel();
      setReading(false);
      return;
    }
    setError("");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voices.find((v) => v.lang === "en-IN") ?? voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 0.9;
    utterance.onend = () => setReading(false);
    utterance.onerror = (e) => {
      setReading(false);
      if (!["interrupted", "canceled"].includes(e.error))
        setError("Unable to read aloud on this device.");
    };
    speech.speak(utterance);
    setReading(true);
  }
  return (
    <>
      <button onClick={read}>
        <Volume2 />
        {reading ? "Stop reading" : "Read English aloud"}
      </button>
      {error && <small role="alert">{error}</small>}
    </>
  );
}

export function English({
  note,
  audio,
  change,
  onReview,
}: {
  note: Note;
  audio: Blob;
  change: (values: Partial<Note>) => void;
  onReview: (reviewing: boolean) => void;
}) {
  const language = note.language;
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const worker = useRef<Worker | null>(null);
  const translation = useRef<AbortController | null>(null);
  const [candidate, setCandidate] = useState<{
    transcript: string;
    english: string;
  }>();
  useEffect(() => {
    onReview(Boolean(status || candidate));
  }, [status, candidate, onReview]);
  const problem = candidate
    ? draftProblem(language, candidate.transcript, candidate.english)
    : "";
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
      translation.current?.abort();
    },
    [],
  );
  async function fromTranscript() {
    const controller = new AbortController();
    translation.current = controller;
    setError("");
    setStatus("Preparing English from the transcript…");
    try {
      const english = await translateText(
        note.transcript,
        language,
        controller.signal,
      );
      if (!controller.signal.aborted)
        setCandidate({ transcript: note.transcript, english });
    } catch {
      if (!controller.signal.aborted)
        setError(
          "On-device translation for this language is unavailable. Try creating a note from the audio.",
        );
    } finally {
      if (translation.current === controller) {
        translation.current = null;
        setStatus("");
      }
    }
  }
  function cancel() {
    translation.current?.abort();
    translation.current = null;
    worker.current?.terminate();
    worker.current = null;
    setStatus("");
  }
  async function run() {
    setError("");
    setStatus("Preparing audio…");
    let engine: Worker | undefined;
    try {
      engine = new Worker(new URL("./speech.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = engine;
      engine.onerror = () => {
        if (engine !== worker.current) return;
        cancel();
        setError(
          "Speech processing stopped. Try a shorter recording on a laptop.",
        );
      };
      engine.onmessage = ({ data }) => {
        if (engine !== worker.current) return;
        if (data.phase === "transcribing") setStatus("Writing the transcript…");
        if (data.phase === "translating") setStatus("Translating to English…");
        if (data.phase === "failed") {
          cancel();
          setError(
            data.loading
              ? "Unable to load the speech model. Check your connection and available memory."
              : "Could not recognise speech. Listen to your recording and try a different language.",
          );
        }
        if (data.phase === "done") {
          cancel();
          setCandidate({ transcript: data.transcript, english: data.english });
        }
      };
      const samples = await decode(audio);
      if (engine !== worker.current) return;
      setStatus("Loading the on-device model…");
      engine.postMessage({ samples, language }, [samples.buffer]);
    } catch {
      if (engine && engine !== worker.current) return;
      cancel();
      setError(
        "Could not process the recording. Check for audible speech and try again in a supported browser.",
      );
    }
  }
  return (
    <>
      {!candidate && !status && note.english !== undefined && (
        <>
          <label>
            English study note
            <textarea
              rows={5}
              value={note.english}
              onChange={(e) => change({ english: e.target.value })}
            />
          </label>
          {note.source && (
            <SourceCheck source={note.source} english={note.english} />
          )}
          <small>
            Personal draft. Check the wording against your source before
            revision.
          </small>
          {note.english.trim() && <Speak text={note.english} />}
        </>
      )}
      <div className="translate">
        {!candidate && (
          <label>
            Main spoken language
            <select
              value={language}
              disabled={!!status}
              onChange={(e) => change({ language: e.target.value as Language })}
            >
              {Object.entries(languages).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!candidate && !status && (
          <>
            <small>
              Choose your main language. Short, single-language clips work best.
              Hindi, Marathi and mixed speech are experimental.
            </small>
            {note.transcript.trim() && (language === "en-IN" || translator) && (
              <>
                <button onClick={fromTranscript}>
                  {language === "en-IN"
                    ? "Use English transcript"
                    : "Translate transcript"}
                </button>
                {language !== "en-IN" && (
                  <small>Your browser may download a translation pack.</small>
                )}
              </>
            )}
            <small>
              Speech processing runs here and may take several minutes. First
              use downloads about 95 MB.
            </small>
            <button onClick={run}>
              <Languages size={21} />
              Create English note
            </button>
          </>
        )}
        {status && (
          <>
            <p role="status">{status}</p>
            <button onClick={cancel}>Cancel processing</button>
          </>
        )}
        {error && <small role="alert">{error}</small>}
        {candidate && (
          <>
            <h3>Check the draft</h3>
            {(problem || language !== "en-IN") && (
              <>
                <small>Heard</small>
                <p lang={language}>{candidate.transcript}</p>
              </>
            )}
            {problem ? (
              <p role="alert">
                {problem} Try a shorter clip or change the language.
              </p>
            ) : (
              <>
                <small>English revision points</small>
                <ul>
                  {candidate.english
                    .split(/(?<=[.!?])\s+(?=[A-Z])/)
                    .map((point, index) => (
                      <li key={index}>{point}</li>
                    ))}
                </ul>
                <Speak text={candidate.english} />
                {note.source && (
                  <SourceCheck
                    source={note.source}
                    english={candidate.english}
                  />
                )}
                <small>
                  Check legal terms and numbers against your reading. The draft
                  can miss or change words.
                  {(note.english || note.transcript) &&
                    " Using it replaces the transcript and English text in the editor."}
                </small>
                <button
                  className="primary"
                  onClick={() => {
                    change({ ...candidate, language });
                    setCandidate(undefined);
                  }}
                >
                  Use draft
                </button>
              </>
            )}
            <button onClick={() => setCandidate(undefined)}>
              {problem ? "Keep recording only" : "Discard English draft"}
            </button>
          </>
        )}
      </div>
    </>
  );
}
