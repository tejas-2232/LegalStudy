import { useOnlineStudy } from "../../storage/cloud";
import { useState } from "react";
import {
  Plus,
  Search,
  FileText,
  FolderOpen,
  Ellipsis,
  ChevronRight,
  LockKeyhole,
  ClipboardPen,
  FileUp,
} from "lucide-react";
import {
  addMaterial,
  message,
  move,
  removeMaterial,
  removeSubject,
  saveSubject,
  type Library,
  type Material,
  type Subject,
} from "../../storage/library";
import { Dialog } from "../../ui/Dialog";

type Close = { close: () => void };
export function AddButton({
  open,
  variant = "primary",
}: {
  open: () => void;
  variant?: "primary" | "secondary";
}) {
  return (
    <button className={variant} onClick={open}>
      <Plus />
      Add material
    </button>
  );
}
function SubjectChoices({ subjects }: { subjects: Subject[] }) {
  return (
    <>
      <option value="">Unassigned</option>
      {subjects.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </>
  );
}

export function AddMaterial({
  subjects,
  close,
  initial,
}: { subjects: Subject[]; initial: string } & Close) {
  const online = useOnlineStudy();
  const [pdf, setPdf] = useState(true);
  const [file, setFile] = useState<File>();
  const [text, setText] = useState("");
  const [fileTitle, setFileTitle] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const title = pdf ? fileTitle : textTitle;
  const setTitle = pdf ? setFileTitle : setTextTitle;
  const [subject, setSubject] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title="Add material"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || (pdf && !file)) return;
          setBusy(true);
          try {
            const id = await addMaterial(title, subject, pdf ? file! : text);
            close();
            location.hash = "/read/" + id;
            navigator.storage?.persist?.().catch(() => {});
          } catch (err) {
            setError(message(err));
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <div className="segmented">
            <button
              type="button"
              aria-pressed={pdf}
              onClick={() => {
                setPdf(true);
                setError("");
              }}
            >
              <FileUp />
              Upload PDF
            </button>
            <button
              type="button"
              aria-pressed={!pdf}
              onClick={() => {
                setPdf(false);
                setError("");
              }}
            >
              <ClipboardPen />
              Paste text
            </button>
          </div>
          <label hidden={!pdf}>
            PDF file <small>Up to 20 MB and 300 pages</small>
            <input
              type="file"
              accept=".pdf,application/pdf"
              required={pdf}
              onChange={(e) => {
                const selected = e.target.files?.[0];
                setFile(selected);
                if (selected)
                  setTitle(selected.name.replace(/\.pdf$/i, "").slice(0, 150));
              }}
            />
          </label>
          {!pdf && (
            <label>
              Study text
              <textarea
                required
                maxLength={200000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste your reading here…"
              />
            </label>
          )}
          <label>
            Title
            <input
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Subject
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              <SubjectChoices subjects={subjects} />
            </select>
          </label>
          <p className="notice">
            <LockKeyhole size={19} />
            {online
              ? "Saved to your private online library."
              : "Saved only in this browser. Anyone using this profile can read your files. Clearing site data removes them. Keep your originals."}
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="primary">
            {busy ? "Opening…" : "Save and read"}
          </button>
        </fieldset>
      </form>
    </Dialog>
  );
}

export function Subjects({ data }: { data: Library }) {
  const [editing, setEditing] = useState<Subject | null>();
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  function edit(s: Subject | null | undefined) {
    setEditing(s);
    setError("");
    setRemoving(false);
  }
  return (
    <>
      <div className="between heading">
        <h1>Subjects</h1>
        <button className="primary" onClick={() => edit(null)}>
          <Plus />
          Add subject
        </button>
      </div>
      {!data.subjects.length && (
        <p>Create a subject to group related PDFs and texts in your library.</p>
      )}
      {data.subjects.map((s) => {
        const count = data.materials.filter(
          (item) => item.subjectId === s.id,
        ).length;
        return (
          <div className="entry" key={s.id}>
            <a href={"#/library/" + s.id}>
              <FolderOpen />
              <span>
                {s.name}
                <small>
                  {count} {count === 1 ? "item" : "items"}
                </small>
              </span>
            </a>
            <button aria-label={"Edit " + s.name} onClick={() => edit(s)}>
              <Ellipsis />
            </button>
          </div>
        );
      })}
      {editing !== undefined && (
        <Dialog
          title={
            removing
              ? "Remove subject?"
              : editing
                ? "Edit subject"
                : "Add subject"
          }
          close={() => edit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (editing && removing) await removeSubject(editing.id);
                else
                  await saveSubject(
                    String(new FormData(e.currentTarget).get("name")),
                    editing?.id,
                  );
                edit(undefined);
              } catch (err) {
                setError(message(err));
              }
            }}
          >
            {removing ? (
              <p>
                Remove “{editing?.name}”? Its materials will stay in your
                library under Unassigned.
              </p>
            ) : (
              <label>
                Subject name
                <input
                  name="name"
                  required
                  maxLength={70}
                  defaultValue={editing?.name}
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="between">
              <button type="submit" className={removing ? "danger" : "primary"}>
                {removing ? "Confirm removal" : "Save subject"}
              </button>
              {editing && !removing && (
                <button
                  className="link red"
                  type="button"
                  onClick={() => setRemoving(true)}
                >
                  Remove subject
                </button>
              )}
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

function EditMaterial({
  item,
  subjects,
  close,
}: { item: Material; subjects: Subject[] } & Close) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title={deleting ? "Delete material?" : "Manage material"}
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            if (deleting) await removeMaterial(item.id);
            else
              await move(
                item.id,
                String(new FormData(e.currentTarget).get("subject")),
              );
            close();
          } catch (err) {
            setError(message(err));
          }
        }}
      >
        <p>{item.title}</p>
        {deleting ? (
          <p>
            This deletes this copy and its reading position. Voice notes stay in
            Notes and lose their link to this material.
          </p>
        ) : (
          <label>
            Subject
            <select name="subject" defaultValue={item.subjectId}>
              <SubjectChoices subjects={subjects} />
            </select>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="between">
          <button type="submit" className={deleting ? "danger" : "primary"}>
            {deleting ? "Confirm deletion" : "Save changes"}
          </button>
          {!deleting && (
            <button
              type="button"
              className="link red"
              onClick={() => setDeleting(true)}
            >
              Delete
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

export function LibraryView({
  data,
  filter,
  open,
  query,
  setQuery,
}: {
  data: Library;
  filter: string;
  open: () => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  const [editing, setEditing] = useState<Material>();
  const visible = data.materials.filter(
    (m) =>
      (filter === "all" || m.subjectId === filter) &&
      m.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="between heading">
        <h1>Library</h1>
        <AddButton open={open} />
      </div>
      <div className="controls">
        <label>
          <Search />
          <input
            aria-label="Search by title"
            placeholder="Search by title"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter by subject"
          value={filter}
          onChange={(e) => {
            location.hash = "/library/" + (e.target.value || "none");
          }}
        >
          <option value="all">All subjects</option>
          <SubjectChoices subjects={data.subjects} />
        </select>
      </div>
      <a className="link" href="#/subjects">
        Manage subjects
      </a>
      {!data.materials.length ? (
        <p>Add a PDF or paste text to start your library.</p>
      ) : !visible.length ? (
        <>
          <p>No matching materials.</p>
          <a className="link" href="#/library" onClick={() => setQuery("")}>
            Clear filters
          </a>
        </>
      ) : null}
      {visible.map((item) => {
        const position = data.positions.find((p) => p.id === item.id);
        return (
          <div className="entry" key={item.id}>
            <a href={"#/read/" + item.id}>
              <FileText />
              <span>
                {item.title}
                <small>
                  {data.subjects.find((s) => s.id === item.subjectId)?.name ||
                    "Unassigned"}{" "}
                  · {item.kind} · {item.kind === "PDF" ? "Page" : "Paragraph"}{" "}
                  {position?.at || 1} of {item.count}
                </small>
              </span>
              <ChevronRight />
            </a>
            <button
              aria-label={"Manage " + item.title}
              onClick={() => setEditing(item)}
            >
              <Ellipsis />
            </button>
          </div>
        );
      })}
      {editing && (
        <EditMaterial
          item={editing}
          subjects={data.subjects}
          close={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
