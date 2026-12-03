# Lottrace

```bash
pnpm i && pnpm dev   # http://localhost:5173 · live: https://lottrace-makaminski1337.vercel.app
```

Lottrace tells small defense suppliers, lot by lot, which parts they can prove are clear to ship. Spec: [BUILD.md](BUILD.md). Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

## Set up (once)
1. `pnpm db:migrate` — applies pending files in `supabase/migrations/` through the Supabase Management API and records each in the project's migration history (`pnpm db:status` lists applied vs pending). Needs `SUPABASE_PROJECT_REF` and `SUPABASE_ACCESS_TOKEN`. Every schema change is a new numbered file there; never hand-run SQL. (`supabase/apply-all.sql` is a manual fallback only.) Public sign-up is off.
2. Copy `.env.example` to `.env` and fill it in (Supabase URL, publishable key, secret key; `ANTHROPIC_API_KEY`; demo user email + password).
3. `pnpm seed` — loads `fixtures/sample` into the "Acme Motors" demo org, creates the read-only demo user, uploads the nine sample PDFs.
4. Invite real users from the Supabase dashboard, then add each to `member` (org + role).

## Commands
| | |
|---|---|
| `pnpm test:unit` | rules parity, sample set = EXPECTED.md, import, packs, calculator, roles, demo 403s, MCP isolation |
| `pnpm test:rls` | row-level security on a local Postgres 16 (`PGHOST`/`PGPORT`, default socket `/tmp/lottrace-pg:54329`) |
| `pnpm eval:extract` / `pnpm eval:draft` | live model evals (≈ $0.01 a run) |
| `pnpm lottrace --help` | CLI (`LOTTRACE_URL`, `LOTTRACE_KEY`) |
| demo videos | `<venv>/bin/python scripts/narrate.py <kokoro-dir>` (local Kokoro voice) → `node scripts/record-videos.cjs` (app running) → `python3 scripts/encode-videos.py` |
| `pnpm arch` / `pnpm arch --check` | regenerate / check ARCHITECTURE.md and processes.yaml |

Not a legal determination. Rule set 2026-12-03.a: R1 and R3 follow DFARS 252.225-7052 and have not yet been reviewed by counsel; R2 is the Lottrace evidence standard.
