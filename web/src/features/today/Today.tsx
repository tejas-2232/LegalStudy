import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Layers,
  LockKeyhole,
} from "lucide-react";
import { useOnlineStudy, useStudyQuery } from "../../storage/cloud";
import { message, type Library } from "../../storage/library";
import { loadFlashcardData } from "../../storage/personalCards";
import { FeaturesTeaser } from "../Features";
import { cards } from "../flashcards/deck";
import { guides } from "../library/guides";
import { AddButton } from "../library/Library";
import { TourInvite } from "../tour/Tour";
import { studyProgress } from "./progress";
import "./today.css";

export function Today({
  data,
  open,
  signInAction,
  dismissTour,
}: {
  data: Library;
  open: () => void;
  signInAction?: ReactNode;
  dismissTour?: () => void;
}) {
  const online = useOnlineStudy();
  const [now, setNow] = useState(Date.now);
  const study = useStudyQuery(async () => {
    try {
      return await loadFlashcardData();
    } catch (err) {
      return message(err);
    }
  });

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const readings = new Map(
    [...data.materials, ...guides].map((item) => [item.id, item]),
  );
  const last = data.positions.find(({ id }) => readings.has(id));
  const recent = last && readings.get(last.id);
  const date = new Date(now);
  const hour = date.getHours();
  const progress =
    study && typeof study !== "string"
      ? studyProgress([...cards, ...study.personalCards], study.reviews, now)
      : undefined;

  return (
    <>
      <section className={signInAction ? "hero" : "hero todayHero"}>
        <div className="date">
          <CalendarDays size={19} aria-hidden="true" />
          {date.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </div>
        <h1>
          Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
        </h1>
        {signInAction && (
          <p>Read PDFs, record voice notes, and practise with flashcards.</p>
        )}
        <div className={signInAction ? "actions welcomeActions" : "actions"}>
          {signInAction}
          <AddButton
            open={open}
            variant={signInAction || recent ? "secondary" : "primary"}
          />
        </div>
      </section>

      {dismissTour && <TourInvite dismiss={dismissTour} />}

      <section className="dailyStudy" aria-label="Daily study">
        <section
          className="studyTile studyReading"
          aria-labelledby="continue-reading"
        >
          <h2 id="continue-reading">
            <BookOpen size={22} aria-hidden="true" />
            Continue reading
          </h2>
          {recent && last ? (
            <a className="studyReadingLink" href={"#/read/" + recent.id}>
              <span>
                {recent.title}
                <small>
                  {"kind" in recent && recent.kind === "PDF"
                    ? "Page"
                    : "Paragraph"}{" "}
                  {last.at} of{" "}
                  {"steps" in recent ? recent.steps.length : recent.count}
                </small>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </a>
          ) : (
            <a className="studyReadingLink" href="#/library">
              Open library <ArrowRight size={20} aria-hidden="true" />
            </a>
          )}
        </section>

        <section className="studyTile studyDue" aria-labelledby="cards-due">
          <h2 id="cards-due">
            <Layers size={21} aria-hidden="true" /> Cards due
          </h2>
          {progress && <p className="studyCount">{progress.due}</p>}
          <a className="studyReviewLink" href="#/flashcards">
            <span>
              {progress && progress.due > 0
                ? "Review cards"
                : "Open flashcards"}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </section>

        <section
          className="studyTile studyReviewed"
          aria-labelledby="reviewed-week"
        >
          <h2 id="reviewed-week">
            <Check size={21} aria-hidden="true" /> Reviewed this week
          </h2>
          {progress && <p className="studyCount">{progress.reviewed}</p>}
          <p className="studyPeriod">Last 7 days</p>
        </section>

        {!study && (
          <p className="studyStatus" role="status">
            Loading review totals…
          </p>
        )}
        {typeof study === "string" && (
          <p className="studyStatus" role="alert">
            Review totals unavailable. {study}
          </p>
        )}
      </section>

      <FeaturesTeaser />
      <section className="guides">
        <h2>Study guides</h2>
        <div className="cards">
          {guides.map((g, index) => (
            <a key={g.id} href={"#/read/" + g.id} className="card">
              <div className={"illustration art" + index} />
              <div className="cardBody">
                <h3>{g.title}</h3>
                <p>{g.description}</p>
                <span>
                  Read guide <ArrowRight size={19} aria-hidden="true" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
      <p className="privacy">
        <LockKeyhole size={17} aria-hidden="true" />
        {online
          ? "Your library is private to your Google account."
          : "Your materials stay in this browser on this device."}
      </p>
    </>
  );
}
