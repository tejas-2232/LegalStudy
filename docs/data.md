# Data, contracts and offline behaviour

## Logical schema

One IndexedDB database per origin and browser profile. Use UUIDs, UTC timestamps, schema version and integer row revisions. Mutable records have created and updated times. Enforce references in transactions because IndexedDB lacks foreign keys.

| Store | Fields beyond ID | Indexes and integrity |
|---|---|---|
| subjects | name, normalizedName | unique normalized name, trim and reject blanks |
| documents | subjectId?, title, kind, size, sha256, pageOrParagraphCount, lastLocator?, lastOpenedAt? | subjectId, lastOpenedAt, hash for duplicate prompt |
| bodies | documentId as key, PDF blob or UTF-8 text | exactly one immutable body per document |
| notes | subjectId?, title, body, documentId?, locator? | documentId, subjectId, updatedAt |
| cards | subjectId?, question, answer, noteId?, documentId?, locator?, archivedAt? | noteId, documentId, subjectId |
| schedules | cardId as key, state, stability, difficulty, dueAt, lastReviewAt?, repetitions, lapses, learningSteps, engineVersion, parameterSet, full engine snapshot | dueAt, one per card |
| reviews | eventId as key, cardId, rating, reviewedAt, studyDay, priorRevision, before and after snapshots, engineVersion, parameterSet, subjectIdAtReview? | unique cardId + priorRevision, studyDay, cardId + reviewedAt |
| preferences | singleton, readingScale, studyZone, lastExportAt?, schemaVersion | default Asia/Kolkata, show zone in progress |

A subject groups many documents, notes and cards. A document anchors many notes and cards. A note can seed many cards. Locations are one-based PDF page or text paragraph numbers checked against the immutable body. Removing a subject clears current assignments. Retain historical subject IDs for deleted groups under “Former subjects”. Deleting a document removes its body and clears anchors after a count-based warning. Deleting a note detaches its cards. Archiving retains history and excludes a card from review. Erase removes everything.

## MVP application API

Internal typed operations only. Success returns the listed value after commit. Failure returns a stable code, recoverability and safe field errors. Handle INVALID_INPUT, UNSUPPORTED_FILE, NOT_FOUND, STALE_REVISION, STORAGE_FULL, STORAGE_UNAVAILABLE and UNSUPPORTED_VERSION. Read lists in stable order with a cursor and default limit 30.

| Operation | Input → result |
|---|---|
| saveSubject / removeSubject | name with optional existing ID and expected revision → subject, or ID and revision → detached counts |
| importDocument / openDocument | title, optional subject, file or text → document metadata, or ID → metadata and body |
| savePosition / deleteDocument | ID, revision and validated location or confirmed removal → updated record or detached counts |
| listItems | collection, optional subject, query, cursor → summaries and next cursor |
| saveNote / deleteNote | text and optional anchor or ID for deletion, revision for updates → note or detached count |
| saveCard / setArchived | sides and optional links or archive flag, revision for updates → card and schedule |
| nextDue | optional subject and injected current time → eligible question and schedule revision or next due time |
| rateCard | eventId, cardId, expected schedule revision, rating → committed event and due time |
| progress | subject filter and current time → today count, seven-day distinct count, rating histogram and due count |
| exportWorkspace / inspectBackup / restoreWorkspace | snapshot → archive, archive → validation report and counts, confirmed valid archive → restored counts |

Create cards due immediately. Select active cards due at or before now by earliest due time then ID. New cards use the FSRS initial state. Recheck eligibility and revision inside the write transaction. An identical event retry returns the prior result, conflicting reuse fails. Commit review and schedule together. Reject backward timestamps preceding the last review and prompt to check the device clock. Refresh other tabs on changes. Count committed events by study day, including repeat attempts. Seven days includes today and six prior local dates. Use historical subject for activity and current subject for due counts.

## Offline and recovery

1. Precache the complete versioned application shell, routes, local fonts, PDF worker and required character maps. Verify readiness before showing Offline ready. First visit needs connectivity. Use cache only for trusted application assets. Keep private records out of HTTP caches.
2. Probe a real storage write. Request persistent storage where allowed, explain eviction and private mode limits, check available space and handle quota errors transactionally. Save notes after a short idle interval and flush on navigation. Show pending state until committed.
3. Prompt for updates after saves. Close older connections before schema upgrades, run transactional migrations, preserve data on failure and surface recovery instructions. Test old data before releasing each upgrade.
4. Lawloop exports a versioned .lawloop file with a bounded JSON manifest followed by raw binary bodies. Per-record SHA-256 checks verify integrity. The file is readable private data. Full backups contain all study records. Changes compare the current inventory against the previous file and contain only new or changed records. Restore validates first and inserts transactionally. Existing records survive and conflicting note text is imported as a separate version. Keep the full backup and the change files in order.
5. Transfer is a point-in-time copy. Verify the download before relying on it. Deletions do not propagate. An existing reading position or subject is preserved when its incoming version differs. A new full backup captures the current state independently. Files exclude account credentials and the local ownership link. There is no background sync.

## Future HTTP proposal requiring identity approval

Same-origin JSON under /v1, authenticated secure session and CSRF protection on writes. Derive owner from session. PostgreSQL adds users and owner_id to personal tables with composite owner and record keys, matching foreign keys and row-level policies. Store private bodies behind authorized access. Add owner-scoped operations, tombstones and monotonically ordered server changes.

| Endpoint | Contract |
|---|---|
| POST /v1/sync/push | operations with opId, entity, id, baseRevision and payload → 200 per-operation applied revision or conflict and current revision |
| GET /v1/sync/pull?cursor=… | opaque owner-bound cursor → ordered changes including deletions, nextCursor and hasMore |
| PUT /v1/documents/{id}/body | bounded binary with digest → 201 immutable body reference, identical retry 200 |
| POST /v1/questions | question, allowed source IDs, jurisdiction and asOf date → 200 grounded answer with claim citations or abstention |

Use 401 for absent session, 404 for inaccessible objects, 409 for incompatible state, 413 for oversized input, 422 for validation and 429 with retry guidance for limits. Error envelope contains code, safe message and request ID. Publish OpenAPI and contract tests with the backend.

Queue mutations atomically with local edits. Push in dependency order, retry with bounded backoff and deduplicate by owner and opId. Apply each pull page and cursor atomically. Preserve conflicting edits for user resolution including delete versus edit. Union distinct review events and recompute canonical schedules server-side in validated time and ID order with versioned parameters. Require full reconciliation after tombstone expiry. Explicitly consent to first upload and isolate caches on account switch.

## Implemented voice storage (2A)

Dexie v2 adds notes indexed by creation time, subject and source ID, plus recordings keyed by the same UUID. Audio blobs are kept outside list queries. A stopped recording and draft commit together. Edits and deletion require a matching revision. Source links snapshot the document or guide ID, title, page or paragraph number and unit. Deleting a material detaches the reference while retaining the recording. Removing a subject clears its assignment. Language preference is stored locally. Live caption consent resets when leaving Notes.

## English drafts (2B)

The v2 note record adds an optional `english` string with no new index. Existing notes with no English text remain valid. Each record keeps `language` (en-IN, hi-IN or mr-IN), `transcript` and a separate audio blob. Search checks the title, both texts and linked material title. A candidate stays in component memory until accepted. **Use draft** updates the editor. **Save note** commits the edited fields with a revision check. Discarding a candidate, cancelling processing or losing the model cache leaves the saved audio intact. Text edits require an explicit save. Browser closure can lose unsaved edits. No audio, notes or documents are put in the service worker cache.

## Curated flashcard reviews

The app bundles stable IDs and content from the Semester I question bank. IndexedDB v4 adds immutable review records with an event ID, card ID, time and recall grade. A transaction rejects stale or early submissions. The pinned FSRS version replays events in timestamp and ID order. The app needs no account or network connection to review after its offline assets have cached.

Backup v2 includes review events. The importer accepts v1 backups as well. Restoring the same event ID is idempotent. Separate review events from different devices are replayed together. Changing the bundled questions should use new IDs when the meaning of a card changes.

## Personal flashcards

IndexedDB v5 adds confirmed personal cards and resumable local text drafts. Each card has a question, one correct answer, three different distractors, a stable ID, a subject label and source metadata. A saved voice note can supply its English text for the answer. Recording individual fields reuses the on-device speech worker. The first use requires the model assets, unless already cached. Playback of the most recent dictated field is available in the editor. Temporary audio is discarded when the editor closes. Review the transcript before saving.

After saving, My cards uses the same FSRS review events as the curated deck. Practice does not create review events. Backup v3 carries the cards, source IDs, retained excerpts and review events. The reader and note links are available when those records exist. A card stays usable when its source is unavailable. V1 and v2 backups remain readable. In-progress text drafts are local and excluded from backups.

## Contract Act search

Authenticated `POST /rest/v1/rpc/lawloop_search_contract_act` accepts `{"search_text":"Section 71"}` with up to 160 characters. A successful response is a JSON array of at most eight excerpts. Each row has `reference`, `heading`, `excerpt`, `pdf_page` and `source_url`. An unsupported query yields an empty array. The fixed source link and its page anchor must agree with the cited page in the response.

The corpus uses the provision reference as its key. The section number lets a bare lookup such as `2` retrieve all indexed clauses of that section. English full-text search weights editorial headings and keywords ahead of the quoted passage. Results with equal rank sort by section number and reference. Learner sessions can only access the corpus through the search function. [Corpus and verification](contract-act-search.md)
