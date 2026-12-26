# Architecture decisions and repository plan

M1 is implemented. Later decisions are proposals. Validate dependency versions together when the relevant milestone starts.

## Run and verify M1

From web/ with Node 24 run `npm ci`, then `npm run dev` for editing. Use `npm run lint`, `npm test` and `npm run build` for checks. After building, install the Chromium test browser with `npx playwright install chromium` and run `npm run e2e`. With an existing compatible browser set CHROMIUM_PATH to its executable path instead. Preview the production build using `npm run preview -- --host 0.0.0.0 --port 3000 --strictPort`. When required, set Vite’s __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS to the exact preview hostname. Use HTTPS or localhost and wait for Offline ready in Settings. The development build omits the service worker.

M1 uses a small hash router in src/main.tsx, a top navigation bar on desktop and bottom bar on phones. Dexie separates subjects, material metadata, bodies and positions. This keeps reading history independent for bundled guides and avoids reading file contents during list refreshes. Only the default display size uses localStorage. PDF.js loads on demand with a local worker. The production service worker precaches the renderer, worker, fonts, maps and application assets for offline use. The repository contains a CI workflow only. Hosting and deployment decisions remain open.

## Decision record

1. **Browser-first delivery.** Use React DOM, TypeScript and Vite as a static PWA. Native Expo builds add distribution work outside the current brief. A browser tab supports the full core workflow. A manifest and service worker add installation and offline startup over HTTPS.
2. **Local ownership.** Use IndexedDB via Dexie for transactional records and blobs. Native SQLite would require a browser runtime and storage compatibility work. Revisit SQLite only if measured search or storage needs justify it. The trade-off is exposure to browser eviction and manual transfer.
3. **One modular application.** Route components call feature use cases. Use cases enforce validation and transaction boundaries through repositories. Pure scheduling and progress functions accept an explicit clock. UI components never mutate tables directly. Keep PDF rendering in a local worker and use a separate service worker for application caching.
4. **Defer remote state.** Deliver static assets from one dedicated HTTPS origin. No API process, database service or Docker requirement for daily study. If approved, add one Python FastAPI modular monolith with identity, study, sync and retrieval modules, one PostgreSQL database, SQLAlchemy and reviewed Alembic migrations. Docker Compose runs API and database locally. Enable pgvector only with approved retrieval. Reuse the client domain contracts and validate them server-side. Avoid parallel scheduling authorities.
5. **Deterministic learning.** Use a maintained FSRS implementation, fixed parameters, disabled fuzz and a versioned scheduling policy. Record the exact configuration for replay. Show measured activity separately from estimates. No model call belongs in review scheduling.

## Proposed layout when needed

| Path | Responsibility |
|---|---|
| docs/ and AGENTS.md | Decisions, requirements, verification evidence and engineering rules |
| web/src/app/ | Routes, shell, error boundaries, composition and update prompts |
| web/src/features/{library,notes,review,progress,backup}/ | Feature screens, use cases, domain logic and colocated tests |
| web/src/ui/ | Accessible controls, typography and design tokens |
| web/src/storage/ | IndexedDB repositories, migrations and cross-feature transactions |
| web/src/workers/ and web/public/ | Worker entry points, manifest, icons and local assets |
| web/tests/ | Browser journeys, accessibility checks and synthetic fixtures |
| .github/workflows/ | Pull request verification and later approved release jobs |
| api/app/, api/tests/, api/alembic/, compose.yaml | Future authenticated backend only |

## Dependency policy

Use an active Node LTS supported by Vite, npm with a committed lockfile and strict TypeScript. Prefer platform APIs and CSS. Evaluate React Router for hash navigation, Dexie for browser persistence, Zod for input and backup validation, pdfjs-dist with its matching worker, ts-fsrs for scheduling and vite-plugin-pwa with explicit update prompts. Assess a streaming ZIP library such as fflate for portable backups. Check licenses, release activity, advisories, browser support and worker compatibility before selection. Pin resolved versions and test package upgrades against old backups and FSRS fixtures.

Use ESLint, Vitest, Testing Library, fake-indexeddb, Playwright and axe-core. Exercise real storage in browsers too. GitHub Actions should use read-only permissions, pinned actions, clean lockfile installs, lint, type checks, unit and browser tests and a production build. Publish artifacts only after secrets and personal data checks. Gate deployment on explicit hosting approval and a rollback rehearsal. Future Python tooling should include a supported Python release, locked dependencies, Pydantic, psycopg, pytest and HTTPX.
