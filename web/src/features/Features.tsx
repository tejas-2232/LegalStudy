import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  CloudDownload,
  Compass,
  Folders,
  Languages,
  Layers,
  LibraryBig,
  Mic,
  SquarePen,
  Search,
} from "lucide-react";
import { cloudEnabled, useOnlineStudy } from "../storage/cloud";
import "./features.css";

const features = [
  {
    title: "Read PDFs and text",
    tone: "paper",
    description:
      "Import study material, adjust the reading size, and reopen the page where you stopped.",
    icon: LibraryBig,
    href: "#/library",
    action: "Open library",
  },
  {
    title: "Organize by subject",
    tone: "paper",
    description:
      "Create your own subjects and group your readings and voice notes under them.",
    icon: Folders,
    href: "#/subjects",
    action: "Open subjects",
  },
  {
    title: "Record voice notes",
    tone: "sage",
    description:
      "Record, replay, and download notes in English, Hindi, or Marathi. Start from a reading to link a note to that passage.",
    icon: Mic,
    href: "#/notes",
    action: "Open voice notes",
  },
  {
    title: "Create English study notes",
    tone: "sage",
    description:
      "Turn a saved recording into an English draft on your device. Check the wording against your recording and source before saving.",
    icon: Languages,
    href: "#/notes",
    action: "Choose a recording",
  },
  {
    title: "Review flashcards",
    tone: "sky",
    description:
      "Answer Semester I questions, check the explanation and citation, then rate your recall to schedule the next review.",
    icon: Layers,
    href: "#/flashcards",
    action: "Open flashcards",
  },
  {
    title: "Practice any time",
    tone: "sky",
    description:
      "Repeat a question set or retry missed questions while keeping your scheduled review dates.",
    icon: ClipboardList,
    href: "#/flashcards",
    action: "Go to practice",
  },
  {
    title: "Make personal flashcards",
    tone: "sky",
    description:
      "Dictate the question and choices from a PDF page or saved voice note. Preview the card, then find it under My cards.",
    icon: SquarePen,
    href: "#/library",
    action: "Choose a reading",
  },
  {
    title: "Use study guides",
    tone: "paper",
    description:
      "Learn how to read a Bare Act, brief a judgment, and structure an exam answer.",
    icon: BookOpen,
    href: "#/read/bare-act",
    action: "Read the Bare Act guide",
  },
];

export function Features({ openSettings }: { openSettings: () => void }) {
  const online = useOnlineStudy();
  const local = cloudEnabled && !online;

  return (
    <section aria-labelledby="features-title">
      <div className="featuresIntro">
        <h1 id="features-title">Features</h1>
        <p>
          Open your study tools, from reading a case to practising for exams.
        </p>
        <a className="secondary tourEntry" href="#/tour">
          <Compass size={19} aria-hidden="true" /> Take the tour
        </a>
      </div>
      <div className="featureGrid">
        {features.map(
          ({ title, description, icon: Icon, href, action, tone }) => (
            <article className="featureTile" data-tone={tone} key={title}>
              <span className="featureIcon">
                <Icon size={23} aria-hidden="true" />
              </span>
              <div className="featureCopy">
                <h2>{title}</h2>
                <p>{description}</p>
                <a href={href}>
                  {action} <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
            </article>
          ),
        )}
        {online && (
          <article className="featureTile" data-tone="paper">
            <span className="featureIcon">
              <Search size={23} aria-hidden="true" />
            </span>
            <div className="featureCopy">
              <h2>Search the Indian Contract Act</h2>
              <p>
                Find a provision by section or topic and open its source page.
              </p>
              <a href="#/contract-act">
                Search the Act <ArrowRight size={18} aria-hidden="true" />
              </a>
            </div>
          </article>
        )}
        <article className="featureTile" data-tone="sage">
          <span className="featureIcon">
            <CloudDownload size={23} aria-hidden="true" />
          </span>
          <div className="featureCopy">
            <h2>
              {online
                ? "Study on your phone and laptop"
                : local
                  ? "Back up your study library"
                  : "Study offline and keep backups"}
            </h2>
            <p>
              {online
                ? "Sign in with the same Google account to open your private library and continue studying on another device."
                : local
                  ? "Download or restore a backup of your materials and review history."
                  : "Check offline readiness, install the app in a supported browser, or download and restore a backup of your materials and review history."}
            </p>
            <button className="link" onClick={openSettings}>
              {online
                ? "Open account settings"
                : local
                  ? "Open backup settings"
                  : "Open backup and offline settings"}{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}

export function FeaturesTeaser() {
  const online = useOnlineStudy();
  return (
    <section className="featuresTeaser" aria-labelledby="features-teaser">
      <div>
        <h2 id="features-teaser">Explore Lawloop</h2>
        <p>
          {online
            ? "Read, record notes, and review flashcards from your online library."
            : "Read and record notes, review flashcards, and keep a backup of your study materials."}
        </p>
      </div>
      <a className="secondary" href="#/features">
        See all features <ArrowRight size={19} aria-hidden="true" />
      </a>
    </section>
  );
}
