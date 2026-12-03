# ADR 0001 — Lottrace MVP build decisions

Date: 2026-12-02 · Status: accepted · Decided with Michael in the build session.

| # | Decision | Why |
|---|---|---|
| K1 | Repo `makaminski/lottrace` is **public**. Michael waived BUILD.md's "private" and his public-repo rule for it (2026-12-02). | The session could not create a private repo; Michael created this one and chose "keep public, push all". |
| K2 | SvelteKit per BUILD.md (3.4: config in `vite.config.ts`, `#lib/*` subpath imports, `Handle` from `@sveltejs/kit/hooks`). | Fixed stack in the brief. `$lib` and `svelte.config.js` were removed in SvelteKit 3. |
| K3 | Database = Michael's Supabase project `meotcidkukfzeufoqnsz`. Migrations run with `pnpm db:migrate` (Management API, recorded in `supabase_migrations.schema_migrations`); first 4 applied 2026-12-03. Never hand-run SQL. | Continuity: one migration history. Port 5432 is blocked from the build container; the Management API is HTTPS. |
| K4 | RLS tests run against a local Postgres 16 with a stub `auth` schema (`tests/db/auth-stub.sql`, `pnpm test:rls`). | No Docker / Supabase CLI in the container. RLS is Postgres-level, so the stub is faithful for policies. |
| D1 | Composite `(org_id, key)` primary and foreign keys on every org table. | A row can never point into another organization, even through the service role. |
| D2 | Added columns (no new tables): extraction.reviewed_by/reviewed_at/cache_key/created_at; request.sent_at/created_at; evidence_pack.build_id (build packs); lot_step.place; rule.summary; activity.detail; activity.actor_kind adds supplier, system. | Needed for the brief's own features (build packs, supplier actor, places from documents, cache key, human review record). |
| D3 | **Two-country cap** counts only countries in the quote's paragraph that the reading's stated steps don't account for. "Machined in Mexico from billet melted in the USA" (melted = an earlier step) is not a conflict; "laminate sourced from China" is. | BUILD.md's literal rule would send 0158 to review, contradicting EXPECTED.md (0158 compliant, no review). EXPECTED.md is the answer key. |
| D4 | Seed `lot_step` rows come from `fixtures/sample/lot_steps.csv` verbatim; runtime extraction writes every missing R3 step as `stated=false`. | Trace acceptance (7 stated / 2 unstated) is defined against lot_steps.csv. |
| D5 | Lot state is written only by MW.lot.evaluate (rules), extraction (`received → extracted`) and MW.pack.build (`packed`). | "No model output sets a lot's state directly." |
| D6 | Sweep "today" uses the run date; the sample's lots carry delivered_on 2027-01-01, so the lot list shows the 2027 rule set (4/3/1) while the sweep's today column shows 5/2/1. | EXPECTED.md. |
| D7 | Extractor prompt v4 (`extract-2026-12-02.4`): defines what counts as an origin sentence, keeps hedged statements quoted, folds all shipping paperwork into packing_list. | Eval runs: v2 88.9% (9 docs), v3 100% (9), v3 96.7% / 1 invented (30), v4 100% / 0 invented / review 30/30 (30). |
| D8 | API keys get role `agent`: only registry entries with an MCP tool (read and check). | "Nothing that approves, sends, builds a pack or creates a key is exposed to agents." |
| D9 | `noImplicitAny: false`. | No generated database types; rows are typed at the call site. The domain layer (`src/lib/domain`) is fully typed. |
