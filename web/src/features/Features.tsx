import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  CloudDownload,
  Folders,
  Languages,
  Layers,
  LibraryBig,
  Mic,
  SquarePen,
} from "lucide-react";
import "./features.css";

const features = [
  {
    title: "Read PDFs and text",
    description:
      "Import study material, adjust the reading size, and reopen the page where you stopped.",
    icon: LibraryBig,
    href: "#/library",
    action: "Open library",
  },
  {
    title: "Organize by subject",
    description:
      "Create your own subjects and group your readings and voice notes under them.",
    icon: Folders,
    href: "#/subjects",
    action: "Open subjects",
  },
  {
    title: "Record voice notes",
    description:
      "Record, replay, and download notes in English, Hindi, or Marathi. Start from a reading to link a note to that passage.",
    icon: Mic,
    href: "#/notes",
    action: "Open voice notes",
  },
  {
    title: "Create English study notes",
    description:
      "Turn a saved recording into an English draft on your device. Check the wording against your recording and source before saving.",
    icon: Languages,
    href: "#/notes",
    action: "Choose a recording",
  },
  {
    title: "Review flashcards",
    description:
      "Answer Semester I questions, check the explanation and citation, then rate your recall to schedule the next review.",
    icon: Layers,
    href: "#/flashcards",
    action: "Open flashcards",
  },
  {
    title: "Practice any time",
    description:
      "Repeat a question set or retry missed questions while keeping your scheduled review dates.",
    icon: ClipboardList,
    href: "#/flashcards",
    action: "Go to practice",
  },
  {
    title: "Make personal flashcards",
    description:
      "Dictate the question and choices from a PDF page or saved voice note. Preview the card, then find it under My cards.",
    icon: SquarePen,
    href: "#/library",
    action: "Choose a reading",
  },
  {
    title: "Use study guides",
    description:
      "Learn how to read a Bare Act, brief a judgment, and structure an exam answer.",
    icon: BookOpen,
    href: "#/read/bare-act",
    action: "Read the Bare Act guide",
  },
];

export function Features({ openSettings }: { openSettings: () => void }) {
  return (
    <section aria-labelledby="features-title">
      <div className="featuresIntro">
        <h1 id="features-title">Features</h1>
        <p>Find the tools you need for your next study session.</p>
      </div>
      <div className="featureGrid">
        {features.map(({ title, description, icon: Icon, href, action }) => (
          <article className="featureTile" key={title}>
            <Icon className="featureIcon" size={25} aria-hidden="true" />
            <div>
              <h2>{title}</h2>
              <p>{description}</p>
              <a href={href}>
                {action} <ArrowRight size={18} aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
        <article className="featureTile">
          <CloudDownload className="featureIcon" size={25} aria-hidden="true" />
          <div>
            <h2>Study offline and keep backups</h2>
            <p>
              Check offline readiness, install the app in a supported browser,
              or download and restore a backup of your materials and review
              history.
            </p>
            <button className="link" onClick={openSettings}>
              Open backup and offline settings{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}

export function FeaturesTeaser() {
  return (
    <section className="featuresTeaser" aria-labelledby="features-teaser">
      <div>
        <h2 id="features-teaser">Explore Lawloop</h2>
        <p>
          Read and record notes, review flashcards, and keep a backup of your
          study materials.
        </p>
      </div>
      <a className="secondary" href="#/features">
        See all features <ArrowRight size={19} aria-hidden="true" />
      </a>
    </section>
  );
}
