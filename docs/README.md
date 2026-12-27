# LegalStudy · product requirements

M1 and voice milestones 2A–2B are ready for review. See the [roadmap](roadmap.md) for tested scope and limitations. The project brief in chat is the specification available at planning time. Its final web and no-login directions take precedence. The requirements below describe the full target MVP.

- [NMU three-year LL.B. study map and revision exercises](nmu-llb.md)
- [Study experience, navigation and accessibility](experience.md)
- [Architecture, repository and dependencies](architecture.md)
- [Schema, contracts, offline use and transfer](data.md)
- [Security, AI and verification](assurance.md)
- [Milestones, release criteria and approvals](roadmap.md)
- [Engineering instructions](../AGENTS.md)

## Try the voice notebook

1. On HTTPS or localhost, open **Notes** and choose English, Hindi or Marathi. Leave live captions off for local-only recording. To link a note to a page or paragraph, start from the reader instead.
2. Tap **Record note**, allow microphone access, speak briefly, then tap **Stop**. Wait for the saved draft message. Play it back. Tap **Save note** to finish without typing.
3. Optionally tap **Create English note** before saving or when reopening. Start on Wi-Fi for the first download. Check the English against the audio and linked passage, especially names, numbers and negatives. Use **Use draft** then **Save note** if accurate. Otherwise discard the draft and keep the recording.
4. Use **Download audio** for a separate copy. Clearing site data can erase the notebook. A laptop and phone have independent libraries.

## Who and why

The primary learner is a 60-year-old working professional preparing for Indian law examinations. After work, he should be able to resume a passage without searching, capture its significance in his own words and practice recalling it the next day. Other students and professionals can use the same website with their own browser data. Design for interrupted sessions, variable eyesight, limited time and unreliable connectivity.

**Example session** — Open Today on the phone. Review three due questions, following one back to the exact page. Resume yesterday’s PDF, write a note and turn it into a question. Close the browser. Tomorrow, see the next due work and the record of yesterday’s practice. To continue on a laptop, transfer a backup to an empty workspace and choose which copy to use going forward.

## MVP requirements

| ID | Learner outcome | Required behaviour |
|---|---|---|
| P1 | Begin immediately | Open a responsive website without registration or installation. Show where data lives before the first import. Allow home-screen installation where supported. |
| P2 | Organize my materials | Create and rename optional subjects, including custom exam labels. Import a local PDF or paste plain text with a title. Filter by subject and search titles. Unassigned items remain visible. |
| P3 | Read and return | Render locally, navigate by page or paragraph, adjust scale, remember last location per document and resume the latest one from Today. Keep a readable text path for text PDFs where extraction succeeds. |
| P4 | Capture understanding | Record, replay, edit, search and delete personal voice notes without required typing. Offer a reviewable English draft and optional text edits. Allow standalone notes and links to a page or paragraph. Reopen the source from the note. Show save state and recoverable errors. |
| P5 | Practice recall | Write and edit two-sided cards directly or from a note. Copy the note into the editable answer, preserve the source and require a question. Subsequent note edits leave the card intact. Archive and restore cards. |
| P6 | Review efficiently | Show due count, one question at a time, explicit reveal and four explained FSRS grades. Persist each rating immediately. Allow stopping at any point. Show next due time when finished. |
| P7 | Understand progress | Display reviews today, distinct cards reviewed in seven calendar days, grade counts and currently due cards. Provide subject filters and plain-language totals. Label self-ratings accurately. |
| P8 | Keep control | Read, edit and review offline after initial preparation. Export and restore the complete workspace, explain storage risks and allow confirmed erasure. |

### Boundaries and success

One person per browser profile and site origin. A second browser starts independently. A public website distributes the application only. The MVP includes no shared library, server-side personal data, automated sync, remote analytics, prescribed syllabus, generated legal advice, OCR, reminders or paid deployment. English interface initially, with Unicode input and Indian-script rendering checks. Learners supply material they may use. The application makes no claim about legal currency or exam coverage.

Pilot success means the primary learner can complete the example session independently, understands where his work resides, and can restore a backup. Measure with an observed walkthrough and consent, without collecting study content. Use [release checks](roadmap.md) for objective gates.

Future options include approved exam templates, multiple languages, OCR, authenticated continuity, source-grounded assistance and adaptive study plans. Prioritize from observed difficulty and measured benefit.
