import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, message, type Library } from "../../storage/library";
import {
  dueAt,
  ratings,
  recordReview,
  type Review,
} from "../../storage/reviews";
import {
  personalChoices,
  type PersonalCard,
} from "../../storage/personalCards";
import { guides } from "../library/guides";
import { cards, sets, subjects } from "./deck";
import "./flashcards.css";

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

type DeckCard = Omit<(typeof cards)[number], "set"> & {
  set: number | "personal";
  personal?: PersonalCard;
};

function personalDeckCard(card: PersonalCard): DeckCard {
  return {
    id: card.id,
    set: "personal",
    topic: "My cards",
    subject: card.subject,
    question: card.question,
    choices: personalChoices(card),
    answer: "",
    citation: "",
    personal: card,
  };
}

export default function Flashcards({ data }: { data: Library }) {
  const [set, setSet] = useState("");
  const [subject, setSubject] = useState("");
  const [now, setNow] = useState(Date.now);
  const [active, setActive] = useState<{ id: string; count: number }>();
  const [practice, setPractice] = useState<{
    ids: string[];
    index: number;
    missed: string[];
  }>();
  const [selected, setSelected] = useState<number>();
  const [revealed, setRevealed] = useState(false);
  const deckHeading = useRef<HTMLHeadingElement>(null);
  const restoreDeckFocus = useRef(false);
  const feedback = useRef<HTMLHeadingElement>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const stored = useLiveQuery(async () => {
    try {
      const [reviews, personalCards, noteIds] = await Promise.all([
        db.reviews.toArray(),
        db.personalCards.toArray(),
        db.notes.toCollection().primaryKeys(),
      ]);
      return { reviews, personalCards, noteIds };
    } catch (err) {
      return message(err);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (revealed) feedback.current?.focus();
  }, [revealed]);

  const practiceId = practice?.ids[practice.index];
  const practiceComplete = Boolean(practice && !practiceId);
  useEffect(() => {
    if (practiceId) question.current?.focus();
    else if (practiceComplete) summary.current?.focus();
  }, [practiceId, practiceComplete]);

  useEffect(() => {
    if (!active && !practice && restoreDeckFocus.current) {
      restoreDeckFocus.current = false;
      deckHeading.current?.focus();
    }
  }, [active, practice]);

  if (!stored) return <p role="status">Opening flashcards…</p>;
  if (typeof stored === "string") return <p role="alert">{stored}</p>;
  const { reviews, personalCards, noteIds } = stored;
  const allCards: DeckCard[] = [
    ...cards,
    ...personalCards.map(personalDeckCard),
  ];
  const subjectOptions = [
    ...new Set([...subjects, ...personalCards.map((card) => card.subject)]),
  ];

  const byCard = new Map<string, Review[]>();
  for (const review of reviews) {
    const history = byCard.get(review.cardId);
    if (history) history.push(review);
    else byCard.set(review.cardId, [review]);
  }
  const deck = allCards.filter(
    (card) =>
      (!subject || card.subject === subject) &&
      (!set || String(card.set) === set),
  );
  const scheduled = deck
    .map((card) => ({
      card,
      due: dueAt(byCard.get(card.id) ?? []),
    }))
    .sort((a, b) => a.due - b.due);
  const due = scheduled.filter((item) => item.due <= now);
  const card = allCards.find((card) => card.id === (practiceId ?? active?.id));
  const correct = card?.choices.find((choice) => choice.correct);

  function resetAnswer() {
    setRevealed(false);
    setSelected(undefined);
  }

  function clearSession() {
    resetAnswer();
    setActive(undefined);
    setPractice(undefined);
    setError("");
  }

  function returnToDeck() {
    restoreDeckFocus.current = true;
    clearSession();
  }

  function resetSession() {
    clearSession();
    setNotice("");
    setNow(Date.now());
  }

  function startPractice(ids: string[]) {
    resetAnswer();
    setActive(undefined);
    setNotice("");
    setError("");
    setPractice({ ids, index: 0, missed: [] });
  }

  function advancePractice() {
    if (
      !practice ||
      !practiceId ||
      !card ||
      selected === undefined ||
      !revealed
    )
      return;
    setPractice({
      ...practice,
      index: practice.index + 1,
      missed: card.choices[selected].correct
        ? practice.missed
        : [...practice.missed, practiceId],
    });
    resetAnswer();
  }

  async function rate(rating: (typeof ratings)[number]["value"]) {
    if (!active || practice || !revealed || busy) return;
    setBusy(true);
    setError("");
    try {
      const at = Date.now();
      const nextDue = await recordReview(active.id, rating, active.count, at);
      setNotice(
        "Review saved. This card is due again " +
          dateTime.format(nextDue) +
          ".",
      );
      setNow(at);
      returnToDeck();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flashcards">
      <h1 ref={deckHeading} tabIndex={-1}>
        Flashcards
      </h1>
      <p>KBCNMU three-year LL.B. · Semester I practice</p>
      <label>
        Subject
        <select
          value={subject}
          disabled={busy}
          onChange={(event) => {
            setSubject(event.target.value);
            resetSession();
          }}
        >
          <option value="">All subjects</option>
          {subjectOptions.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Question set
        <select
          value={set}
          disabled={busy}
          onChange={(event) => {
            setSet(event.target.value);
            resetSession();
          }}
        >
          <option value="">All sets</option>
          <option value="personal">My cards</option>
          {sets.map((number) => (
            <option key={number} value={number}>
              Set {number}
            </option>
          ))}
        </select>
      </label>
      <p>
        {due.length} due · {deck.filter((item) => byCard.has(item.id)).length}{" "}
        of {deck.length} studied
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!card && !practice && deck.length > 0 && (
        <button onClick={() => startPractice(deck.map((item) => item.id))}>
          Practice any time
        </button>
      )}
      {practice && practiceComplete ? (
        <article className="reviewCard" aria-label="Practice results">
          <h2 tabIndex={-1} ref={summary}>
            Practice complete
          </h2>
          <p>
            {practice.ids.length - practice.missed.length} of{" "}
            {practice.ids.length} correct
          </p>
          {practice.missed.length > 0 && (
            <button
              className="primary"
              onClick={() => startPractice(practice.missed)}
            >
              Retry missed questions
            </button>
          )}
          <button onClick={() => startPractice(deck.map((item) => item.id))}>
            Practice again
          </button>
          <button onClick={returnToDeck}>Back to flashcards</button>
        </article>
      ) : card ? (
        <article aria-label="Review card" className="reviewCard">
          <small>
            {card.subject} · {card.topic}
          </small>
          {practice && (
            <p>
              Practice · Question {practice.index + 1} of {practice.ids.length}
            </p>
          )}
          <h2 tabIndex={practice ? -1 : undefined} ref={question}>
            {card.question}
          </h2>
          {revealed ? (
            <>
              <div aria-live="polite">
                <h3 tabIndex={-1} ref={feedback}>
                  {selected !== undefined && card.choices[selected]?.correct
                    ? "Correct"
                    : "Incorrect"}
                </h3>
                <p>
                  <strong>Your answer</strong> ·{" "}
                  {selected !== undefined && card.choices[selected]?.text}
                </p>
                <p>
                  <strong>Correct answer</strong> · {correct?.text}
                </p>
                {card.answer && <p>{card.answer}</p>}
                {card.citation && (
                  <p>
                    <strong>Legal source</strong> · {card.citation}
                  </p>
                )}
                {card.personal && (
                  <PersonalSources
                    card={card.personal}
                    data={data}
                    noteIds={noteIds}
                  />
                )}
              </div>
              {practice ? (
                <button className="primary" onClick={advancePractice}>
                  {practice.index + 1 === practice.ids.length
                    ? "See practice results"
                    : "Next question"}
                </button>
              ) : (
                <>
                  <h3>How well did you remember?</h3>
                  <div className="reviewRatings">
                    {ratings.map((rating) => (
                      <button
                        key={rating.value}
                        disabled={busy}
                        onClick={() => void rate(rating.value)}
                      >
                        <strong>{rating.label}</strong>
                        <span>{rating.meaning}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <form
              className="reviewChoices"
              onSubmit={(event) => {
                event.preventDefault();
                if (selected !== undefined) setRevealed(true);
              }}
            >
              <fieldset>
                <legend>Choose one answer</legend>
                {card.choices.map((choice, index) => (
                  <label className="reviewChoice" key={choice.text}>
                    <input
                      type="radio"
                      name="flashcard-answer"
                      checked={selected === index}
                      onChange={() => setSelected(index)}
                    />
                    <span>{choice.text}</span>
                  </label>
                ))}
              </fieldset>
              <button
                type="submit"
                className="primary"
                disabled={selected === undefined}
              >
                Check answer
              </button>
            </form>
          )}
          <button disabled={busy} onClick={returnToDeck}>
            {practice ? "End practice" : "End review"}
          </button>
        </article>
      ) : due[0] ? (
        <button
          className="primary"
          onClick={() => {
            const id = due[0].card.id;
            setActive({ id, count: byCard.get(id)?.length ?? 0 });
            setNotice("");
            setError("");
          }}
        >
          Review next card
        </button>
      ) : (
        <p>
          {scheduled[0]
            ? "All caught up. Next review " +
              dateTime.format(scheduled[0].due) +
              "."
            : set === "personal"
              ? "No personal cards here yet. Make one from a saved voice note or reading."
              : "No cards in this subject."}
        </p>
      )}
    </section>
  );
}

function PersonalSources({
  card,
  data,
  noteIds,
}: {
  card: PersonalCard;
  data: Library;
  noteIds: string[];
}) {
  const { source, note } = card;
  const readingAvailable =
    source &&
    [...data.materials, ...guides].some((item) => item.id === source.id);
  return (
    <div className="cardField">
      {source &&
        (readingAvailable ? (
          <a href={`#/read/${source.id}/${source.at}`}>
            Open source · {source.title} · {source.unit} {source.at}
          </a>
        ) : (
          <p>
            Original reading unavailable · {source.title} · {source.unit}{" "}
            {source.at}
          </p>
        ))}
      {note &&
        (noteIds.includes(note.id) ? (
          <a href={`#/notes/${note.id}`}>Open voice note · {note.title}</a>
        ) : (
          <p>Original voice note unavailable · {note.title}</p>
        ))}
      {card.excerpt && (
        <details>
          <summary>Saved source excerpt</summary>
          <p>{card.excerpt}</p>
        </details>
      )}
    </div>
  );
}
