import { useEffect, useState } from "react";
import { Mic } from "lucide-react";
import { Dialog } from "../../ui/Dialog";
import { db, message } from "../../storage/library";
import { languages, type Language } from "../../storage/notes";
import {
  cardDraftSchema,
  personalChoices,
  savePersonalCard,
  type CardDraft,
} from "../../storage/personalCards";
import { useCardDictation } from "./useCardDictation";
import "./flashcards.css";

export type CardOrigin = Pick<
  CardDraft,
  "source" | "note" | "subject" | "excerpt"
> & {
  initialAnswer?: string;
  language?: Language;
};

const labels = [
  "Question",
  "Correct answer",
  "Incorrect choice 1",
  "Incorrect choice 2",
  "Incorrect choice 3",
];

export function CardComposer({
  origin,
  close,
}: {
  origin: CardOrigin;
  close: () => void;
}) {
  const { source, note, subject, excerpt } = origin;
  const draftKey = note
    ? "note:" + note.id
    : "reading:" + source!.id + ":" + source!.at;
  const [fields, setFields] = useState([
    "",
    origin.initialAnswer ?? "",
    "",
    "",
    "",
  ]);
  const [language, setLanguage] = useState(origin.language ?? "en-IN");
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<CardDraft>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draftError, setDraftError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let mounted = true;
    void db.cardDrafts
      .get(draftKey)
      .then((draft) => {
        if (!mounted) return;
        if (draft?.fields.length === labels.length) setFields(draft.fields);
      })
      .catch(() => {
        if (mounted) setDraftError("Could not open the saved draft.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [draftKey]);

  function change(index: number, text: string) {
    const next = fields.map((value, field) => (field === index ? text : value));
    setFields(next);
    setError("");
    void db.cardDrafts
      .put({ id: draftKey, fields: next })
      .then(() => setDraftError(""))
      .catch(() =>
        setDraftError(
          "Could not keep this draft. Keep this screen open until you save the card.",
        ),
      );
  }
  const voice = useCardDictation(change);
  const blocked = Boolean(voice.phase || saving);

  function showPreview() {
    const result = cardDraftSchema.safeParse({
      subject,
      excerpt,
      source,
      note,
      question: fields[0],
      answer: fields[1],
      alternatives: fields.slice(2),
    });
    if (!result.success) {
      setError(
        fields.some((value) => !value.trim())
          ? "Add a question, the correct answer and three incorrect choices."
          : result.error.issues[0].message,
      );
      return;
    }
    setError("");
    setPreview(result.data);
  }

  async function save() {
    if (!preview || saving) return;
    setSaving(true);
    setError("");
    try {
      await savePersonalCard(preview, draftKey);
      setSaved(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={
        saved
          ? "Flashcard saved"
          : preview
            ? "Preview flashcard"
            : "Make flashcard"
      }
      close={() => {
        if (!saving) close();
      }}
    >
      <div className="cardComposer">
        {source && (
          <p>
            {source.title} · {source.unit} {source.at}
          </p>
        )}
        {note && <p>Voice note · {note.title}</p>}
        {saved ? (
          <>
            <p role="status">This card is ready to review under My cards.</p>
            <a className="primary" href="#/flashcards" onClick={close}>
              Open flashcards
            </a>
            <button onClick={close}>Done</button>
          </>
        ) : loading ? (
          <p role="status">Opening card draft…</p>
        ) : preview ? (
          <>
            <h3>{preview.question}</h3>
            <ul>
              {personalChoices(preview).map((choice) => (
                <li key={choice.text}>{choice.text}</li>
              ))}
            </ul>
            <p>
              <strong>Correct answer</strong> · {preview.answer}
            </p>
            <button
              className="primary"
              disabled={saving}
              onClick={() => void save()}
            >
              Save flashcard
            </button>
            <button disabled={saving} onClick={() => setPreview(undefined)}>
              Back to edit
            </button>
          </>
        ) : (
          <>
            <p>
              Record one field at a time. Speak a short question or answer, then
              check the English text before saving.
            </p>
            <small>
              Speech stays on this device. The first use downloads the speech
              model. Hindi and Marathi translation are experimental.
            </small>
            <label>
              Speech language
              <select
                disabled={blocked}
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as Language)
                }
              >
                {Object.entries(languages).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {excerpt && (
              <details>
                <summary>Source excerpt</summary>
                <p>{excerpt}</p>
              </details>
            )}
            {labels.map((label, index) => (
              <div className="cardField" key={label}>
                <label>
                  {label}
                  <textarea
                    rows={2}
                    maxLength={500}
                    disabled={blocked}
                    value={fields[index]}
                    onChange={(event) => change(index, event.target.value)}
                  />
                </label>
                {voice.field === index && voice.phase === "recording" ? (
                  <button onClick={voice.stop}>Stop recording</button>
                ) : (
                  <button
                    disabled={blocked}
                    onClick={() => void voice.start(index, language)}
                  >
                    <Mic size={20} aria-hidden="true" /> Dictate{" "}
                    {label.toLowerCase()}
                  </button>
                )}
                {voice.field === index && (
                  <>
                    {voice.phase && (
                      <p role="status">
                        {
                          {
                            request: "Waiting for microphone…",
                            recording: "Recording…",
                            processing: "Turning speech into English…",
                          }[voice.phase]
                        }
                      </p>
                    )}
                    {voice.phase && (
                      <button onClick={voice.cancel}>Cancel dictation</button>
                    )}
                    {voice.audio && (
                      <audio
                        src={voice.audio}
                        controls
                        aria-label={
                          "Play " + label.toLowerCase() + " recording"
                        }
                      />
                    )}
                    {voice.error && <p role="alert">{voice.error}</p>}
                  </>
                )}
              </div>
            ))}
            <button
              className="primary"
              disabled={blocked}
              onClick={showPreview}
            >
              Preview flashcard
            </button>
          </>
        )}
        {draftError && !saved && <p role="alert">{draftError}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Dialog>
  );
}
