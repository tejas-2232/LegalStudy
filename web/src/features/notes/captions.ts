import type { Language } from "../../storage/notes";

interface Recognition {
  lang: string;
  continuous: boolean;
  onresult: (event: { results: SpeechResults; resultIndex: number }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}
type SpeechResults = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type Engine = new () => Recognition;
const browser = window as Window & {
  SpeechRecognition?: Engine;
  webkitSpeechRecognition?: Engine;
};
export const speechEngine =
  browser.SpeechRecognition ?? browser.webkitSpeechRecognition;

export function startCaptions(
  language: Language,
  append: (part: string) => void,
  failed: () => void,
) {
  if (!speechEngine) return;
  const recognition = new speechEngine();
  let stopped = false;
  recognition.lang = language;
  recognition.continuous = true;
  recognition.onresult = ({ results, resultIndex }) => {
    for (let i = resultIndex; i < results.length; i++) {
      if (results[i].isFinal) append(results[i][0].transcript.trim());
    }
  };
  recognition.onerror = recognition.onend = () => {
    if (!stopped) failed();
  };
  recognition.start();
  return () => {
    stopped = true;
    try {
      recognition.stop();
    } catch {
      /* The browser may already have ended recognition. */
    }
  };
}
