# Lottrace — architecture

Lottrace tells small defense suppliers, lot by lot, which parts they can prove are clear to ship.
Spec: [BUILD.md](BUILD.md). Decisions: [.claude/decisions/](.claude/decisions/). Generated blocks below come from the code (`pnpm arch`; `pnpm arch --check` fails on drift).

## Launch and access
```bash
pnpm i && pnpm dev   # http://localhost:5173 (needs .env; see .env.example)
```
- Deployed: https://lottrace-makaminski1337.vercel.app (Vercel project `lottrace`, team Kaminski; push to `main` deploys). Previews stay behind Vercel login; production is public.
- Auth: Supabase email + password, invitation only (public sign-up off). `/demo` signs in as the read-only demo user.
- First screen: `/` (website). App lands on `/lots`. A `receiver` lands on `/receive`.

## Five layers

| Layer | What it is here |
|---|---|
| Front-end | SvelteKit 3 pages (26 routes), ⌘K palette, CLI `bin/lottrace.ts`, MCP tools — all generated from one registry `src/lib/commands.ts` |
| Back-end | Supabase Postgres: 18 tables, RLS forced on every table, composite (org_id, key) FKs; Storage buckets `docs`, `packs` (private) |
| Middleware | SvelteKit server routes `/api/**`; one guard (`src/lib/server/guard.ts`) from the registry; one org-scoped data helper (`src/lib/server/repo.ts`); API keys (hash only) and session cookies |
| Middleware — AI | Two judgment steps on Claude Haiku 5.5, low effort: `AI.origin.extract`, `AI.request.draft`. Everything around them is rule code. No model output sets a lot state. |
| Infrastructure | Vercel (Node 22, functions 30 s max) + Supabase. No queue, cron, email or container. |

```mermaid
flowchart LR
  subgraph FE[Front-end]
    web[Website / app pages]
    cli[lottrace CLI]
    agent[MCP client]
  end
  subgraph MW[Middleware · Vercel functions 30 s]
    api[/api/** routes/]
    guard[guard.ts · registry roles]
    repo[repo.ts · org-scoped]
    mcp[/api/mcp · stateless/]
  end
  subgraph AI[Middleware — AI]
    ex[AI.origin.extract · Haiku 5.5 low]
    dr[AI.request.draft · Haiku 5.5 low]
    rules[rules.ts · Tier 0 code]
  end
  subgraph BE[Back-end · Supabase]
    pg[(Postgres + RLS)]
    st[(Storage docs/packs)]
    auth[Auth]
  end
  web --> api
  cli --> api
  agent --> mcp --> guard
  api --> guard --> repo --> pg
  api --> ex --> rules
  api --> dr
  repo --> st
  web --> auth
```

## Sequence: a supplier document arrives (main workflow)
```mermaid
sequenceDiagram
  participant U as Buyer (YOU)
  participant FE as /import
  participant API as API routes
  participant X as AGENT Haiku 5.5 (low)
  participant R as RULES rules.ts
  participant DB as Postgres + Storage
  U->>FE: drop PDF, tick "not export-controlled or CUI"
  FE->>API: POST /api/docs (MW.doc.add, p95 ≤ 800 ms)
  API->>DB: Storage put + origin_doc + activity
  FE->>API: POST /api/docs/{doc}/extract (AI.origin.extract)
  API->>DB: PDF bytes
  API->>X: page text + candidate lots (≤ 20 s, 2 retries)
  X-->>API: reading JSON
  API->>API: guardReading (verbatim quote, invoice → null, caps)
  API->>R: MW.lot.evaluate
  R-->>API: findings + state
  API->>DB: extraction, lot_step, finding, lot.state, activity
  alt needs_evidence
    API->>X: AI.request.draft
    X-->>API: {asks_for, body}
    API->>DB: request (draft)
  end
  API-->>FE: state, review?, request id
```

## Sequence: the dock
```mermaid
sequenceDiagram
  participant Rc as Receiver
  participant P as /receive
  participant API as GET /api/lots/{id}/disposition (p95 ≤ 300 ms)
  participant R as RULES
  Rc->>P: scan LOT-2611-0143
  P->>API: FE.lot.disposition as_of=2027-01-01
  API->>R: evaluateAsOf
  R-->>API: HOLD (R3 gap)
  API-->>P: word, reason, order lots
  Rc->>P: Mark received → POST /api/lots/{id}/receive (MW.lot.receive)
```

## Sequence: degraded — the model is slow or down
```mermaid
sequenceDiagram
  participant API as extract
  participant X as AGENT
  API->>X: attempt 1 (20 s)
  X--xAPI: timeout / 5xx
  API->>X: attempt 2 after 2 s
  X--xAPI: timeout
  API->>X: attempt 3 after 8 s
  X--xAPI: timeout
  API-->>API: activity "agent paused"; 503 {paused}; lot stays received
  Note over API: /import shows "Agent paused"; /review allows manual entry
```

## Lot states
```mermaid
stateDiagram-v2
  [*] --> received: MW.lot.import / MW.po.import
  received --> extracted: AI.origin.extract
  extracted --> compliant: MW.lot.evaluate
  extracted --> needs_evidence: MW.lot.evaluate
  extracted --> blocked: MW.lot.evaluate
  needs_evidence --> compliant: MW.lot.evaluate (after review / supplier answer)
  compliant --> packed: MW.pack.build
```

## Volume: the sample set (8 lots, as of 2027-01-01)
```mermaid
sankey-beta
Imported,Read,8
Read,Compliant,4
Read,Needs evidence,3
Read,Blocked,1
```
Conservation: 8 in = 4 + 3 + 1 out. Today (before R3) the split is 5 / 2 / 1 — R3 moves 0143 to Needs evidence on 2027-01-01. The largest leak is Needs evidence (3 of 8): 0143 (R3 only), 0142 and 0170 (R2 + R3, blanket letters). Opportunity sizing (Opp$ per leaf) needs per-lot value — TBD, ask Michael for typical lot values; the Gini tree needs more than 8 lots to split.

## Operating envelope

| # | Layer | Component | Metric | Target | Est. | Actual (2026-12-02) | Measured with |
|---|---|---|---|---|---|---|---|
| 1 | Front-end | website | LCP / INP / CLS | ≤ 2.5 s / 200 ms / 0.1 | SSR, no client data fetch on load | TBD | Vercel Speed Insights after deploy |
| 2 | Front-end | CLI | startup to first output | ≤ 300 ms | | 347 ms (`--help`, tsx) | `time` |
| 3 | Middleware | GET /api/lots | p95 | ≤ 300 ms | 6 parallel queries | TBD | function logs |
| 4 | Middleware — AI | AI.origin.extract | e2e | ≤ 20 s timeout | | 1.1–3.9 s per doc (30-doc eval) | eval runner |
| 5 | Middleware — AI | AI.origin.extract | cost / doc | | | ≈ $0.0004 (Haiku 5.5, 30 docs ≈ $0.01) | eval runner usage |
| 6 | Middleware — AI | prompt cache | system prompt cached | ≥ 70% reads on bursts | 1.5K-token system block | cache write observed on first call | `usage.cache_*` |
| 7 | Infrastructure | Vercel function | maxDuration | 30 s | | configured | vite.config.ts |

## Command registry
<!-- BEGIN GENERATED REGISTRY -->
| Process | Kind | Endpoint | CLI | Roles | MCP |
|---|---|---|---|---|---|
| MW.session.create | rule | (inside extract) | `lottrace auth login` | admin, quality, buyer, receiver, viewer, demo | — |
| MW.demo.enter | rule | GET /demo | — | admin, quality, buyer, receiver, viewer, demo | — |
| FE.lot.list | rule | GET /api/lots | `lottrace lots list [--state <state>] [--json]` | admin, quality, buyer, viewer, demo | lots_list |
| FE.lot.view | rule | GET /api/lots/{id} | `lottrace lots trace <lot> [--json]` | admin, quality, buyer, viewer, demo | lots_trace |
| MW.lot.import | rule | POST /api/lots/import | `lottrace lots import <csv> [--dry-run]` | admin, buyer | — |
| MW.doc.add | rule | POST /api/docs | `lottrace docs add <file> [--lot <lot>]` | admin, quality, buyer | — |
| AI.origin.extract | judgment | POST /api/docs/{doc}/extract | `lottrace docs extract <doc>` | admin, quality, buyer | docs_extract |
| MW.doc.match | rule | (inside extract) | — | admin, quality, buyer | — |
| MW.lot.evaluate | rule | POST /api/lots/{id}/evaluate | `lottrace lots evaluate <lot|--all>` | admin, quality, buyer | lots_evaluate |
| MW.rules.sweep | rule | POST /api/rules/sweep | `lottrace rules sweep --as-of <date>` | admin, quality, buyer, viewer, demo | rules_sweep |
| FE.review.list | rule | GET /api/reviews | `lottrace reviews list [--json]` | admin, quality, buyer, viewer, demo | reviews_list |
| MW.extraction.review | human | POST /api/reviews/{id} | `lottrace reviews confirm <id> [--origin XX]` | admin, quality | — |
| AI.request.draft | judgment | POST /api/lots/{id}/request | `lottrace requests draft <lot>` | admin, quality, buyer | — |
| MW.request.approve | human | POST /api/requests/{id}/approve | `lottrace requests approve <id> --yes` | admin, quality, buyer | — |
| MW.pack.build | rule | POST /api/packs | `lottrace packs build (--po <po>|--build <build>) [--out <dir>]` | admin, quality | — |
| FE.rule.list | rule | GET /api/rules | `lottrace rules list [--json]` | admin, quality, buyer, viewer, demo | rules_list |
| FE.activity.list | rule | GET /api/activity | `lottrace activity list [--json]` | admin, quality, buyer, viewer, demo | activity_list |
| FE.lot.disposition | rule | GET /api/lots/{id}/disposition | `lottrace lots disposition <lot> [--as-of <date>] [--json]` | admin, quality, buyer, receiver, viewer, demo | lots_disposition |
| MW.lot.receive | rule | POST /api/lots/{id}/receive | `lottrace lots receive <lot> --on <date>` | admin, quality, buyer, receiver | — |
| FE.order.trace | rule | GET /api/orders/{po}/trace | `lottrace orders trace <po> [--json]` | admin, quality, buyer, viewer, demo | orders_trace |
| MW.po.import | rule | POST /api/orders/import | `lottrace orders import <csv> [--dry-run]` | admin, buyer | — |
| MW.key.create | human | POST /api/keys | `lottrace keys create <name>` | admin | — |
| MW.mcp.serve | rule | POST /api/mcp | — | admin, quality, buyer, viewer, demo | — |
| FE.build.list | rule | GET /api/builds | `lottrace builds list [--json]` | admin, quality, buyer, viewer, demo | builds_list |
| FE.build.view | rule | GET /api/builds/{id} | `lottrace builds view <build> [--json]` | admin, quality, buyer, viewer, demo | builds_view |
| MW.build.import | rule | POST /api/builds/import | `lottrace builds import <csv> [--dry-run]` | admin, quality | — |
| MW.answer.receive | rule | POST /api/answers/{token} | — | no account (token) | — |
<!-- END GENERATED REGISTRY -->

## Routes
<!-- BEGIN GENERATED ROUTES -->
| Route | Kind |
|---|---|
| `/` | website |
| `/activity` | app |
| `/builds` | app |
| `/builds/[id]` | app |
| `/demo` | public |
| `/documents` | app |
| `/documents/[id]` | app |
| `/how-it-works` | website |
| `/import` | app |
| `/integrations` | app |
| `/investors` | website |
| `/login` | public |
| `/logout` | public |
| `/lots` | app |
| `/lots/[id]` | app |
| `/orders/[po]/trace` | app |
| `/packs` | app |
| `/packs/[po]` | app |
| `/pricing` | website |
| `/r/[token]` | public |
| `/receive` | app |
| `/requests` | app |
| `/review` | app |
| `/rules` | app |
| `/settings` | app |
| `/suppliers` | app |
| `/tools` | website |

API routes (30): `/api/activity`, `/api/answers/[token]`, `/api/builds`, `/api/builds/[id]`, `/api/builds/import`, `/api/docs`, `/api/docs/[doc]/extract`, `/api/docs/[doc]/file`, `/api/health`, `/api/keys`, `/api/lots`, `/api/lots/[id]`, `/api/lots/[id]/disposition`, `/api/lots/[id]/evaluate`, `/api/lots/[id]/receive`, `/api/lots/[id]/request`, `/api/lots/import`, `/api/mcp`, `/api/openapi.json`, `/api/orders/[po]/trace`, `/api/orders/import`, `/api/packs`, `/api/packs/[id]/share`, `/api/packs/preview`, `/api/requests/[id]/approve`, `/api/reviews`, `/api/reviews/[id]`, `/api/rules`, `/api/rules/sweep`, `/docs/api`
<!-- END GENERATED ROUTES -->

## Backend ERD
<!-- BEGIN GENERATED ERD -->
```mermaid
erDiagram
  org {
    uuid id
    text name
    boolean is_demo
  }
  member {
    uuid user_id
    uuid org_id
    text role
  }
  supplier {
    text id
    uuid org_id
    text name
    text contact_email
  }
  part {
    text part_no
    uuid org_id
    text description
  }
  lot {
    text lot_id
    uuid org_id
    text part_no
    text supplier_id
    text material_class
    integer quantity
    text po_number
    text origin_country
    text state
    date delivered_on
    date received_on
  }
  origin_doc {
    text doc_ref
    uuid org_id
    text lot_id
    text filename
    text storage_path
    text sha256
    text kind
    timestamptz uploaded_at
  }
  extraction {
    text id
    uuid org_id
    text doc_ref
    text origin_country
    text step_certified
    boolean upstream_stated
    text scope
    text clause_named
    text[] hedge_words
    boolean signed
    text dated
    numeric confidence
    text evidence_span
    integer page
    text prompt_version
    text status
    boolean scanned
    uuid reviewed_by
    timestamptz reviewed_at
    text cache_key
    timestamptz created_at
  }
  rule {
    text rule_id
    text ruleset_version
    text source_clause
    date effective_from
    text applies_to
    text status
    text summary
  }
  finding {
    text id
    uuid org_id
    text lot_id
    text rule_id
    text ruleset_version
    text result
    text detail
    timestamptz created_at
  }
  request {
    text id
    uuid org_id
    text lot_id
    text supplier_id
    text asks_for
    text body
    text state
    uuid approved_by
    timestamptz approved_at
    timestamptz sent_at
    text answer_token_hash
    timestamptz answer_expires_at
    text answered_doc_ref
    timestamptz created_at
  }
  evidence_pack {
    text id
    uuid org_id
    text po_number
    text build_id
    text pdf_path
    text json_path
    text xlsx_path
    text ruleset_version
    uuid built_by
    timestamptz built_at
  }
  pack_lot {
    uuid org_id
    text pack_id
    text lot_id
  }
  site {
    text id
    uuid org_id
    text supplier_id
    text name
    text city
    text country
    double lat
    double lon
    boolean is_own
  }
  lot_step {
    text id
    uuid org_id
    text lot_id
    integer seq
    text step
    text site_id
    text country
    text place
    boolean stated
    text extraction_id
  }
  api_key {
    text id
    uuid org_id
    text name
    text key_hash
    uuid created_by
    timestamptz created_at
    timestamptz last_used_at
    timestamptz revoked_at
  }
  build {
    text id
    uuid org_id
    text build_no
    text part_no
    integer quantity
    text customer_order
    date delivered_on
  }
  build_lot {
    uuid org_id
    text build_id
    text lot_id
  }
  activity {
    bigint id
    uuid org_id
    timestamptz at
    text actor_kind
    text actor_id
    text action
    text object_ref
    text ruleset_version
    text detail
  }
  auth_users ||--o{ member : "user_id"
  org ||--o{ member : "org_id"
  part ||--o{ lot : "org_id, part_no"
  supplier ||--o{ lot : "org_id, supplier_id"
  lot ||--o{ origin_doc : "org_id, lot_id"
  origin_doc ||--o{ extraction : "org_id, doc_ref"
  lot ||--o{ finding : "org_id, lot_id"
  rule ||--o{ finding : "rule_id, ruleset_version"
  lot ||--o{ request : "org_id, lot_id"
  supplier ||--o{ request : "org_id, supplier_id"
  origin_doc ||--o{ request : "org_id, answered_doc_ref"
  build ||--o{ evidence_pack : "org_id, build_id"
  evidence_pack ||--o{ pack_lot : "org_id, pack_id"
  lot ||--o{ pack_lot : "org_id, lot_id"
  supplier ||--o{ site : "org_id, supplier_id"
  lot ||--o{ lot_step : "org_id, lot_id"
  site ||--o{ lot_step : "org_id, site_id"
  extraction ||--o{ lot_step : "org_id, extraction_id"
  part ||--o{ build : "org_id, part_no"
  build ||--o{ build_lot : "org_id, build_id"
  lot ||--o{ build_lot : "org_id, lot_id"
```

18 tables. Every table except `rule` (global, read-only rule set) has `org_id → org`; those edges are omitted above for legibility. Composite (org_id, key) foreign keys keep every reference inside one organization.
<!-- END GENERATED ERD -->

## State and process directory
Generated in [processes.yaml](processes.yaml): one card per process, state owners, and use-case traces (including the degraded mode).

## Patterns (reuse, don't add)
- List pattern: `/lots` layout (title, chips, table) reused by documents, suppliers, packs, builds.
- Every mutating control is `<Action>` → a registry endpoint; demo shows a "Demo" tag instead of acting.
- Every read goes through `Repo` (org-scoped). Every write that changes a state writes one `activity` row.
- Quoted evidence is always `<Quote>` (accent rule, mono).
