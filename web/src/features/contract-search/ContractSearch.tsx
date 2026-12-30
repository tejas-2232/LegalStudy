import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ExternalLink, Search } from "lucide-react";
import { onlineLibrary } from "../../storage/cloud";
import {
  ContractSearchError,
  contractQueryLimit,
  type ContractPassage,
} from "../../storage/contractSearch";
import "./contract-search.css";

const examples = ["Section 71", "Free consent", "Damages for breach"];

type SearchState =
  | { phase: "searching" }
  | { phase: "success"; results: ContractPassage[] }
  | { phase: "error"; error: string };

export function ContractSearch() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<SearchState>();
  const active = useRef<AbortController>(undefined);

  useEffect(() => () => active.current?.abort(), []);

  async function submit(input: string) {
    const value = input.trim();
    if (!value) return;
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setQuery(value);
    setState({ phase: "searching" });

    try {
      const library = onlineLibrary();
      if (!library)
        throw new ContractSearchError(
          "Open your online library to search the Act.",
        );
      const results = await library.searchContractAct(value, request.signal);
      if (!request.signal.aborted) setState({ phase: "success", results });
    } catch (err) {
      if (!request.signal.aborted) {
        setState({
          phase: "error",
          error:
            err instanceof ContractSearchError
              ? err.message
              : "Contract Act search is unavailable. Try again.",
        });
      }
    } finally {
      if (active.current === request) active.current = undefined;
    }
  }

  const results = state?.phase === "success" ? state.results : [];
  const searching = state?.phase === "searching";

  return (
    <section className="contractSearch" aria-labelledby="contract-title">
      <a className="link contractBack" href="#/features">
        <ArrowLeft size={20} aria-hidden="true" /> Back to Features
      </a>
      <div className="contractSearchPanel">
        <h1 id="contract-title">Search the Indian Contract Act</h1>
        <p>
          Find excerpts from selected provisions in sections 1–75 of the Indian
          Contract Act, 1872.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit(query);
          }}
        >
          <label htmlFor="contract-query">Section number or keywords</label>
          <div className="contractSearchControls">
            <input
              id="contract-query"
              type="search"
              value={query}
              maxLength={contractQueryLimit}
              onChange={(event) => setQuery(event.target.value)}
              required
            />
            <button className="primary" disabled={searching || !query.trim()}>
              <Search size={20} aria-hidden="true" /> Search
            </button>
          </div>
        </form>
        <div
          className="contractExamples"
          role="group"
          aria-label="Example searches"
        >
          {examples.map((term) => (
            <button
              key={term}
              onClick={() => void submit(term)}
              disabled={searching}
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {state && (
        <section aria-labelledby="contract-results">
          <h2 id="contract-results">Search results</h2>
          {state.phase === "searching" && (
            <p role="status">Searching the Act…</p>
          )}
          {state.phase === "error" && <p role="alert">{state.error}</p>}
          {state.phase === "success" && (
            <p role="status">
              {results.length
                ? results.length +
                  (results.length === 1
                    ? " matching excerpt"
                    : " matching excerpts")
                : "No matching excerpts. Try fewer words or a section number."}
            </p>
          )}
          {results.map((item) => (
            <article className="contractPassage" key={item.reference}>
              <h3>
                Section {item.reference} · {item.heading}
              </h3>
              <blockquote>{item.excerpt}</blockquote>
              <a
                href={item.source_url}
                target="_blank"
                rel="noreferrer"
                aria-label={
                  `PDF page ${item.pdf_page}: open section ` +
                  item.reference +
                  " in the source PDF (opens in a new tab)"
                }
              >
                <BookOpen size={19} aria-hidden="true" /> PDF page{" "}
                {item.pdf_page}
                <ExternalLink size={17} aria-hidden="true" />
              </a>
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
