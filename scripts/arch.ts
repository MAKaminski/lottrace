// pnpm arch — regenerates processes.yaml and the generated blocks of ARCHITECTURE.md from the code:
// the command registry (src/lib/commands.ts), the migrations (ERD), and the route tree.
// `pnpm arch --check` exits 1 if either file is out of date (drift = broken doc).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { COMMANDS } from '../src/lib/commands.ts';

const check = process.argv.includes('--check');

// ---- ERD from migrations ----
const sql = readdirSync('supabase/migrations').sort().map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
const tables: { name: string; cols: string[]; fks: { cols: string; ref: string }[] }[] = [];
for (const m of sql.matchAll(/create table (\w+) \(([\s\S]*?)\n\);/g)) {
	const [, name, body] = m;
	const cols: string[] = [], fks: { cols: string; ref: string }[] = [];
	for (const raw of body.split('\n').map((l) => l.trim().replace(/,$/, ''))) {
		if (!raw || raw.startsWith('--')) continue;
		const fk = raw.match(/^foreign key \(([^)]+)\) references (\w+)/);
		if (fk) { fks.push({ cols: fk[1], ref: fk[2] }); continue; }
		if (/^(primary key|unique|check)/.test(raw)) continue;
		const col = raw.match(/^(\w+) ([\w\[\]]+(?:\([\d, ]+\))?)/);
		if (!col) continue;
		cols.push(`${col[2].replace(/[()\d, ]/g, '')} ${col[1]}`);
		const inline = raw.match(/references (\w+)/);
		if (inline) fks.push({ cols: col[1], ref: inline[1].replace('auth', 'auth_users') });
	}
	tables.push({ name, cols, fks });
}
for (const m of sql.matchAll(/alter table (\w+) add foreign key \(([^)]+)\) references (\w+)/g)) tables.find((t) => t.name === m[1])?.fks.push({ cols: m[2], ref: m[3] });
const erd = ['```mermaid', 'erDiagram', ...tables.flatMap((t) => [`  ${t.name} {`, ...t.cols.map((c) => `    ${c}`), '  }']),
	...tables.flatMap((t) => t.fks.filter((f) => f.ref !== 'org' || t.name === 'member').map((f) => `  ${f.ref === 'auth' ? 'auth_users' : f.ref} ||--o{ ${t.name} : "${f.cols}"`)), '```',
	'', `${tables.length} tables. Every table except \`rule\` (global, read-only rule set) has \`org_id → org\`; those edges are omitted above for legibility. Composite (org_id, key) foreign keys keep every reference inside one organization.`].join('\n');

// ---- routes ----
function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
}
const routeFiles = walk('src/routes').filter((f) => /\+(page\.svelte|server\.ts)$/.test(f));
const toRoute = (f: string) => f.replace('src/routes', '').replace(/\/\([^)]+\)/g, '').replace(/\/\+(page\.svelte|server\.ts)$/, '') || '/';
const pages = [...new Set(routeFiles.filter((f) => !f.includes('/api/')).map(toRoute))].sort();
const apis = [...new Set(routeFiles.filter((f) => f.includes('/api/')).map(toRoute))].sort();

// ---- registry table ----
const reg = ['| Process | Kind | Endpoint | CLI | Roles | MCP |', '|---|---|---|---|---|---|',
	...COMMANDS.map((c) => `| ${c.process} | ${c.kind} | ${c.method ? `${c.method} ${c.path}` : c.path ?? '(inside extract)'} | ${c.cli ? `\`${c.cli}\`` : '—'} | ${c.roles.join(', ') || 'no account (token)'} | ${c.mcp ?? '—'} |`)].join('\n');

// ---- processes.yaml ----
const CARDS: Record<string, { input: string; processing: string[]; output: string; fails: string; accept: string; budget: string }> = {
	'AI.origin.extract': { input: 'origin_doc (PDF in Storage) → page text (rule, unpdf) + candidate lot_ids/part_nos', processing: ['rule: PDF → text; <40 chars/page → scanned', 'judgment: Claude Haiku 5.5, low effort, JSON schema → reading', 'rule: guardReading (verbatim span, invoice/packing_list → null, hedge/second-country cap 0.75, <0.80 → proposed, scanned → proposed)', 'rule: MW.doc.match, lot_steps, MW.lot.evaluate, AI.request.draft if needs_evidence'], output: 'extraction row (status proposed|confirmed), lot_step rows, activity (actor_kind agent)', fails: '503 {paused:true} after 20 s × 3 attempts (2 s, 8 s backoff); lot stays received; manual entry on /review', accept: 'pnpm eval:extract — 30 docs, ≥95% origin match, 0 invented (last run 100% / 0, review routing 30/30)', budget: 'p95 ≤ 8 s e2e (measured 1.1–3.9 s); ≈ $0.0004/doc' },
	'AI.request.draft': { input: 'lot, part, PO, supplier (contact_email may be null), failing findings → ask_supplier_for, quoted evidence', processing: ['rule: missing facts = check().ask_supplier_for', 'judgment: Claude Haiku 5.5, low effort, JSON {asks_for, body}', 'rule: guardDraft strips any email not on file'], output: 'request row state=draft; activity (agent)', fails: '409 if lot not needs_evidence; 503 {paused}', accept: 'pnpm eval:draft — names lot, part, PO, exactly the missing facts, no invented email (4/4)', budget: '≈ 2–4 s; ≈ $0.0003' },
	'MW.lot.evaluate': { input: 'lot facts + readings (extraction rows not not_origin/failed)', processing: ['rule: rules.ts check() — port of skills/lottrace-origin-check/check_lot.py'], output: 'finding rows, lot.state, activity (rules) on change', fails: '404 unknown lot', accept: 'rules.test.ts parity with the skill examples; domain.test.ts rule matrix', budget: '< 300 ms' }
};
const processes = {
	generated_from: 'src/lib/commands.ts (+ CARDS in scripts/arch.ts)',
	ruleset: '2026-12-01.a',
	processes: COMMANDS.map((c) => ({ id: c.process, kind: c.kind, endpoint: c.method ? `${c.method} ${c.path}` : null, cli: c.cli, roles: c.roles, mcp: c.mcp ?? null, writes: c.writes, ...(CARDS[c.process] ?? {}) })),
	states: { lot: { states: ['received', 'extracted', 'compliant', 'needs_evidence', 'blocked', 'packed'], written_by: { extracted: 'AI.origin.extract', 'compliant|needs_evidence|blocked': 'MW.lot.evaluate', packed: 'MW.pack.build' } }, request: { states: ['draft', 'approved', 'sent', 'reminded', 'answered'], written_by: { draft: 'AI.request.draft', approved: 'MW.request.approve', sent: 'MW.request.approve (mark_sent)', answered: 'MW.answer.receive' } }, extraction: { states: ['proposed', 'confirmed', 'not_origin', 'failed'], written_by: { 'proposed|confirmed': 'AI.origin.extract', 'confirmed|not_origin': 'MW.extraction.review' } } },
	traces: [
		{ actor: 'buyer', trigger: 'imports lots + PDFs', steps: ['MW.lot.import', 'MW.doc.add', 'AI.origin.extract', 'MW.doc.match', 'MW.lot.evaluate', 'AI.request.draft'], end: 'lot compliant | needs_evidence (draft) | blocked' },
		{ actor: 'quality', trigger: 'reading in /review', steps: ['FE.review.list', 'MW.extraction.review', 'MW.lot.evaluate'], end: 'extraction confirmed | not_origin; lot re-evaluated' },
		{ actor: 'buyer', trigger: 'approves request', steps: ['MW.request.approve', 'MW.answer.receive', 'AI.origin.extract', 'MW.lot.evaluate'], end: 'request answered; lot re-evaluated' },
		{ actor: 'receiver', trigger: 'scans a lot at the dock', steps: ['FE.lot.disposition', 'MW.lot.receive'], end: 'RELEASE | HOLD | REJECT shown; received_on set' },
		{ actor: 'quality', trigger: 'ships an order or build', steps: ['FE.build.view', 'MW.pack.build'], end: 'evidence_pack + pack.pdf/json/xlsx; lots packed' },
		{ actor: 'agent (API key / MCP)', trigger: 'tools/call', steps: ['MW.mcp.serve', 'FE.lot.list', 'FE.order.trace', 'MW.rules.sweep'], end: 'read/check results scoped to the key org' },
		{ actor: 'visitor', trigger: 'opens /demo', steps: ['MW.demo.enter', 'FE.lot.list'], end: 'read-only sample workspace; every write 403' },
		{ actor: 'degraded: model down', trigger: 'extract times out', steps: ['AI.origin.extract'], end: '503 paused; lot stays received; manual entry on /review' }
	]
};
const yamlOut = '# Generated by `pnpm arch` — do not edit by hand.\n' + stringify(processes, { lineWidth: 140 });

// ---- write ----
const BLOCKS: Record<string, string> = {
	ERD: erd,
	REGISTRY: reg,
	ROUTES: ['| Route | Kind |', '|---|---|', ...pages.map((p) => `| \`${p}\` | ${p.startsWith('/api') ? 'api' : ['/', '/how-it-works', '/pricing', '/tools', '/investors'].includes(p) ? 'website' : ['/login', '/demo', '/logout'].includes(p) || p.startsWith('/r/') ? 'public' : 'app'} |`), '', `API routes (${apis.length}): ${apis.map((a) => `\`${a}\``).join(', ')}`].join('\n')
};
let arch = readFileSync('ARCHITECTURE.md', 'utf8');
for (const [k, v] of Object.entries(BLOCKS)) {
	const re = new RegExp(`(<!-- BEGIN GENERATED ${k} -->)[\\s\\S]*?(<!-- END GENERATED ${k} -->)`);
	if (!re.test(arch)) throw new Error(`ARCHITECTURE.md is missing the ${k} block`);
	arch = arch.replace(re, `$1\n${v}\n$2`);
}
const oldArch = readFileSync('ARCHITECTURE.md', 'utf8');
const oldYaml = existsSync('processes.yaml') ? readFileSync('processes.yaml', 'utf8') : '';
if (check) {
	const drift = [arch !== oldArch && 'ARCHITECTURE.md', yamlOut !== oldYaml && 'processes.yaml'].filter(Boolean);
	if (drift.length) { console.error(`arch drift: ${drift.join(', ')} — run pnpm arch`); process.exit(1); }
	console.error('arch: up to date');
} else {
	writeFileSync('ARCHITECTURE.md', arch);
	writeFileSync('processes.yaml', yamlOut);
	console.error(`arch: ${tables.length} tables, ${COMMANDS.length} processes, ${pages.length} pages, ${apis.length} API routes`);
}
