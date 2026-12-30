import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  House,
  Layers,
  Mic,
} from "lucide-react";
import "./tour.css";

const steps = [
  {
    title: "Read your study material",
    icon: BookOpen,
    instructions: (
      <>
        Open <strong>Library</strong> and choose <strong>Add material</strong>{" "}
        to upload a PDF or paste text. Lawloop remembers where you stopped.
      </>
    ),
  },
  {
    title: "Say it in your own words",
    icon: Mic,
    instructions: (
      <>
        Choose <strong>Record note</strong> in Notes or while reading. Speak in
        English, Hindi, or Marathi. Tap <strong>Stop</strong>, then{" "}
        <strong>Save note</strong> to keep your recording.
      </>
    ),
  },
  {
    title: "Practise with flashcards",
    icon: Layers,
    instructions: (
      <>
        In <strong>Flashcards</strong>, pick a subject, choose an answer, and
        tap <strong>Check answer</strong> for the explanation. Use{" "}
        <strong>Practice any time</strong> for extra practice between scheduled
        reviews.
      </>
    ),
  },
  {
    title: "Pick up where you left off",
    icon: House,
    instructions: (
      <>
        Start on <strong>Today</strong> to continue reading, see which cards are
        due, and check how many cards you reviewed this week. Try a study guide
        to get started without uploading a file.
      </>
    ),
  },
];

export function TourInvite({ dismiss }: { dismiss: () => void }) {
  return (
    <section className="tourInvite" aria-labelledby="tour-invite-title">
      <div className="tourInviteCopy">
        <span className="tourIcon">
          <Compass size={24} aria-hidden="true" />
        </span>
        <div>
          <h2 id="tour-invite-title">New to Lawloop?</h2>
          <p>Learn how to read, record a note, and practise in four steps.</p>
        </div>
      </div>
      <div className="tourActions">
        <a className="primary" href="#/tour">
          Take the tour <ArrowRight size={19} aria-hidden="true" />
        </a>
        <button
          className="link tourQuietAction"
          onClick={(event) => {
            event.currentTarget.closest("main")?.focus();
            dismiss();
          }}
        >
          Maybe later
        </button>
      </div>
    </section>
  );
}

export function Tour({ dismiss }: { dismiss: () => void }) {
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const { title, instructions, icon: Icon } = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    heading.current?.focus();
  }, [index]);

  return (
    <section className="tour" aria-labelledby="tour-step-title">
      <p id="tour-step-count" className="tourProgress">
        Lawloop tour · Step {index + 1} of {steps.length}
      </p>
      <div className="tourStep" data-step={index}>
        <span className="tourIcon">
          <Icon size={30} aria-hidden="true" />
        </span>
        <h1
          id="tour-step-title"
          aria-describedby="tour-step-count"
          tabIndex={-1}
          ref={heading}
        >
          {title}
        </h1>
        <p>{instructions}</p>
      </div>
      <div className="tourActions tourControls">
        {index > 0 && <button onClick={() => setIndex(index - 1)}>Back</button>}
        {last ? (
          <a className="primary" href="#/read/bare-act" onClick={dismiss}>
            Try a study guide <ArrowRight size={19} aria-hidden="true" />
          </a>
        ) : (
          <button className="primary" onClick={() => setIndex(index + 1)}>
            Next <ArrowRight size={19} aria-hidden="true" />
          </button>
        )}
        <a className="link tourQuietAction" href="#/" onClick={dismiss}>
          {last ? "Finish tour" : "Skip tour"}
        </a>
      </div>
    </section>
  );
}
