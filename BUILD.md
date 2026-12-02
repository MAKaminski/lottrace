# Lottrace MVP — build brief (v5, 2026-12-01)

Unzip `lottrace-build-pack.zip` into the root of an empty PRIVATE repository
(it creates BUILD.md, fixtures/, skills/ and toolpack/), then tell Claude Code: "Read BUILD.md and build it."

## Input (what is supplied)
- This brief.
- The approved design, one artboard per screen, plus the screen map:
  https://claude.ai/artifact/DrEHeWKuhXuNKJ1721mmP3
  If you cannot open it, build from the Routes and Design sections below and
  ask the user for screenshots before styling.
- `fixtures/sample/`: nov-lots.csv, nine supplier PDFs on invented letterhead,
  and EXPECTED.md (the answer key).
- `fixtures/sample/sites.csv` and `lot_steps.csv`: supplier sites with coordinates and the origin steps per lot, for the order trace.
- `fixtures/templates/`: CSV templates for lots, purchase orders and receipts.
- `skills/lottrace-origin-check/`: the free Claude skill (SKILL.md, check_lot.py, reading.schema.json,
  INTEGRATION-POINTS.md, examples with expected outputs). It is finished; do not rewrite it.
- `toolpack/`: the same method for ChatGPT, Microsoft 365 Copilot and any assistant, plus RULES.md. Finished; do not rewrite.
- `fixtures/sample/builds.csv`: one finished build and the lots in it.
- No customer data. Everything runs on the sample set.

## Output (what must exist at the end)
A Vercel + Supabase web app with three faces:
1. `/` — the public website (home page as designed).
2. `/demo` — opens the sample workspace with no account, read-only.
3. `/login` and the app — invite-only accounts, each scoped to one organization.
4. An integration pack: CSV templates, a keyed REST API, an MCP endpoint, and the free skill as a download.
5. Website pages /pricing (calculator), /tools (free tool pack) and /investors, as designed.

In the app a user imports lots and supplier documents; an agent reads each
document and drafts supplier requests; fixed rules classify each lot as
compliant / needs_evidence / blocked; a person approves anything uncertain
and anything that leaves the building; an evidence pack is built per order.

Accept:
- `pnpm i && pnpm dev` serves the app locally against the Supabase project.
- A push to main deploys to Vercel. `/` and `/demo` work signed out; every other app route redirects to `/login`.
- Seeding `fixtures/sample/` and running the pipeline reproduces EXPECTED.md exactly, including the invoice producing `origin_country: null`.
- Unit tests green: import (8-row fixture + 3 malformed), each rule x pass/gap/block, sweep totals (today 5/2/1, from 2027-01-01 4/3/1, both sum to 8), pack JSON schema.
- Extractor eval: 30 documents (the 9 samples + 21 variants you write in the same three kinds), >= 95% origin_country match, 0 invented origins.
- Request-draft eval: for each needs_evidence lot the draft names the lot, the part, and exactly the missing fact; never invents a supplier email address.
- Build roll-up: build B-0412 returns HOLD with "2 of 6 lots"; its pack endpoint refuses until every lot is compliant.
- Evidence grades match EXPECTED.md.
- Calculator: the defaults produce exactly the figures in EXPECTED.md; every figure updates on input with no network call.
- Roles: a receiver can open /receive and nothing that writes elsewhere; a viewer cannot write; tests cover each row of the roles table.
- Answer link: a valid token accepts one PDF and then stops working; an expired or reused token returns 410; nothing else in the app is reachable from it.
- Scans: a PDF with no text layer is read, marked scanned, and always lands in /review.
- Rule parity: `src/lib/rules.ts` returns the same word, state and per-rule results as
  `skills/lottrace-origin-check/examples/*.expected.json` for every example. The skill script is the reference.
- Trace: GET /api/orders/4471/trace returns 5 lots, 7 stated steps and 2 unstated steps, matching lot_steps.csv.
- Dock: disposition for 0156 = RELEASE, 0143 = HOLD, 0151 = REJECT as of 2027-01-01.
- MCP: an MCP client can list tools and call `lots_list` with an API key; a key for org A cannot read org B.
- Isolation: two organizations cannot read each other's rows (row-level security test). The demo session cannot write anything (test every mutating endpoint returns 403).

## Processing (what is delegated, and what is not)
Delegated: implementation of the contracts below, and 21 extra fixture documents.
Not delegated: changing a contract, adding a service, adding a table without a
foreign key, changing rule logic, or sending email. Stop and ask instead.

## One sentence (use it verbatim as the home page eyebrow and the meta description)
Lottrace tells small defense suppliers, lot by lot, which parts they can prove are clear to ship.

## Who uses it (member.role; enforce server-side and in row-level security)
| Role | Sees | Can change |
|---|---|---|
| admin (owner or operations lead) | everything | everything, plus team, API keys |
| quality | everything | review readings, approve requests, build and share packs, builds |
| buyer | lots, orders, suppliers, requests | import orders and lots, approve requests |
| receiver | /receive only | mark a lot received |
| viewer | everything | nothing |
| demo | the sample workspace | nothing |
Outside the team, no account: a supplier (answer link, upload one PDF), a customer or auditor (shared pack link,
read-only, expires), a system or agent (API key or MCP, read and check only).

## Who does what (show these three labels in the UI, as designed)
- AGENT (model): reads a document, extracts the origin statement with a verbatim quote; drafts a supplier request. Two judgment steps only.
- RULES (code): every outcome. No model output sets a lot's state directly.
- YOU (person): accepts or corrects low-confidence readings; approves requests; builds and shares packs.

## Stack (fixed) — two services, nothing else
- Vercel: SvelteKit (adapter-vercel), TypeScript. Function maxDuration 30 s.
- Supabase: Postgres, Auth, Storage.
  - Auth: email + password; public sign-ups DISABLED; users invited from the dashboard.
  - Demo: `/demo` signs the visitor in server-side as one fixed demo user that belongs to the seeded "Acme Motors" organization. That user's database role is read-only (row-level security: select only). Because nothing can be written, no reset job is needed.
  - Storage: private buckets `docs` and `packs`.
  - Row-level security ON for every table: row.org_id = caller's org from `member`.
- Anthropic API (claude-haiku, low effort) from server routes only.
- Libraries, not services: d3-geo + topojson-client + world-atlas (land-110m) draw the map as inline SVG
  (Natural Earth projection). No map tiles, no geocoding API: a site's coordinates come from the seed, from
  what the user types, or from a bundled country-centroid table.
- MCP: the official TypeScript MCP SDK, stateless streamable HTTP, served from a SvelteKit route at /api/mcp.
  Look up the SDK's current docs before writing this; do not write it from memory.
- No queue, cron, Redis, email service or container. "Approve and send" marks a request approved and offers Copy text and a mailto: link; the person sends it from their own mail. Status moves to sent when they confirm.

## Environment variables (set in Vercel; never commit; ship `.env.example` with names only)
PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (server only),
ANTHROPIC_API_KEY (server only), DEMO_USER_EMAIL, DEMO_USER_PASSWORD (server only), PUBLIC_SHOW_INVESTORS (default false).

## Tables (SQL migrations in supabase/migrations; every row has org_id unless noted)
org(id, name, is_demo)
member(user_id PK -> auth.users.id, org_id FK, role)            -- role: member | demo
supplier(id, org_id FK, name, contact_email NULL)
part(part_no, org_id FK, description)
lot(lot_id, org_id FK, part_no FK, supplier_id FK, material_class, quantity, po_number, origin_country, state, delivered_on)
origin_doc(doc_ref, org_id FK, lot_id FK NULL, filename, storage_path, sha256, kind, uploaded_at)
extraction(id, org_id FK, doc_ref FK, origin_country, step_certified, upstream_stated, scope, clause_named, hedge_words, signed, dated, confidence, evidence_span, page, prompt_version, status)
rule(rule_id, ruleset_version, source_clause, effective_from, applies_to, status)   -- global; status: in_force | pending
finding(id, org_id FK, lot_id FK, rule_id FK, ruleset_version, result, detail)
request(id, org_id FK, lot_id FK, supplier_id FK, asks_for, body, state, approved_by, approved_at)  -- draft > approved > sent > reminded > answered
evidence_pack(id, org_id FK, po_number, pdf_path, json_path, xlsx_path, ruleset_version, built_by, built_at)
pack_lot(pack_id FK, lot_id FK)
site(id, org_id FK, supplier_id FK NULL, name, city, country, lat, lon, is_own)      -- is_own = your receiving dock
lot_step(id, org_id FK, lot_id FK, seq, step, site_id FK NULL, country NULL, stated, extraction_id FK NULL)  -- step: mined|refined|separated|melted|produced|shipped_from; stated=false is a known unknown
api_key(id, org_id FK, name, key_hash, created_by, last_used_at, revoked_at)          -- store only a hash; show the key once
build(id, org_id FK, build_no, part_no FK, quantity, customer_order, delivered_on)    -- a finished lot or serial range
build_lot(build_id FK, lot_id FK)                                                     -- one level only; no nested bill of materials
request also carries: answer_token_hash, answer_expires_at, answered_doc_ref FK NULL.
extraction also carries: scanned.
member.role: admin | quality | buyer | receiver | viewer | demo.
lot also carries: received_on NULL.
activity(id, org_id FK, at, actor_kind, actor_id NULL, action, object_ref, ruleset_version NULL)   -- append-only; actor_kind: agent | rules | person

lot.state: received -> extracted -> compliant | needs_evidence | blocked -> packed.
One process writes each transition; each writes one `activity` row.

## Routes (26) — match the screen map artboard
/                 website home
/demo             server sign-in as demo user, redirect to /lots
/login            sign in; "Open the live demo" button
/lots             lot list: agent/rules/you strip, status chips, table with Next step column
/lots/[id]        rule results, quoted evidence, drafted request, history
/import           CSV + PDFs; disabled in demo with a link to the sample files
/review           queue of low-confidence readings; page view with highlight; Accept / Correct / Not origin proof
/requests         drafted and sent supplier requests; Approve and send
/documents        list pattern
/documents/[id]   page view with highlighted quote; what the agent read; lots it supports
/suppliers        list pattern: open gaps and request history per supplier
/packs            list pattern, by purchase order
/packs/[po]       pack preview; Download PDF, Download spreadsheet, Copy share link
/rules            rule cards with effective dates and lots affected; 2027 sweep table; test cases
/activity         append-only log; Export CSV
/settings         team and invitations (links to Supabase for now)
/receive          dock screen: scan or type a lot, one word (RELEASE / HOLD / REJECT), reason, expected lots on the order
/orders/[po]/trace  tree of lots and their stated steps on the left, SVG world map on the right; solid line = stated
                  and passing, amber = stated with a rule gap, dashed + "?" = not stated; order switcher; no guessed places
/integrations     four cards (Files, API, Agent tools, Free skill), the seven-moments table, systems list marked PLANNED
/builds           list pattern: each finished build and the word it carries
/builds/[id]      the lots in one build, each with word, evidence grade and what it rests on; build word = worst lot word,
                  evaluated as of the build's delivered_on; pack button locked until every lot is compliant
/r/[token]        supplier answer link: no account; shows the request text, takes one PDF, says thank you
/pricing          website: price cards and the calculator
/tools            website: free tool pack for Claude, ChatGPT, Microsoft 365 Copilot, any assistant; four downloads
/investors        website: stage, raise, numbers, targets, risks, question list
/how-it-works     website page: seven moments in one order (text from the Timeline artboard)

"List pattern" = the /lots layout (title, chips, table) reused. Every screen has
empty, loading, error and partial states; in the demo a persistent bar reads
"Live demo with sample data. Read-only: nothing is saved and nothing is sent."
and every mutating control shows a "Demo" tooltip instead of acting.

## Command registry (single source: src/lib/commands.ts → route, UI action, palette entry, CLI)
| Process | Kind | Endpoint | CLI |
|---|---|---|---|
| MW.session.create | rule | Supabase Auth | lottrace auth login |
| MW.demo.enter | rule | GET /demo | — |
| FE.lot.list | rule | GET /api/lots | lottrace lots list [--state] [--json] |
| FE.lot.view | rule | GET /api/lots/{id} | lottrace lots trace <lot> [--json] |
| MW.lot.import | rule | POST /api/lots/import | lottrace lots import <csv> [--dry-run] |
| MW.doc.add | rule | POST /api/docs | lottrace docs add <file> [--lot] |
| AI.origin.extract | judgment | POST /api/docs/{doc}/extract | lottrace docs extract <doc> |
| MW.doc.match | rule | (inside extract) | — |
| MW.lot.evaluate | rule | POST /api/lots/{id}/evaluate | lottrace lots evaluate <lot|--all> |
| MW.rules.sweep | rule | POST /api/rules/sweep | lottrace rules sweep --as-of 2027-01-01 |
| FE.review.list | rule | GET /api/reviews | lottrace reviews list [--json] |
| MW.extraction.review | human | POST /api/reviews/{id} | lottrace reviews confirm <id> [--origin XX] |
| AI.request.draft | judgment | POST /api/lots/{id}/request | lottrace requests draft <lot> |
| MW.request.approve | human | POST /api/requests/{id}/approve | lottrace requests approve <id> --yes |
| MW.pack.build | rule | POST /api/packs | lottrace packs build --po <po> [--out] |
| FE.rule.list | rule | GET /api/rules | lottrace rules list [--json] |
| FE.activity.list | rule | GET /api/activity | lottrace activity list [--json] |
| FE.lot.disposition | rule | GET /api/lots/{id}/disposition?as_of= | lottrace lots disposition <lot> [--as-of] [--json] |
| MW.lot.receive | rule | POST /api/lots/{id}/receive | lottrace lots receive <lot> --on <date> |
| FE.order.trace | rule | GET /api/orders/{po}/trace | lottrace orders trace <po> [--json] |
| MW.po.import | rule | POST /api/orders/import | lottrace orders import <csv> [--dry-run] |
| MW.key.create | human | POST /api/keys | lottrace keys create <name> |
| MW.mcp.serve | rule | /api/mcp | — |
| FE.build.list | rule | GET /api/builds | lottrace builds list [--json] |
| FE.build.view | rule | GET /api/builds/{id} | lottrace builds view <build> [--json] |
| MW.build.import | rule | POST /api/builds/import | lottrace builds import <csv> [--dry-run] |
| MW.answer.receive | rule | POST /api/answers/{token} | — |

No background jobs: after import or upload, the client calls the extract
endpoint once per document; extract ends by matching the document to a lot
(lot number or part number found in the text), running MW.lot.evaluate, and,
if the lot is needs_evidence, calling AI.request.draft. CLI: --help and --json
everywhere; data to stdout, progress to stderr; exit 0 ok, 1 user error, 2 system error.

## Integration pack
- Auth: `Authorization: Bearer <key>` on every /api route as an alternative to the session. Key-authenticated
  requests run server-side with the service role and MUST pass through one shared helper that scopes every
  query to the key's org_id. The isolation test covers this path.
- MCP tools are generated from the registry, read and check only: lots_list, lots_trace, lots_disposition,
  orders_trace, docs_extract, lots_evaluate, rules_list, rules_sweep, reviews_list, activity_list.
  Nothing that approves, sends, builds a pack or creates a key is exposed to agents.
- Disposition words map one to one: compliant = RELEASE, needs_evidence = HOLD, blocked = REJECT. A lot with no
  document yet is HOLD with reason "No document received".
- MW.po.import marks which PO lines need origin proof (R3 material classes with delivered_on >= 2027-01-01) and
  calls AI.request.draft so the request can go out with the order.
- AI.origin.extract also returns `steps: [{step, country, place}]`; each becomes a lot_step row. For R3 materials,
  any required step the document does not state is written with stated=false. Places never come from anything
  but the quoted document.
- /integrations offers `lottrace-origin-check.zip`, built at deploy time from skills/lottrace-origin-check/,
  downloadable without an account. The home page links to it.
- Direct ERP connectors are NOT in this build. List them as planned; do not stub them.

## Increments added after the gap review
- Builds: customers ask about the finished unit, not the inbound delivery. MW.pack.build takes either `--po` or
  `--build`; a build pack lists every lot in the build. Add builds_list and builds_view to the MCP tools.
- Evidence grade per lot, by rule, never stored: A = confirmed mill_cert naming the lot; B = confirmed certificate or
  declaration naming the lot or part; C = only blanket documents; D = nothing. Show it on /lots/[id], /builds/[id] and
  in packs with the line "A grade says how strong the paper is. It does not say the paper is true."
- Scanned documents: if text extraction returns under 40 characters for a page, send the PDF itself to the model as
  a document input (check the current Anthropic API docs for PDF input), set scanned = true, skip the verbatim check
  and force status "proposed" so a person confirms.
- Supplier answer link: approving a request mints a random 32-byte token (store only its hash), valid 30 days, single
  use. The request text the user copies includes [APP URL]/r/<token>. The upload accepts one PDF up to 10 MB, stores it
  as an origin_doc for that lot, runs extract and evaluate inline, sets the request to answered, and writes activity
  with actor_kind = supplier. Disabled in the demo.
- Controlled documents: /import and /r/[token] require a tick box, "This document is not export-controlled or CUI",
  before upload. Record the tick in activity. The site says plainly that the hosted app cannot take such documents.
- Calculator (/pricing), all client-side:
  hand = lots × 12 × docs × minutes ÷ 60 × rate; price = max(300, lots × 3) × 12;
  review = lots × 12 × share × 5 ÷ 60 × rate; keep = hand − price − review; multiple = hand ÷ price.
  Defaults 100, 3, 10, $60, 15%. Show the math line beside each figure and label the three defaults as assumptions.
  The "Not counted above" box is text only; do not add invented dollar figures for delays or lost contracts.
- /tools: at deploy, zip skills/lottrace-origin-check, toolpack/chatgpt, toolpack/copilot, and everything together;
  serve all four without an account. Copy the comparison table from the design; keep the Copilot caveat (no script).
- /investors: render only when PUBLIC_SHOW_INVESTORS=true. The build must fail a check if that flag is true while any
  [BRACKETED] placeholder remains on the page. Company names appear as text with the line "Targets, not customers."
  No company logos anywhere on the site until a company has signed and agreed in writing; keep the dashed logo slot.

## Rules (seed migration, ruleset_version 2026-12-01.a) — placeholders pending legal review
R1 in force, all lots: origin_country not in {CN, RU, KP, IR} -> pass, else blocked.
R2 in force, all lots: at least one confirmed extraction with scope = lot_specific (names this lot_id or part_no), signed and dated, and kind != invoice/packing_list -> pass, else needs_evidence.
R3 effective 2027-01-01, material_class in {ndfeb_magnet, smco_magnet, tantalum, tungsten}: upstream_stated = true (mined, refined, separated, melted, produced each stated, none in a covered country) -> pass, else needs_evidence.
Pending (display only, never evaluated): EO 14415 indentured bill of materials.
Evaluate against `delivered_on` (default: 2027-01-01 for the sample set). MW.rules.sweep
re-evaluates every lot as of a given date without writing state, and returns counts by outcome.
Show "Not a legal determination" on every pack and on the home page.

## Judgment step 1: AI.origin.extract
Input: document text with page numbers (PDF -> text is a rule step, pure JS), candidate lot_ids and part_nos.
Output JSON, schema-validated:
  {kind: coc|mill_cert|letter|declaration|invoice|packing_list|other,
   origin_country: ISO-2|null, step_certified: string|null, upstream_stated: boolean,
   scope: lot_specific|blanket, clause_named: string|null, hedge_words: string[],
   signed: boolean, dated: string|null, confidence: 0..1,
   evidence_span: string|null, page: int|null, reason: string|null}
Hard rules enforced in code after the call:
- A non-null origin_country requires an evidence_span found verbatim in the document, else reject.
- kind in {invoice, packing_list} forces origin_country = null and reason "not origin proof".
- hedge_words non-empty, or two different countries in the span's paragraph, caps confidence at 0.75.
- confidence < 0.80 -> status "proposed" -> /review. Otherwise "confirmed".
Cache on hash(document + prompt_version + model). Timeout 20 s, retry twice (2 s, 8 s),
then leave the lot `received` and show the paused banner; manual entry on /review still works.
Eval pairs: golden, edge and must-refuse cases are in EXPECTED.md. Write the eval runner first.

## Judgment step 2: AI.request.draft
Input: lot, part, supplier name, the failing findings, the quoted evidence on file.
Output: {asks_for: string, body: string}. Plain, short, names the lot and PO, asks only for the missing fact.
Never includes an email address unless supplier.contact_email is set. State starts at draft. Nothing is sent by the app.

## Evidence pack (MW.pack.build)
Compliant lots on one po_number only. Outputs pack.pdf (pdf-lib), pack.json and
bom.xlsx (exceljs): lot, part, supplier, origin, quoted evidence, source file and page, rules run.
Share link = a signed Supabase Storage URL with an expiry.

## Design
Match the artboards. Tokens:
- Fonts: Bricolage Grotesque 500/700 (headings), IBM Plex Sans 400/500/600 (text), IBM Plex Mono (lot ids, clause numbers, quotes).
- Website: ground #f6f5f7, ink #1d1a20, accent #8f1d59, cards #ffffff with #dcd8e0 border; the product window on the home page is dark.
- App: ground #17141a, panel #211d25, line #3a3440, ink #ece8ef, muted #a69fad, accent #ef7fb6.
- Status: compliant #6fcf9b, needs evidence #e3b04b, blocked #f08a80 (on dark); always with a text label, never color alone.
- Lane chips: AGENT pink on #40202f, RULES blue on #1d2c44, YOU dark on light.
- The quoted-evidence block (left rule in accent, mono text) is the signature element; use it wherever a fact is shown.
- The home page hero table is real markup fed by the same seed data as /demo, not an image.
- Home page also carries the "Four ways to solve this" comparison (by hand, a risk platform, our free skill,
  Lottrace) exactly as designed, and "Atlanta, Georgia" in the footer.
- Map: land #2f2a35 on #1b181e, lines 2px, dots 5px, your dock in accent. A legend always states that lines
  join places and are not shipping routes.
- Home page shows a live count of days to 2027-01-01. Keep every bracketed [PLACEHOLDER] from the design as a visible TODO; do not invent copy, customers or numbers.
Web targets: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1; first feedback on any action <= 100 ms.

## Order of work
1. Registry, processes.yaml, migrations, seed from fixtures/sample. Routes return seeded data.
2. /, /demo, /login and all 26 routes on seeded data, all states. Deploy to Vercel. (Demo is now public.)
3. Auth, member, row-level security, demo read-only role, isolation tests.
4. Rules engine, sweep, tests.
5. Extractor + eval runner, then request drafter + eval.
6. Review, requests, packs, activity writes.
7. Receive, order trace, purchase-order import.
8. API keys, MCP endpoint, /integrations, skill download, /how-it-works.
9. Roles, builds and build packs, evidence grades, scanned documents.
10. Supplier answer link, upload tick box, /pricing, /tools, /investors.
Run the narrowest test that answers the question; no full-suite runs until a step is green.
After each step, update ARCHITECTURE.md (ERD, five-layer graph, sequence per use case).

## Do not
- Commit .env or any key.
- Add another service of any kind, or send email from the app.
- Use a map tile provider or a geocoding API, or draw any place a document does not name.
- Change anything under skills/lottrace-origin-check/ or toolpack/ (they are the reference for the rule engine).
- Put any company's logo on the site, or describe a target company as a customer or partner.
- Build a nested bill of materials, entity or sanctions screening, or ERP connectors. They are later rungs.
- Put any real supplier or customer document in the repository.
- Enable public sign-up.
- Let any model output set a lot's state without passing through the rules.
