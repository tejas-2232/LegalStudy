import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, message } from "../../storage/library";
import {
  dueAt,
  ratings,
  recordReview,
  type Review,
} from "../../storage/reviews";
import { cards, subjects } from "./deck";
import "./flashcards.css";

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function Flashcards() {
  const [subject, setSubject] = useState("");
  const [now, setNow] = useState(Date.now);
  const [active, setActive] = useState<{ id: string; count: number }>();
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const reviews = useLiveQuery(async () => {
    try {
      return await db.reviews.toArray();
    } catch (err) {
      return message(err);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  if (!reviews) return <p role="status">Opening flashcards…</p>;
  if (typeof reviews === "string") return <p role="alert">{reviews}</p>;

  const byCard = new Map<string, Review[]>();
  for (const review of reviews) {
    const history = byCard.get(review.cardId);
    if (history) history.push(review);
    else byCard.set(review.cardId, [review]);
  }
  const deck = cards.filter((card) => !subject || card.subject === subject);
  const scheduled = deck
    .map((card) => ({
      card,
      due: dueAt(byCard.get(card.id) ?? []),
    }))
    .sort((a, b) => a.due - b.due);
  const due = scheduled.filter((item) => item.due <= now);
  const card = cards.find((card) => card.id === active?.id);

  async function rate(rating: (typeof ratings)[number]["value"]) {
    if (!active || !revealed || busy) return;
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
      setRevealed(false);
      setActive(undefined);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flashcards">
      <h1>Flashcards</h1>
      <p>KBCNMU three-year LL.B. · Semester I practice</p>
      <label>
        Subject
        <select
          value={subject}
          disabled={busy}
          onChange={(event) => {
            setSubject(event.target.value);
            setActive(undefined);
            setRevealed(false);
            setNotice("");
            setError("");
            setNow(Date.now());
          }}
        >
          <option value="">All subjects</option>
          {subjects.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <p>
        {due.length} due · {deck.filter((item) => byCard.has(item.id)).length}{" "}
        of {deck.length} studied
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {card ? (
        <article aria-label="Review card" className="reviewCard">
          <small>
            {card.subject} · {card.topic}
          </small>
          <h2>{card.question}</h2>
          {revealed ? (
            <>
              <div aria-live="polite">
                <h3>Answer</h3>
                <p>{card.answer}</p>
                <p>
                  <strong>Legal source</strong> · {card.citation}
                </p>
              </div>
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
          ) : (
            <button className="primary" onClick={() => setRevealed(true)}>
              Show answer
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => {
              setActive(undefined);
              setRevealed(false);
              setError("");
            }}
          >
            End review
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
            : "No cards in this subject."}
        </p>
      )}
    </section>
  );
}
