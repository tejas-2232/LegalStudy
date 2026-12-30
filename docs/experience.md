# Study experience

## Current navigation

Today, Library, Notes, Flashcards and Features use a bottom bar on phones and a top bar on wider screens. Subjects is accessible from Features and Library on all screen sizes. Today shows the most recent reading, cards due, and how many different cards the learner reviewed in the last seven days. It also links to the Features directory. Settings opens from the header and from Features. The Notes dialog and reader share the recorder. A short recording can be saved with an automatic title. Show the original player during review, allow discarding the English draft independently, and keep the save action within reach. [Voice walkthrough](README.md#try-the-voice-notebook).

## Guided tour

Today invites learners to take a four-step tour of reading, voice notes, flashcards and daily progress. It opens as a page with large controls for moving forward, going back or skipping. The final step can open the built-in Bare Act reading guide so a learner can try the reader without uploading a file. Features always links to the tour. Dismissing or finishing hides the invitation in the current browser profile. The app stores only that preference on the device, so another browser can show the invitation.

Moodle’s learner tours provide explicit Next, End and Reset controls. VS Code makes its walkthroughs available from a Welcome surface. GitHub Skills shows learners a short sequence of tasks and gives them real work to try. Lawloop uses those patterns with an optional invitation, a visible step count, a replay entry in Features and a real reading at the end. [Moodle user tours](https://github.com/moodle/moodle/blob/main/public/admin/tool/usertours/lang/en/tool_usertours.php) · [VS Code walkthroughs](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts) · [GitHub Skills](https://github.com/skills/introduction-to-github)

## Planned navigation

Four persistent destinations in a bottom bar on phones and a labelled side rail on wide screens. Settings is reachable from the header. Keep the same names and order across sizes. Browser Back restores the previous filter, scroll position and focus. Use client-side hash routes with opaque IDs so static hosting supports reloads.

| Destination | Children and primary actions |
|---|---|
| Today / | Open the last reading at its saved location, check the due count, or see how many distinct cards were reviewed over the last seven days. New learners can add material or open the Library. |
| Library /library | Search, subject filter, manage subjects, add PDF or paste text → title and subject → reader /read/:id → go to location, zoom, text view when available, add note or card. |
| Notes /notes | Search and filter → note /notes/:id → edit, open source, make card or confirm deletion. New note also works without a source. |
| Review /review | Due list summary and subject choice → session → completion. Manage cards → create, edit, view archived or restore. Keep the answer hidden from assistive technology until revealed. |
| Progress /progress | Open from Today via View progress. Today and last seven days with text totals, grade breakdown and links back to review. |
| Settings /settings | Reading size, offline readiness, storage usage where available, last export time, backup, restore and erase. Explain how to install where supported. |

Use a single column on narrow screens. On larger screens keep the reading column centered with an optional adjacent editor. On phones the editor replaces the reading area and returns to the same passage. Opening a source during review preserves the unanswered prompt. Closing before rating leaves it due. Offer links back to the Library for missing documents.

## Interaction and visual rules

- Use a warm off-white canvas (#FAF9F6), white surfaces, dark ink (#182535), deep teal (#075E54) actions with white labels and dark red (#982929) errors. Use a two-tone visible focus ring. Verify all rendered states including disabled explanations and selected tabs.
- Start at 18px equivalent in rem units, 20px reading text, 1.65 line height and 60–72 character lines. Offer 100%, 125% and 150% reading presets in addition to browser zoom. Use local system fonts with script fallbacks. Left align and preserve paragraph breaks.
- Use 8px spacing increments, 16px phone margins and at least 48 by 48 CSS pixel controls with 8px gaps. Prefer one prominent next action. Use a two-by-two grade layout on phones. Pair Again, Hard, Good and Easy with “Forgot”, “Barely remembered”, “Remembered” and “Effortless”. Never grade on a swipe or timer.
- Target WCAG 2.2 AA. Require 4.5:1 normal text contrast, 3:1 large text and essential graphics, descriptive labels, semantic headings, skip link, keyboard operation, reduced motion and persistent visible focus. Restore focus after dialogs. Announce saves and due counts politely, errors immediately. Use words alongside colour.
- Test 320 CSS pixel reflow, 200% text resizing and 400% desktop zoom. Keep focus above keyboards and sticky bars. Allow panning inside fixed-layout pages. Offer extracted text with a warning about reading order. Image-only scans require a readable alternative supplied by the learner.
- Distinguish “Saving”, “Saved on this device” and “Couldn’t save — copy your text or free space”. Preserve failed input and warn before leaving. A full store should still allow export. Empty search offers Clear filters. A failed import explains why and preserves the previous library.
