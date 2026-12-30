# Delivery plan and approval register

Status — M1 and 2A implemented. 2B implemented for experimental review. The local speech model needs a real-voice pilot before relying on it for exam preparation. Subsequent milestones await approval. Each ends with a demo, test evidence, limitations and an updated roadmap. Keep incomplete features out of navigation.

## M1 review evidence

- The static web app in web/ includes Today, Library, Subjects, reading preferences, local import and automatic page or paragraph resume. Three optional study technique guides exercise the reader. Course tables and personal files stay outside the build.
- Local production build, strict TypeScript and lint passed on Node 24. Three Vitest storage tests and four Playwright Chromium tests passed. Checks include duplicate imports, removal, invalid input, simulated quota failure, Marathi text, title search, keyboard navigation, axe scans, 320px reflow and restoration of page 7 of a generated ten-page PDF offline.
- Additional local smoke check with the supplied 97-page Syllabus.pdf in a touch-enabled 390px viewport restored page 3 offline at 125%, extracted the semester text and returned to PDF view. Phone and laptop sizes were emulated. No personal PDF or screenshot is committed.
- P2–P3 verified in Chromium. P1 installation, physical-device checks, screen reader checks, Safari, Firefox and remote CI remain unverified. The preview host accepts the configured hostname locally. The cloud outbound proxy denied the external preview request, so owner-side access needs confirmation.
- Retain original files. This stage has no recovery or cross-device sync. A browser profile, origin or storage change can lose access. Limits are 20 MiB and 300 pages per PDF, 200,000 characters and 5,000 paragraphs per pasted text, and 100 MiB per library. Password-protected PDFs require a readable copy. Scans may have no text layer.
- The revised voice plan takes priority over the original typed-notes sequence.

## 2A · voice notebook

Implemented Notes, reader-linked recording, language preferences, optional live captions, pause and resume, automatic audio draft on stop, playback, search, audio download, editing and deletion. Original audio stays in IndexedDB. Close the recording screen to stop and retain a draft. Keep the tab open until saving completes. A forced browser shutdown during capture can lose the active recording. Maximum five minutes per recording. Live captions are opt-in on Notes and may involve browser-provider processing. Device and provider language support varies.

Local checks passed for strict build, lint, four storage tests and four M1 Chromium tests. Two microphone tests passed after fixing local media playback permissions, including simulated permission denial and an offline synthetic microphone recording with pause, playback, reload and source navigation. Live provider recognition and physical device microphones still require device checks.

## 2B · English study notes

Implemented in web/src/features/notes, web/src/storage/notes.ts, web/vite.config.ts, web/tests/voice.spec.ts, the web CI workflow and netlify.toml. Existing 2A audio drafts can be reopened. Choose the spoken language, request a draft, compare it with the recording and linked source, then discard or accept and explicitly save. The original recording stays available in either case. The model needs an initial download and may be slow on phones. Netlify is configured for a static HTTPS site. No hosting or backend was provisioned.

- Local Node 24 clean lockfile install, lint, strict production build, six Vitest tests and eight Chromium browser tests passed. Tests include simulated microphone input and denial, late captions, an on-device translator stub, linked paragraph comparison, number warnings, preserving both texts after reload and saving audio offline without a downloaded model.
- Additional production Chromium checks with synthetic English, Hindi, Marathi and mixed speech exercised the actual quantized model. A synthetic English audio stream went through MediaRecorder, inference, save, reload and a second inference offline. Local checks used the proposed Netlify response headers. The editor fit Chromium viewports of 320, 390 and 1366 CSS pixels without horizontal scrolling. The model misheard “Contract” as “Contra act”. Indic samples produced serious transcription and translation errors. A mixed sample lost Hindi entirely. Tests cover rejecting repeated fragments, wrong-script results and changed written digits. Plausible mistakes can pass these checks. Do not use unchecked drafts as legal sources.
- Physical microphones, real browser caption providers and Translator language support, local read-aloud voices, Safari, Firefox, assistive technology, hosted Netlify behaviour and remote CI remain unverified. Before personal use, try short clips with the learner on the intended devices and follow the [speech pilot](assurance.md#speech-pilot). Retain recordings independently. There is no automatic transfer between devices.
- Next proposed milestone is local recovery. Confirm backup privacy requirements and a stable site address first. No Supabase or application login is needed for these milestones.

## Backup and restore

Settings provides a full backup, an incremental export based on the most recent backup file and a restore preview. The versioned .lawloop file keeps binary bodies separate from metadata. Restores add missing records, skip identical records and preserve conflicting note versions as separate copies. Existing document metadata, subjects and reading positions are kept when they differ. Deletions never propagate. A fresh browser should restore the full file first and then each changes file in order. Keep the files private and verify the downloads.

Local production build, lint, nine unit tests and nine Chromium tests passed. Tests cover five notes plus two, repeated restore, retaining conflicting note versions, damaged file rejection and offline playback with the linked paragraph in a fresh browser. Physical devices and hosted deployment await verification.

## M3 · Semester I flashcards

The first two Flashcards sets contain 25 curated questions from [the Semester I bank](semester-1-question-bank.md), with subject names, four answer choices per question, answer feedback, legal citations, four recall ratings and a due count. Choose one answer and select **Check answer** to see whether it was correct and read the explanation before rating recall. Review events are stored locally and replayed with the pinned FSRS scheduler to derive due dates. Full and incremental backups carry these events. **Practice any time** runs through the selected subject and question set even when no reviews are due. Its results show the score and let the learner retry missed questions or restart the subject. Practice only lasts for the current session and never writes review events. Saved voice notes and the reader now open a voice-first personal flashcard editor. Personal cards share the existing review and practice modes and appear under My cards. Local lint, production build, ten unit tests and twelve Chromium journeys passed. The browser test covers opening the deck offline, filtering by subject, checking correct and incorrect answers, viewing the citation, grading and reloading. The storage test covers restoring review history without duplication. Set 2 adds two questions per paper and preserves the IDs of all Set 1 questions.

## Personal flashcards review evidence

Choose **Make flashcard** in the reader or **Make flashcard from saved note** on a saved recording. Dictate the question, answer and distractors, then preview and save. The local draft survives closing the editor. Confirmed cards appear in **My cards**. Their source links and excerpts are backed up with the cards and review history. The offline status waits for service worker control so a fresh browser can open restored PDFs without reloading first.

Lint, the production build, eleven unit tests and thirteen Chromium tests passed. The personal-card browser journey exercised real recording capture and decoding with synthetic audio and mocked model output. It created both card types without typing their fields, resumed a draft, reviewed a card offline, and restored the cards and their links to the exact PDF page and voice note in a fresh browser. Physical-device dictation accuracy remains unverified.

## Google sign-in

Optional Supabase Auth uses Google OAuth with PKCE. Linking an existing local library requires explicit confirmation. A linked library is accessible through the app when the same account signs in. The setup guide records the provider and Netlify settings. [Google sign-in setup](google-sign-in.md).

## Implementation sequence

| Milestone | Scope and likely paths | Exit evidence |
|---|---|---|
| M1 · Read and resume | web/src/app, ui, storage, features/library, workers, public, tests and .github/workflows. Build a static PWA with a working Today and Library, subject management, text and PDF reading, saved position and offline shell. | P1–P3 with synthetic files, offline relaunch, accessible controls, storage failure and build checks. Use disposable data until recovery is tested. |
| 2A · Voice notebook | Notes, reader and local stores | P4 adapted for spoken input. See evidence above. |
| 2B · English study notes | Local speech recognition, translation and review | Preserve audio and check drafts against their source. |
| Recovery | Full and incremental backups with safe restore | Local browser tests passed. Workspace erasure remains separate. |
| M3 · Cards and review | Semester I deck, local review scheduling and backup integration | Curated deck and voice-first personal authoring from saved notes and readings are implemented. |
| M4 · Daily study and progress | Today, the shared flashcard schedule and existing review records | Resume the last reading, match the Flashcards due count and show distinct cards reviewed over seven days. |
| Pilot | Core journeys, release workflow and docs | Remaining P7 breakdowns, full regression of P1–P8, accessibility and a learner walkthrough. Release to an approved stable HTTPS origin. |

After MVP, decide separately on verified syllabus packs, authenticated backup and sync, grounded retrieval, then evaluated adaptive assistance. Each requires a fresh scope and approval.

## MVP acceptance checklist

- [ ] P1. A fresh phone and laptop browser open directly to a usable Today screen. First import explains local storage. Installation works on a supporting browser. A second profile sees no personal data.
- [x] P2–P3. Create a custom subject, import a 10-page PDF and Unicode text, search by title, resume page 7 and a saved paragraph after offline restart. Reject a corrupt file without losing work.
- [ ] P4. Write, edit and find a note offline. Follow its source and return. Delete its source with confirmation and retain readable notes. A failed save leaves the draft available.
- [ ] P5–P6. Create cards from a note and independently. Reveal before grading. Under a fixed clock each grade matches expected FSRS state. Double submission creates one review. Reload preserves due dates. Archived cards stay out of the queue.
- [ ] P7. For two cards graded three times today and a third graded eight days ago, show three reviews today and two distinct cards this week using a rolling seven-day window. Verify grade counts, subject filters and midnight rollover.
- [ ] P8. With connectivity disabled, reopen and complete the study loop. Restore an exported archive in an empty profile and compare document bytes, anchors, notes, schedules and totals. Reject corrupt archives without mutation and preserve existing items in occupied destinations.
- [ ] All core tasks work with keyboard, large text and a screen reader. No unresolved critical accessibility or data-loss defects. In the pilot, the learner resumes within two actions, completes a short review without help and explains how to protect a backup. Record observed results.
- [ ] CI passes on a clean checkout. Verify private content stays off the network and cached assets survive an offline launch. Measure on the target phone, aiming for a warm Today screen within two seconds and visible grade feedback within 300 ms.

## Decisions for the owner

**For M1** — Approve React DOM and IndexedDB for the browser, local PDF and pasted text, English labels, a single private browser profile and no login. Confirm the primary phone, browser and typical PDF size when available. Large scans may need OCR or smaller files. Validate these before fixing import limits.

**Before personal use** — Approve readable manual backups and empty-workspace restore. Decide whether encrypted backups are necessary. Browser eviction, changing website domains and shared profiles can expose or strand records. Confirm a backup routine and stable hosting address. If seamless phone and laptop continuity is essential, revisit identity and conflict handling before relying on two copies.

**Before distributing legal material** — Use the [KBCNMU 2024–25 map](nmu-llb.md) based on the supplied Syllabus.pdf for planning. Confirm college, teaching mode, recognition, admission year, semester, official papers, exam language, prescribed editions, permitted sources and reviewer. Approve rights for any bundled notes. See [study worksheet](study.md). Syllabus drift and amended laws require a date-specific review.

**Before remote features** — Netlify is selected. Confirm the site, cost cap and deployment permissions before publishing. Separately decide identity method, recovery, sync scope, deletion policy and conflict rules. Approve AI provider, billing, permitted inputs, retention, evaluation thresholds and source licenses before an AI pilot. No expenditure is authorized.

**Engineering risks** — Browser installation and storage differ across platforms. Keep tab use functional and test restoration on real devices. PDF text order can be inaccurate. Keep the original page accessible. Scheduler upgrades can shift dates. Version fixtures and migrate explicitly. A new service worker can encounter old data. Test upgrades with two open tabs.

## Online library pilot

This milestone adds Google sign-in on the home page in cloud mode, private Supabase Storage and database rules, a one-time library transfer and verification from a second browser. Scope includes PDFs and text, voice notes, subjects, positions, personal flashcards and review history. Enabling production for the pilot requires applying the migration, setting the Netlify build flag and checking the live Google project. Removing existing local copies, offline access and multi-library merging are separate decisions. [Setup and verification](cloud-library.md).

Local evidence includes 12 unit tests, 14 existing Chromium tests, a two-profile Chromium transfer test with simulated Supabase endpoints, and PostgreSQL 17 tests for anonymous and cross-account access, conflicting writes, missing files and second-browser verification. The production build passed in both modes. Live OAuth, hosted Supabase Storage and the physical phone and laptop still need pilot verification.

The signed-out experience now uses the same Lawloop welcome layout for cloud accounts and linked browser libraries. It reuses the Today illustration and keeps Google sign-in visible at phone widths. Chromium regression checks passed at 320, 390 and 1440 CSS pixels, including keyboard access, 200% text sizing, automated accessibility checks and retry after an OAuth error.

The online setup now offers a browser-only study option while a transfer is pending or has failed. Settings can reopen transfer setup. Regression coverage exercises a failed online read, a rejected transfer, local edits and backup access, and a successful retry carrying the local edits into the online library.

When Google sign-in is configured, a signed-out learner can start it directly from Today in browser mode. Chromium verified the button at 320, 390 and 1440 CSS pixels and completed an OAuth callback with a simulated provider.

The upload correction resolves PostgreSQL error 42702 on the Supabase Storage schema. The original function reproduced the failure in PostgreSQL 17 with the Storage owner column present. The replacement passed upload, account isolation and transfer verification checks. Browser-mode navigation now checks for the current production page when connected, and PDF reader loading errors identify the failed step.


## M4 · Daily study and progress

Today opens the most recent available reading at its saved page or paragraph. **Cards due** uses the same schedule as Flashcards and includes new cards. **Reviewed this week** counts each card once across today and the six previous calendar days in the browser’s local time. Practice attempts leave both counts alone. Progress comes from saved review events in the selected browser or online library.

Local Chromium checks reopened a PDF at page two and showed the new totals after a scheduled review. Practice left the totals unchanged. The layout fit 320, 390 and 1440 CSS pixels with keyboard access and automated accessibility checks. Unit coverage includes duplicate reviews, records outside the seven-day window and midnight rollover.

## Semester I practice · Set 3

[Set 3](semester-1-question-bank.md#set-3) adds 15 original questions, three per paper, to reach 40 curated questions. The new material maps to syllabus PDF pages 35–41. The bank links each answer to the statute or constitutional text checked at its citation. **Check answer** reveals the correct choice, a short explanation and the source link. Set filters use the existing review and practice modes, and scheduled reviews retain the existing question IDs.

The source verification checked every link and compared the cited provisions with the explanations. Local Chromium tests at 1440px and in a touch-enabled 390px browser covered the subject filters, all 15 answer reveals, and a practice session that preserved the saved review history. The production build, lint, and 15 unit tests passed.

## Legal retrieval Phase 1 · Law of Contract

The online library now has a search page for 30 checked excerpts from the Indian Contract Act, 1872. Search by provision number or English keywords and open the cited page of the pinned India Code PDF. The corpus is based on the Act topics in the L104 syllabus and is independent of learner uploads. PostgreSQL 17 tests verify section and clause lookups, search queries, citation metadata and account access. Chromium covers keyboard use at 1440px and touch at 390px, as well as missing setup, malformed citation and empty result handling.

Release requires applying the new SQL migration and checking the hosted feature on the target phone and laptop. The corpus covers selected excerpts only. Any model-backed answers, additional Acts, or use of private study materials require their own approval and verification. [Release and smoke-check steps](contract-act-search.md)

The hosted search was verified after the migration and PR #18 merge. A future coverage pass can include the Act’s agency provisions, such as section 213 on an agent’s duty to render accounts.

## First-use guided tour

Today offers a four-step tour of reading, recording, practice and daily study. Learners can skip it, replay it from Features or finish by opening a bundled study guide. The invitation preference stays in the browser. [Tour design and product examples](experience.md#guided-tour)

Chromium verified keyboard operation and the guide handoff at 1440 CSS pixels, touch and 200% text size at 320 CSS pixels, and replay after an offline reload. The existing online library test now also checks that the tour appears after sign-in and that skipping returns to Today. Live use on a physical phone remains a pilot check.
