# Law of Contract search

Open **Features → Search the Act** or the shortcut in **Flashcards** while signed in to the online library. Try `Section 71`, `2(d)`, `free consent`, or `damages for breach`. Each result pairs an excerpt with its section number and a **PDF page** link. Some mobile PDF viewers open at the first page. The link label gives the page number to use in that case.

## Coverage and source

The first index has 30 excerpts from selected provisions in sections 1–75 of the Indian Contract Act, 1872. Those sections map to the KBCNMU L104 course scope described on pages 38–39 of the supplied syllabus PDF. Search covers those excerpts, their topic labels and curated English keywords. The Specific Relief Act, the rest of the Contract Act, case law and commentary are outside this release. The index is selective even within sections 1–75. If search finds no match, try the section number or fewer keywords. [L104 syllabus map](nmu-llb.md)

The source is a pinned copy of an India Code PDF, also used by the Semester I practice bank. Each excerpt was compared to its source page. The heading and search keywords are editorial. An excerpt may omit adjacent subheadings, illustrations, exceptions or other parts of the provision. Follow the citation for the surrounding text. The link uses the PDF viewer’s page number, counted from the first page of the file. The pinned edition is a study reference. Its currency against later amendments and decisions has yet to be verified. [Pinned India Code PDF](https://cdn.jsdelivr.net/gh/Hero0p/CourtClerk@3b280be33d03b4ee49c6ed1f01c1cddb3ddf70e2/docs/civil/indian-contract-act-1872.pdf)

SHA-256 of the verified file `85a7a066098255c93001d678aeaf483f91d3080918363c03b78d40c3eeb8b386`.

## Enable on the existing online library

1. In the Supabase project used by the Netlify build, open **SQL Editor → New query**. Copy and run the [Contract Act search migration](../supabase/migrations/20261229000300_contract_act_search.sql) once. It adds a separate corpus and search function.
2. Deploy the updated app with the existing online library settings. Keep `VITE_LAWLOOP_CLOUD_LIBRARY=true` and the project’s current Supabase URL and publishable key. Search introduces no additional environment variables.
3. Sign in and search for `71`. Expect **Responsibility of a finder of goods** with **PDF page 29**. Then search for `free consent` and check for section 14. Check both searches on the phone and laptop before considering the release verified.

The app displays a setup message when the search migration is missing. Local verification uses PostgreSQL 17 for retrieval and access rules, and Chromium with simulated Supabase responses for the browser journey. The hosted RPC and the target physical devices require the smoke check above.

## Verify locally

Apply `supabase/tests/local-schema.sql` followed by all migration files, in filename order, to an empty, disposable PostgreSQL 17 database. Use `psql -v ON_ERROR_STOP=1`. Then run `supabase/tests/cloud-library.sql` and `supabase/tests/contract-act-search.sql`. From `web/`, run `npx playwright test --config playwright.cloud.config.ts` for the browser checks. [Data contract](data.md#contract-act-search)
