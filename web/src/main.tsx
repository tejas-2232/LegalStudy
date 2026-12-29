import { AccountGate } from "./features/account/Account";
import Flashcards from "./features/flashcards/Flashcards";
import { Features, FeaturesTeaser } from "./features/Features";
import { Backup } from "./features/Backup";
import { createRoot } from "react-dom/client";
import { useEffect, useState, type ReactNode } from "react";
import { cloudEnabled, useOnlineStudy, useStudyQuery } from "./storage/cloud";
import { registerSW } from "virtual:pwa-register";
import {
  Mic,
  Scale,
  House,
  LibraryBig,
  Compass,
  Settings,
  Layers,
  CloudCheck,
  CloudOff,
  CalendarDays,
  ArrowRight,
  BookOpen,
  ChevronRight,
  LockKeyhole,
} from "lucide-react";
import { loadLibrary, message, type Library } from "./storage/library";
import { guides } from "./features/library/guides";
import {
  AddButton,
  AddMaterial,
  LibraryView,
  Subjects,
} from "./features/library/Library";
import { Notes } from "./features/notes/Notes";
import { Reader } from "./features/library/Reader";
import { Dialog } from "./ui/Dialog";
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/source-serif-4";
import "./style.css";

const links = [
  { path: "/", label: "Today", icon: House },
  { path: "/library", label: "Library", icon: LibraryBig },
  { path: "/notes", label: "Notes", icon: Mic },
  { path: "/flashcards", label: "Flashcards", icon: Layers },
  { path: "/features", label: "Features", icon: Compass },
];

function Today({
  data,
  open,
  signInAction,
}: {
  data: Library;
  open: () => void;
  signInAction?: ReactNode;
}) {
  const online = useOnlineStudy();
  const now = new Date();
  const hour = now.getHours();
  const last = data.positions[0];
  const recent = [...data.materials, ...guides].find(
    (item) => item.id === last?.id,
  );
  const page = recent && "kind" in recent && recent.kind === "PDF";
  return (
    <>
      <section className="hero">
        <div className="date">
          <CalendarDays size={19} />
          {now.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </div>
        <h1>
          Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
        </h1>
        <p>
          {recent
            ? "Pick up where you left off."
            : signInAction
              ? "Read PDFs, record voice notes, and practise with flashcards."
              : "Add a PDF or paste text to start your study library."}
        </p>
        <div className={signInAction ? "actions welcomeActions" : "actions"}>
          {signInAction}
          <AddButton
            open={open}
            variant={signInAction ? "secondary" : "primary"}
          />
          <a className="secondary" href="#/library">
            <LibraryBig size={21} />
            Open library
          </a>
        </div>
      </section>
      {recent && (
        <section className="resume">
          <h2>Continue reading</h2>
          <a className="entry" href={"#/read/" + recent.id}>
            <BookOpen />
            <span>
              {recent.title}
              <small>
                {page ? "Page" : "Paragraph"} {last.at} of{" "}
                {"steps" in recent ? recent.steps.length : recent.count}
              </small>
            </span>
            <ChevronRight />
          </a>
        </section>
      )}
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
                  Read guide <ArrowRight size={19} />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
      <p className="privacy">
        <LockKeyhole size={17} />
        {online
          ? "Your library is private to your Google account."
          : "Your materials stay in this browser on this device."}
      </p>
    </>
  );
}

function App({
  account,
  signInAction,
}: {
  account: ReactNode;
  signInAction?: ReactNode;
}) {
  const online = useOnlineStudy();
  const [route, setRoute] = useState(location.hash.slice(1) || "/");
  const [back, setBack] = useState("#/");
  const [query, setQuery] = useState("");
  const [size, setSize] = useState(() => {
    try {
      return (
        [100, 125, 150].find(
          (value) => String(value) === localStorage.getItem("readingSize"),
        ) ?? 100
      );
    } catch {
      return 100;
    }
  });
  const [sizeError, setSizeError] = useState(false);
  const [modal, setModal] = useState("");
  const [offline, setOffline] = useState("Preparing offline access");
  const [update, setUpdate] = useState<() => void>();
  const result = useStudyQuery(async () => {
    try {
      return await loadLibrary();
    } catch (e) {
      return message(e);
    }
  });
  useEffect(() => {
    function change(event: HashChangeEvent) {
      const previous = new URL(event.oldURL).hash;
      setBack(
        previous.startsWith("#/library") ||
          previous.startsWith("#/notes") ||
          previous === "#/flashcards" ||
          previous === "#/features"
          ? previous
          : "#/",
      );
      setRoute(location.hash.slice(1) || "/");
      setModal("");
      window.scrollTo(0, 0);
      document.querySelector("main")?.focus();
    }
    window.addEventListener("hashchange", change);
    const serviceWorker = navigator.serviceWorker;
    let previousController = serviceWorker?.controller;
    function checkOffline() {
      if (serviceWorker?.controller) setOffline("Offline ready");
    }
    function onControllerChange() {
      const controller = serviceWorker?.controller;
      if (
        previousController &&
        controller &&
        previousController !== controller
      ) {
        setOffline("Update ready");
        setUpdate(() => () => location.reload());
      } else {
        checkOffline();
      }
      previousController = controller;
    }
    if (!cloudEnabled && import.meta.env.PROD && serviceWorker) {
      serviceWorker.addEventListener("controllerchange", onControllerChange);
      const apply = registerSW({
        onOfflineReady: checkOffline,
        onNeedRefresh: () => setUpdate(() => () => void apply(true)),
        onRegisterError: () => setOffline("Offline unavailable"),
      });
      checkOffline();
    } else setOffline("Offline unavailable");
    return () => {
      window.removeEventListener("hashchange", change);
      serviceWorker?.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
    };
  }, []);
  const [, section, id, anchor] = route.split("/");
  const shell = section === "features" ? "shell featuresShell" : "shell";
  const data = typeof result === "object" ? result : undefined;
  const filter =
    id === "none" ? "" : data?.subjects.some((s) => s.id === id) ? id : "all";
  const item = data && [...data.materials, ...guides].find((m) => m.id === id);
  const open = () => setModal("add");
  const close = () => setModal("");
  return (
    <>
      <a
        href="#main"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <header>
        <div className={shell + " bar"}>
          <a className="brand" href="#/">
            <Scale size={36} strokeWidth={1.8} />
            LegalStudy
          </a>
          <nav aria-label="Main">
            {links.map(({ path, label, icon: Icon }) => (
              <a
                href={"#" + path}
                key={path}
                aria-current={"/" + section === path ? "page" : undefined}
                onClick={() => setQuery("")}
              >
                <Icon size={21} />
                {label}
              </a>
            ))}
          </nav>
          <div className="utilities">
            {!cloudEnabled && (
              <span className="offline" role="status">
                {offline === "Offline ready" ? (
                  <CloudCheck size={21} />
                ) : (
                  <CloudOff size={21} />
                )}
                {offline}
              </span>
            )}
            <button
              aria-label="Settings"
              className="icon"
              onClick={() => setModal("settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={shell}>
        {update && (
          <button onClick={update}>Update available — reload app</button>
        )}
        {section === "features" ? (
          <Features openSettings={() => setModal("settings")} />
        ) : !data ? (
          <p role="status">
            {typeof result === "string" ? result : "Opening library…"}
          </p>
        ) : section === "read" ? (
          item ? (
            <Reader
              defaultSize={size}
              key={route}
              subjects={data.subjects}
              item={item}
              initial={
                Number.isSafeInteger(Number(anchor)) && Number(anchor) > 0
                  ? Number(anchor)
                  : data.positions.find((p) => p.id === id)?.at || 1
              }
              back={back}
            />
          ) : (
            <p>
              Material unavailable. <a href="#/library">Return to library</a>
            </p>
          )
        ) : section === "flashcards" ? (
          <Flashcards data={data} />
        ) : section === "notes" ? (
          <Notes data={data} key={id ?? "notes"} initialNote={id} />
        ) : section === "subjects" ? (
          <Subjects data={data} />
        ) : section === "library" ? (
          <LibraryView
            data={data}
            filter={filter}
            open={open}
            query={query}
            setQuery={setQuery}
          />
        ) : (
          <Today data={data} open={open} signInAction={signInAction} />
        )}
      </main>
      {modal === "add" && data && (
        <AddMaterial
          subjects={data.subjects}
          initial={filter === "all" ? "" : filter}
          close={close}
        />
      )}
      {modal === "settings" && (
        <Dialog title="Settings" close={close}>
          {account}
          {!online && <Backup />}
          <label className="size">
            Default reading size
            <select
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                try {
                  localStorage.setItem("readingSize", e.target.value);
                  setSizeError(false);
                } catch {
                  setSizeError(true);
                }
              }}
            >
              <option value="100">Standard (100%)</option>
              <option value="125">Large (125%)</option>
              <option value="150">Extra large (150%)</option>
            </select>
          </label>
          {sizeError && (
            <p role="alert">This size will only last for this visit.</p>
          )}
          {online && (
            <p>
              Connect to the internet to open your library and save changes.
            </p>
          )}
          {!cloudEnabled && (
            <>
              <h3>Offline reading</h3>
              <p>
                {offline}.{" "}
                {offline === "Offline ready"
                  ? "You can reopen the app without internet."
                  : "Connect to the internet and reload to prepare the app."}
              </p>
              <h3>On this device</h3>
              <p>
                Materials and reading positions stay in this browser profile.
                Keep original files safe. Other devices have separate libraries.
              </p>
              <h3>Install LegalStudy</h3>
              <p>
                In your browser menu, choose Install app or Add to Home Screen
                if available. On iPhone, use the Share menu in Safari.
              </p>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <AccountGate>
    {(account, signInAction) => (
      <App account={account} signInAction={signInAction} />
    )}
  </AccountGate>,
);
