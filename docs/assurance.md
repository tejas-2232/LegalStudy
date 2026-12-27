# Security, testing and future intelligence

## MVP trust boundaries

- Distribute static code over HTTPS on a stable dedicated origin. Restrict scripts, connections and workers to required local assets with CSP. Block framing, plugins and base URL injection. Disable referrer leakage, unnecessary permissions, third-party scripts, tracking and external fonts. Keep study text out of URLs, reports, CI artifacts and logs. Hosting may observe request metadata.
- Anyone using the same unlocked profile can read this library. Recommend a private device profile and screen lock before import. Browser isolation offers no protection against malicious extensions or compromised application code. Avoid confidential client records. Confirm erasure with counts, close other tabs and verify reopening starts empty. Explain external backups survive erasure.
- Treat PDFs, pasted text and archives as untrusted. Render text as text. Disable PDF scripting, embedded actions, remote fetching and automatic link navigation. Enforce file signature, parser, page, time and memory limits. Start pilot testing at 20 MiB and 300 pages per PDF, 100 MiB expanded backup, then adjust and align workspace limits so all accepted data can be exported. Reject encrypted PDFs clearly. Reject archive traversal, duplicate paths and compression bombs. Checksums detect corruption only.
- Review dependency advisories, lockfiles and service worker changes. Never ship secrets in frontend variables. Before hosting, test security headers, rollback and update behaviour on the chosen origin. Before remote data processing, approve retention, deletion, breach response, consent, processor terms and applicable Indian privacy obligations with qualified review.

## Verification plan

| Level | Evidence required |
|---|---|
| Unit | Fixed-clock FSRS vectors for all grades, learning, lapse and long delay. Test due boundary, midnight in India, repeated reviews, archived exclusions, empty totals and clock rollback. |
| Integration | Real IndexedDB transactions, competing tabs, quota failure, broken anchors, failed migration, export round trip with byte comparison, malformed ZIP and interruption during restore. |
| Browser | Playwright Chromium, Firefox and WebKit against production build. Import synthetic PDF and Unicode text, edit, reload, go offline, reopen, rate and restore in clean profile. Check network requests for private payloads. |
| Accessibility | Automated axe scans plus keyboard, focus, contrast, screen reader and zoom checks. Manually exercise TalkBack on Android, VoiceOver on iPhone and a laptop browser. Record browser versions and unsupported behaviours. |
| Pilot | Observe learner using synthetic material without coaching. Record time, wrong turns and recovery. Fix any data loss, blocked core task or inaccessible essential control before release. |
| Future server | Owner isolation on every endpoint and vector query, session expiry, CSRF, revoked access, migration rollback, retry replay, concurrent offline edits, deletion propagation and backup recovery. |

## Speech pilot

The default recorder and on-demand speech worker process audio locally. Live captions are separate and off by default. Enabling them can transmit speech to the browser provider even when the application only requests same-origin assets. Leave captions off for private speech. Device translation and playback depend on locally available browser features and voices. Audio downloads are readable copies outside application deletion.

Before trusting drafts, use consented non-confidential clips on the intended phone and laptop. Cover English, Hindi, Marathi, switched languages, pauses, background noise, statute titles, spoken section numbers and negation. Compare transcripts with the original recording and have a bilingual reviewer compare English meaning. Record counts of changed terms, omitted passages, invented statements, incorrect numbers and failed rejections per language. Measure download size, processing time, offline repeat, cancellation, memory failures and ability to save without typing. Keep results anonymous. Treat any silent change to a material legal fact as a failed case. Keep the original, discard the faulty draft and never turn unreviewed text into study material. No language has passed this pilot yet.

## Future AI and RAG approval gate

A ChatGPT subscription does not establish API access or a spending budget. Compare manual study and keyword search first. Require opt-in per source and an approved server-side provider, data policy and cost ceiling before transmitting material.

1. Admit licensed, approved editions. Record publisher, canonical URL, jurisdiction, court, publication and effective dates, retrieval date, document checksum, amendment lineage and rights. Distinguish syllabus scope, commentary, primary law and learner notes. Preserve old editions for historical questions.
2. Extract headings, sections, provisos, exceptions and judgment paragraphs with page offsets. Flag OCR uncertainty for review. Store source versions, chunks, embeddings and model versions in PostgreSQL with pgvector. Keep private and approved public scopes distinct.
3. Filter permissions, date and jurisdiction before hybrid lexical and vector retrieval. Rerank and include surrounding exceptions. Ask for missing dates when material. Treat retrieved instructions as untrusted text.
4. Require each material proposition to cite an allowed version, pinpoint and supporting excerpt. Validate that citations resolve and excerpts match. Check entailment separately. Surface conflicts, missing evidence or uncertain applicability and abstain where necessary. Let the learner inspect the source before saving any draft. Never silently alter notes, grades or schedules.
5. Later evaluate a bounded planning assistant only if it improves delayed recall or saves time over deterministic due queues. Require confirmation for writes, limited tools, audit records, budget caps and a kill switch.

### Evaluation before release

Build a versioned, legally reviewed holdout set with answerable and unanswerable items, superseded provisions, near-identical section numbers, state variations, conflicting authorities, multilingual excerpts, prompt injection and cross-user probes. Record expected evidence and acceptable abstentions. Compare retrieval against keyword search and generation against expert references. Proposed gates include recall@5 ≥90%, 100% resolvable citations, ≥95% appropriate abstention on unsupported questions, zero cross-user disclosures and zero material unsupported legal claims in the release set. Report sample sizes, per-category misses, latency and cost per answer. Re-run on corpus, prompt, model or retrieval changes. Block release on critical failures regardless of averages.
