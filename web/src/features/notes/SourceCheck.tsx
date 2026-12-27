import { useState } from "react";
import type { Source } from "../../storage/notes";
import { readPassage, missingNumbers } from "./review";

export function SourceCheck({
  source,
  english,
}: {
  source: Source;
  english: string;
}) {
  const [passage, setPassage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const absent = passage ? missingNumbers(english, passage) : [];
  async function check() {
    setBusy(true);
    try {
      setPassage(await readPassage(source));
    } catch {
      setPassage("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sourceCheck">
      <button disabled={busy} onClick={check}>
        {busy
          ? "Opening…"
          : "Compare with " + source.unit.toLowerCase() + " " + source.at}
      </button>
      {passage !== undefined &&
        (passage ? (
          <>
            <small>
              {source.title} · {source.unit} {source.at}
            </small>
            <p className="excerpt" tabIndex={0}>
              {passage}
            </p>
            {absent.length > 0 && (
              <p role="alert">
                Numbers missing from this passage — {absent.join(", ")}
              </p>
            )}
            <small>
              Check the legal wording yourself. Only written digits are compared
              automatically.
            </small>
          </>
        ) : (
          <small>
            Text unavailable. Open the original material to check it.
          </small>
        ))}
    </div>
  );
}
