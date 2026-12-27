# LegalStudy engineering instructions

Read docs/README.md, docs/roadmap.md and the relevant design documents first. M1 and voice milestones 2A–2B are implemented for review. Speech drafts are experimental. Wait for explicit approval before starting any subsequent milestone. Use the existing checkout. Each cloud task is isolated. Create a worktree only on explicit request.

## Milestone workflow

1. Identify the approved milestone, user outcome, requirements, affected paths and verification plan before editing.
2. Implement only that scope as a working vertical slice. Preserve existing work. Avoid dormant infrastructure, dummy screens and fabricated data in production.
3. Add automated regression coverage for important logic and failure paths. Run the relevant installed scripts for lint, strict types, unit tests, browser journeys and production build. Check actual test counts. Report failed, skipped and unrun checks separately.
4. Update docs/roadmap.md with evidence, limitations, remaining decisions and status. Record architectural changes in docs/architecture.md and update contracts with schema changes. Report results and wait for approval of the next milestone.

## Product and technical constraints

- Mobile-first accessible React TypeScript PWA for a working older learner. Keep browser use independent of installation. Follow docs/experience.md. Test keyboard, zoom, screen readers and touch.
- Keep UI, use cases, pure domain logic and persistence separate. Prefer maintained compatible packages, lock versions and review licenses. Introduce backend components only in approved phases.
- Keep personal data local by default. Never enable provider-backed captions automatically. Preserve original audio when transcription fails. Bump the /speech-v1/ path and cache together when speech assets change. Google sign-in is optional and uses Supabase Auth. No shared anonymous backend, trackers, frontend secrets, private fixtures or logging of study text. Use synthetic data in CI. Obtain approval before hosting, spending, remote processing or sync.
- Validate imports, preserve old data, migrate transactionally and test restore. Use versioned FSRS with an injected clock and atomic idempotent reviews. Keep progress derivable from history.
- Never hardcode a syllabus. Verify programme, jurisdiction, applicable dates, rights and pinpoints before publishing legal content. Treat docs/study.md as unverified research prompts. AI requires approved sources, evidence for each legal claim, abstention when unsupported and human review. Never use AI for deterministic scheduling.
