import { useEffect, useRef, useState } from "react";
import {
  cloudEnabled,
  useOnlineStudy,
  useStudyQuery,
} from "../../storage/cloud";
import {
  Mic,
  Pause,
  Play,
  Square,
  Download,
  BookOpen,
  AudioLines,
} from "lucide-react";
import { CardComposer } from "../flashcards/CardComposer";
import { English } from "./English";
import { Dialog } from "../../ui/Dialog";
import { message, type Subject, type Library } from "../../storage/library";
import {
  saveDraft,
  saveNote,
  deleteNote,
  getRecording,
  getNote,
  listNotes,
  languages,
  type Note,
  type Language,
  type Source,
} from "../../storage/notes";
import { speechEngine } from "./captions";
import { record, maxSeconds } from "./recorder";
import "./notes.css";

type Setup = { subjects: Subject[]; source?: Source; subjectId?: string };
type Session = { note: Note; audio: Blob };
const dateLabel = (created: number) =>
  new Date(created).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function languagePreference(): Language {
  try {
    const value = localStorage.getItem("voiceLanguage");
    return value === "mr-IN" || value === "hi-IN" ? value : "en-IN";
  } catch {
    return "en-IN";
  }
}

function SubjectPicker({
  subjects,
  value,
  onChange,
}: {
  subjects: Subject[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      Subject
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Unassigned</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function AudioPlayer({ audio, title }: { audio: Blob; title: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(audio);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [audio]);
  const extension = audio.type.includes("mp4")
    ? "m4a"
    : audio.type.includes("ogg")
      ? "ogg"
      : "webm";
  return url ? (
    <>
      <audio src={url} controls aria-label="Play recording" />
      <a download={title + "." + extension} href={url}>
        <Download size={18} />
        Download audio
      </a>
    </>
  ) : null;
}

function Editor({
  session,
  subjects,
  close,
  warning,
}: {
  session: Session;
  subjects: Subject[];
  close: () => void;
  warning?: string;
}) {
  const [note, setNote] = useState(session.note);
  const [error, setError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [makingCard, setMakingCard] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  function canLeave() {
    const initial = session.note;
    const edited =
      note.title !== initial.title ||
      note.transcript !== initial.transcript ||
      note.english !== initial.english ||
      note.subjectId !== initial.subjectId;
    return (
      !busy &&
      (!edited ||
        window.confirm(
          "Discard unsaved edits? The saved recording will remain in Notes.",
        ))
    );
  }
  async function submit() {
    setBusy(true);
    try {
      if (deleting) await deleteNote(note);
      else await saveNote(note);
      close();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  if (makingCard) {
    const original = session.note;
    const english =
      original.english ||
      (original.language === "en-IN" ? original.transcript : "");
    return (
      <CardComposer
        close={() => setMakingCard(false)}
        origin={{
          source: original.source,
          note: { id: original.id, title: original.title },
          subject:
            subjects.find((subject) => subject.id === original.subjectId)
              ?.name ?? "Personal study",
          excerpt: (english || original.transcript).slice(0, 1500),
          initialAnswer: english.length <= 500 ? english : "",
          language: original.language,
        }}
      />
    );
  }
  return (
    <Dialog
      title={
        deleting
          ? "Delete voice note?"
          : note.draft
            ? "Review recording"
            : "Voice note"
      }
      close={() => {
        if (canLeave()) close();
      }}
    >
      <div className="voice">
        {deleting ? (
          <p>This permanently deletes the recording and all its text.</p>
        ) : (
          <>
            {warning && <p role="alert">{warning}</p>}
            {note.draft && <small>Audio saved as a draft in Notes.</small>}
            <AudioPlayer audio={session.audio} title={session.note.title} />
            {!note.draft && !reviewing && (
              <button disabled={busy} onClick={() => setMakingCard(true)}>
                Make flashcard from saved note
              </button>
            )}
            {note.source && (
              <a
                href={"#/read/" + note.source.id + "/" + note.source.at}
                onClick={(event) => {
                  if (canLeave()) close();
                  else event.preventDefault();
                }}
              >
                <BookOpen size={20} />
                {note.source.title} · {note.source.unit} {note.source.at}
              </a>
            )}
            <English
              onReview={setReviewing}
              note={note}
              audio={session.audio}
              change={(fields) =>
                setNote((current) => ({ ...current, ...fields }))
              }
            />
            {!reviewing && (
              <>
                <label>
                  Title
                  <input
                    maxLength={150}
                    value={note.title}
                    onChange={(e) =>
                      setNote({ ...note, title: e.target.value })
                    }
                  />
                </label>
                <SubjectPicker
                  subjects={subjects}
                  value={note.subjectId}
                  onChange={(subjectId) => setNote({ ...note, subjectId })}
                />
                <label>
                  Transcript (optional)
                  <textarea
                    rows={3}
                    value={note.transcript}
                    onChange={(e) =>
                      setNote({ ...note, transcript: e.target.value })
                    }
                  />
                </label>
              </>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {!reviewing && (
          <div className="between noteActions">
            <button
              className={deleting ? "danger" : "primary"}
              disabled={busy}
              onClick={submit}
            >
              {deleting ? "Confirm deletion" : "Save note"}
            </button>
            <button
              className="red link"
              disabled={busy}
              onClick={() => setDeleting(!deleting)}
            >
              {deleting ? "Cancel" : "Delete"}
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

function Recorder({
  setup,
  language,
  captions,
  close,
}: {
  setup: Setup;
  language: Language;
  captions: boolean;
  close: () => void;
}) {
  const [state, setState] = useState<
    "request" | "active" | "paused" | "saving" | "error"
  >("request");
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [warning, setWarning] = useState("");
  const [session, setSession] = useState<Session>();
  const [failedAudio, setFailedAudio] = useState<Blob>();
  const control = useRef<ReturnType<typeof record>>(null);
  const [start] = useState(() => ({ setup, language, captions }));
  function stop() {
    setState("saving");
    control.current?.stop();
  }
  useEffect(() => {
    let disposed = false;
    let text = "";
    const { source, subjectId = "" } = start.setup;
    const created = Date.now();
    async function finish(audio: Blob, interrupted: boolean) {
      if (disposed && cloudEnabled) return;
      if (!audio.size) {
        setWarning("No audio was captured. Try recording again.");
        setState("error");
        return;
      }
      const title = source
        ? source.title + " · " + source.unit + " " + source.at
        : "Voice note · " + dateLabel(created);
      try {
        const note = await saveDraft(
          {
            id: crypto.randomUUID(),
            title,
            source,
            subjectId,
            created,
            language: start.language,
            revision: 1,
            transcript: text,
            draft: true,
          },
          audio,
        );
        if (interrupted)
          setWarning(
            "Recording was interrupted. Check the audio before saving.",
          );
        setSession({ note, audio });
      } catch (err) {
        setWarning(message(err) + " Download your audio before closing.");
        setFailedAudio(audio);
        setState("error");
      }
    }
    async function begin() {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        setState("error");
        setWarning(
          "Recording needs a supported browser and a secure connection (HTTPS).",
        );
        return;
      }
      let stream: MediaStream | undefined;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        control.current = record(
          stream,
          start.language,
          start.captions,
          (part) => {
            text = (text + " " + part).trim();
            setTranscript(text);
          },
          () =>
            setWarning(
              "Live captions stopped. Check the recording for missing words.",
            ),
          finish,
        );
        setState("active");
      } catch (err) {
        stream?.getTracks().forEach((track) => track.stop());
        setState("error");
        setWarning(
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Microphone access denied. Allow microphone access in your browser’s site settings and try again."
            : "Unable to record. Check your microphone and try again.",
        );
      }
    }
    void begin();
    function leave() {
      control.current?.stop();
    }
    window.addEventListener("pagehide", leave);
    return () => {
      disposed = true;
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [start]);
  useEffect(() => {
    if (state !== "active" || session) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state, session]);
  useEffect(() => {
    if (seconds >= maxSeconds) stop();
  }, [seconds]);
  if (session)
    return (
      <Editor
        session={session}
        warning={warning}
        subjects={setup.subjects}
        close={close}
      />
    );
  const active = state === "active" || state === "paused";
  return (
    <Dialog
      title="Voice note"
      close={() => {
        if (active) stop();
        else if (state !== "saving") close();
      }}
    >
      <div className="voice">
        {setup.source && (
          <small>
            {setup.source.title} · {setup.source.unit} {setup.source.at}
          </small>
        )}
        <p role="status">
          {
            {
              request: "Waiting for microphone permission…",
              active: "Recording",
              paused: "Paused",
              saving: "Saving audio…",
              error: "Recording unavailable",
            }[state]
          }
        </p>
        {active && (
          <>
            <div className="counter">
              <Mic />
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </div>
            <small>
              Up to 5 minutes. Keep this screen open until you stop.
            </small>
            <div className="row">
              <button
                onClick={() => {
                  if (state === "active") {
                    control.current?.pause();
                    setState("paused");
                  } else {
                    control.current?.resume();
                    setState("active");
                  }
                }}
              >
                {state === "active" ? (
                  <>
                    <Pause />
                    Pause
                  </>
                ) : (
                  <>
                    <Play />
                    Resume
                  </>
                )}
              </button>
              <button className="danger" onClick={stop}>
                <Square />
                Stop
              </button>
            </div>
          </>
        )}
        {warning && <p role="alert">{warning}</p>}
        {transcript && <p>{transcript}</p>}
        {failedAudio && <AudioPlayer title="Voice note" audio={failedAudio} />}
      </div>
    </Dialog>
  );
}

export function RecordButton(
  setup: Setup & { language?: Language; captions?: boolean },
) {
  const [recording, setRecording] = useState(false);
  return (
    <>
      <button className="primary" onClick={() => setRecording(true)}>
        <Mic size={22} />
        Record note
      </button>
      {recording && (
        <Recorder
          setup={setup}
          language={setup.language ?? languagePreference()}
          captions={setup.captions ?? false}
          close={() => setRecording(false)}
        />
      )}
    </>
  );
}

export function Notes({
  data,
  initialNote,
}: {
  data: Library;
  initialNote?: string;
}) {
  const online = useOnlineStudy();
  const [language, setLanguage] = useState(languagePreference);
  const [captions, setCaptions] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState("");
  const result = useStudyQuery(async () => {
    try {
      return await listNotes();
    } catch (err) {
      return message(err);
    }
  });
  useEffect(() => {
    if (!initialNote) return;
    let mounted = true;
    void Promise.all([getNote(initialNote), getRecording(initialNote)])
      .then(([note, recording]) => {
        if (!mounted) return;
        if (note && recording) setSession({ note, audio: recording.audio });
        else setError("The original voice note is unavailable.");
      })
      .catch((err) => {
        if (mounted) setError(message(err));
      });
    return () => {
      mounted = false;
    };
  }, [initialNote]);
  const visible = Array.isArray(result)
    ? result.filter(
        (n) =>
          (filter === "all" || filter === n.subjectId) &&
          [n.title, n.transcript, n.english, n.source?.title]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
      )
    : [];
  async function open(note: Note) {
    try {
      const recording = await getRecording(note.id);
      if (!recording) throw Error();
      setSession({ note, audio: recording.audio });
      setError("");
    } catch (err) {
      setError(message(err));
    }
  }
  return (
    <section className="notebook">
      <div className="between heading">
        <h1>Notes</h1>
      </div>
      <section className="capture">
        <div>
          <h2>Voice notebook</h2>
          <p>
            Speak in English, Hindi or Marathi.{" "}
            {online
              ? "Recordings are saved to your account."
              : "Recordings stay in this browser."}
          </p>
        </div>
        <RecordButton
          subjects={data.subjects}
          language={language}
          captions={captions}
          subjectId={filter === "all" ? "" : filter}
        />
        <div className="voiceOptions">
          <label>
            Speech language
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as Language);
                try {
                  localStorage.setItem("voiceLanguage", e.target.value);
                } catch {
                  setError("Language will only be remembered for this visit.");
                }
              }}
            >
              {Object.entries(languages).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {speechEngine ? (
            <div>
              <label>
                <input
                  type="checkbox"
                  checked={captions}
                  onChange={(e) => setCaptions(e.target.checked)}
                />{" "}
                Live captions here
              </label>
              <small>
                Optional. Your browser may send speech to its provider. Requires
                a supported language and may need internet.
              </small>
            </div>
          ) : (
            <small>Live captions are unavailable in this browser.</small>
          )}
        </div>
      </section>
      <h2>Your recordings</h2>
      <div className="controls">
        <input
          type="search"
          aria-label="Search notes"
          placeholder="Search notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter notes by subject"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All subjects</option>
          <option value="">Unassigned</option>
          {data.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {(error || typeof result === "string") && (
        <p role="alert">{error || String(result)}</p>
      )}
      {Array.isArray(result) && !visible.length && (
        <p>
          {result.length
            ? "No matching notes."
            : "Record here or tap Record note while reading to link your note to a passage."}
        </p>
      )}
      {visible.map((note) => (
        <button
          key={note.id}
          className="entry recording"
          onClick={() => open(note)}
        >
          <AudioLines />
          <span>
            {note.title}
            <small>
              {note.draft ? "Draft · " : ""}
              {dateLabel(note.created)} ·{" "}
              {data.subjects.find((s) => s.id === note.subjectId)?.name ||
                "Unassigned"}
            </small>
          </span>
          <Play />
        </button>
      ))}
      {session && (
        <Editor
          session={session}
          subjects={data.subjects}
          close={() => setSession(undefined)}
        />
      )}
    </section>
  );
}
