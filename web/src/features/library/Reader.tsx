import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
} from "lucide-react";
import {
  getBody,
  message,
  remember,
  type Material,
  type Subject,
} from "../../storage/library";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { CardComposer, type CardOrigin } from "../flashcards/CardComposer";
import { RecordButton } from "../notes/Notes";
import { guides } from "./guides";

function PdfPage({
  doc,
  at,
  zoom,
}: {
  doc: PDFDocumentProxy;
  at: number;
  zoom: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [text, setText] = useState("");
  const [plain, setPlain] = useState(false);
  const [status, setStatus] = useState("Loading page…");
  useEffect(() => {
    let stopped = false;
    let cancel: () => void;
    async function render() {
      setStatus("Loading page…");
      const page = await doc.getPage(at);
      if (stopped) return;
      if (plain) {
        const content = await page.getTextContent();
        if (stopped) return;
        setText(
          content.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join("")
            .trim(),
        );
      } else {
        const element = canvas.current!;
        const size = page.getViewport({ scale: 1 });
        const scale = Math.min(2200 / size.width, 4000 / size.height);
        const viewport = page.getViewport({ scale });
        element.width = viewport.width;
        element.height = viewport.height;
        const renderTask = page.render({ canvas: element, viewport });
        cancel = () => renderTask.cancel();
        await renderTask.promise;
      }
      if (!stopped) setStatus("");
    }
    render().catch(() => {
      if (!stopped)
        setStatus(
          "Cannot display this page. Try the other view or a different page.",
        );
    });
    return () => {
      stopped = true;
      cancel?.();
    };
  }, [doc, at, plain]);
  return (
    <>
      <button className="link" onClick={() => setPlain(!plain)}>
        {plain ? "Show PDF" : "Show text"}
      </button>
      <p role="status">{status}</p>
      {plain ? (
        <>
          <small>Extracted text may appear out of order.</small>
          <p className="passage" style={{ fontSize: zoom * 1.25 + "rem" }}>
            {!status &&
              (text ||
                "No readable text found. Switch to PDF view for scanned pages.")}
          </p>
        </>
      ) : (
        <div className="paper" tabIndex={0} role="region" aria-label="PDF page">
          <canvas
            ref={canvas}
            aria-label={"Page " + at}
            style={{ width: zoom * 100 + "%" }}
          />
        </div>
      )}
    </>
  );
}

export function Reader({
  item,
  initial,
  back,
  defaultSize,
  subjects,
}: {
  defaultSize: number;
  subjects: Subject[];
  item: Material | (typeof guides)[number];
  initial: number;
  back: string;
}) {
  const guide = "steps" in item;
  const pdf = !guide && item.kind === "PDF";
  const count = guide ? item.steps.length : item.count;
  const [at, setAt] = useState(Math.min(initial, count));
  const [zoom, setZoom] = useState(defaultSize / 100);
  useEffect(() => setZoom(defaultSize / 100), [defaultSize]);
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [lines, setLines] = useState<string[]>(guide ? item.steps : []);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [composer, setComposer] = useState<CardOrigin>();
  const [openingCard, setOpeningCard] = useState(false);
  const article = useRef<HTMLElement>(null);
  const id = item.id;

  useEffect(() => {
    if (guide) return;
    let closed = false;
    let destroy: () => void;
    async function load() {
      const result = await getBody(id);
      if (!result) throw Error();
      if (Array.isArray(result.content)) {
        setLines(result.content);
        return;
      }
      const { openPdf } = await import("./pdf");
      const bytes = await result.content.arrayBuffer();
      if (closed) return;
      const task = openPdf(bytes);
      destroy = () => void task.destroy();
      const loaded = await task.promise;
      if (!closed) setDoc(loaded);
    }
    load().catch(() => {
      if (!closed)
        setError(
          "Unable to open this material. Return to your library and try again.",
        );
    });
    return () => {
      closed = true;
      destroy?.();
    };
  }, [id, guide]);

  const ready = Boolean(doc || lines.length);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    setSaved("Saving…");
    remember(id, at, guide)
      .then(() => {
        if (active) setSaved("Position saved");
      })
      .catch((e) => {
        if (active) setSaved(message(e));
      });
    return () => {
      active = false;
    };
  }, [id, at, guide, ready]);

  // Keep the current paragraph at the top even when text size changes.
  useEffect(() => {
    const container = article.current;
    if (!container) return;
    const current = container.children[at - 1] as HTMLElement;
    if (current) container.scrollTop = current.offsetTop;
  }, [lines, zoom]);
  function go(next: number) {
    if (next < 1 || next > count) return;
    const current = article.current?.children[next - 1] as HTMLElement;
    if (current && article.current)
      article.current.scrollTop = current.offsetTop;
    document.querySelector(".paper")?.scrollTo(0, 0);
    setAt(next);
  }
  const unit = pdf ? "Page" : "Paragraph";
  async function makeCard() {
    setOpeningCard(true);
    const source = { id, title: item.title, at, unit } as const;
    let excerpt = lines[at - 1] ?? "";
    try {
      if (doc) {
        const content = await (await doc.getPage(at)).getTextContent();
        excerpt = content.items
          .map((value) => ("str" in value ? value.str : ""))
          .join(" ")
          .trim();
      }
    } catch {
      // Scans and pages without readable text still support dictation.
    } finally {
      setOpeningCard(false);
    }
    setComposer({
      source,
      excerpt: excerpt.slice(0, 1500),
      subject:
        (!guide &&
          subjects.find((subject) => subject.id === item.subjectId)?.name) ||
        "Personal study",
    });
  }

  return (
    <section className="reader">
      {composer && (
        <CardComposer origin={composer} close={() => setComposer(undefined)} />
      )}
      <a className="link" href={back}>
        <ArrowLeft size={20} /> Back to{" "}
        {back === "#/"
          ? "Today"
          : back.startsWith("#/notes")
            ? "Notes"
            : back === "#/flashcards"
              ? "Flashcards"
              : back === "#/features"
                ? "Features"
                : "Library"}
      </a>
      <h1>{item.title}</h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : !ready ? (
        <p role="status">Opening…</p>
      ) : (
        <>
          <div className="toolbar">
            <div className="row">
              <button
                aria-label={"Previous " + unit}
                disabled={at <= 1}
                onClick={() => go(at - 1)}
              >
                <ChevronLeft />
              </button>
              <label>
                {unit}{" "}
                <select
                  aria-label={unit}
                  value={at}
                  onChange={(e) => go(Number(e.target.value))}
                >
                  {Array.from({ length: count }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>{" "}
                of {count}
              </label>
              <button
                aria-label={"Next " + unit}
                disabled={at >= count}
                onClick={() => go(at + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="row">
              <button
                aria-label="Decrease size"
                disabled={zoom <= 0.75}
                onClick={() => setZoom(zoom - 0.25)}
              >
                <Minus />
              </button>
              <span>{zoom * 100}%</span>
              <button
                aria-label="Increase size"
                disabled={zoom >= (pdf ? 3 : 2)}
                onClick={() => setZoom(zoom + 0.25)}
              >
                <Plus />
              </button>
            </div>
            <RecordButton
              subjects={subjects}
              source={{ id, title: item.title, at, unit }}
              subjectId={guide ? "" : item.subjectId}
            />
            <button disabled={openingCard} onClick={() => void makeCard()}>
              {openingCard ? "Opening flashcard…" : "Make flashcard"}
            </button>
          </div>
          <small role="status">{saved}</small>
          {doc ? (
            <PdfPage doc={doc} at={at} zoom={zoom} />
          ) : (
            <article
              ref={article}
              tabIndex={0}
              aria-label="Reading text"
              style={{ fontSize: zoom * 1.25 + "rem" }}
              onScroll={(e) => {
                const container = e.currentTarget;
                let index = 0;
                while (
                  index + 1 < lines.length &&
                  (container.children[index + 1] as HTMLElement).offsetTop <=
                    container.scrollTop + 2
                )
                  index++;
                setAt(index + 1);
              }}
            >
              {lines.map((line, i) => (
                <p key={i} aria-current={i + 1 === at ? "location" : undefined}>
                  {line}
                </p>
              ))}
            </article>
          )}
        </>
      )}
    </section>
  );
}
