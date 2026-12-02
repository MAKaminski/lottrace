#!/usr/bin/env -S npx tsx
// lottrace <noun> <verb> [args] [flags] — generated from src/lib/commands.ts; calls the same API routes as the UI.
// Env: LOTTRACE_URL (default http://localhost:5173), LOTTRACE_KEY (API key; Bearer).
// Data to stdout, progress to stderr. Exit 0 ok · 1 user error · 2 system / upstream error.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { COMMANDS, type Command } from '../src/lib/commands.ts';

const BASE = (process.env.LOTTRACE_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const KEY = process.env.LOTTRACE_KEY;
process.stdout.on('error', (e: NodeJS.ErrnoException) => { if (e.code === 'EPIPE') process.exit(0); throw e; });
const out = (s: string) => process.stdout.write(s.endsWith('\n') ? s : s + '\n');
const err = (s: string) => process.stderr.write(s + '\n');

const runnable = COMMANDS.filter((c) => c.cli && c.path && c.cli.startsWith('lottrace '));
const words = (c: Command) => c.cli!.split(' ').slice(1, 3);

function help(cmd?: Command) {
	if (cmd) {
		out(`${cmd.cli}\n\n  ${cmd.description}\n  process: ${cmd.process} (${cmd.kind})\n  calls:   ${cmd.method} ${cmd.path}\n\nFlags: --json  --help`);
		return;
	}
	out('lottrace — lot-by-lot origin evidence (rules decide; the agent reads; you approve)\n\nUsage: lottrace <noun> <verb> [args] [flags]\n');
	for (const c of runnable) out(`  ${c.cli!.replace('lottrace ', '').padEnd(58)} ${c.title}`);
	out('\nEnv: LOTTRACE_URL, LOTTRACE_KEY. Every command takes --help and --json.\nExit codes: 0 ok · 1 user error · 2 system or upstream error.');
}

function parse(argv: string[]) {
	const pos: string[] = [];
	const flags: Record<string, string | boolean> = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a.startsWith('--')) {
			const k = a.slice(2);
			const next = argv[i + 1];
			if (next !== undefined && !next.startsWith('--') && !['json', 'help', 'dry-run', 'yes', 'all'].includes(k)) { flags[k] = next; i++; } else flags[k] = true;
		} else pos.push(a);
	}
	return { pos, flags };
}

async function call(cmd: Command, path: string, init: RequestInit = {}) {
	const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
	if (KEY) headers.authorization = `Bearer ${KEY}`;
	let res: Response;
	try {
		res = await fetch(BASE + path, { ...init, headers, method: cmd.method ?? 'GET' });
	} catch (e) {
		err(`cannot reach ${BASE}: ${(e as Error).message}`);
		process.exit(2);
	}
	const text = await res.text();
	const data = (() => { try { return JSON.parse(text); } catch { return text; } })();
	if (!res.ok) {
		err(`${res.status}: ${typeof data === 'object' ? data.error : text}`);
		if (typeof data === 'object' && data.errors) for (const e of data.errors) err(`  row ${e.row} ${e.field}: ${e.message}`);
		process.exit(res.status >= 500 ? 2 : 1);
	}
	return data;
}

function table(rows: Record<string, unknown>[], cols: string[]) {
	const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] ?? '').length)));
	out(cols.map((c, i) => c.toUpperCase().padEnd(w[i])).join('  '));
	for (const r of rows) out(cols.map((c, i) => String(r[c] ?? '').padEnd(w[i])).join('  '));
}

async function main() {
	const { pos, flags } = parse(process.argv.slice(2));
	if (!pos.length || (flags.help && !pos.length)) return help();
	const cmd = runnable.find((c) => words(c)[0] === pos[0] && words(c)[1] === pos[1]);
	if (!cmd) { err(`unknown command: lottrace ${pos.slice(0, 2).join(' ')}`); help(); process.exit(1); }
	if (flags.help) return help(cmd);
	const args = pos.slice(2);
	const need = (n: number, what: string) => { if (!args[n]) { err(`missing <${what}>. Usage: ${cmd.cli}`); process.exit(1); } return args[n]; };
	const json = !!flags.json;
	let path = cmd.path!;
	let init: RequestInit = {};
	const body = (o: unknown) => ({ body: JSON.stringify(o), headers: { 'content-type': 'application/json' } });

	switch (cmd.process) {
		case 'FE.lot.list': if (flags.state) path += `?state=${flags.state}`; break;
		case 'FE.lot.view': path = path.replace('{id}', need(0, 'lot')); break;
		case 'FE.lot.disposition': path = path.replace('{id}', need(0, 'lot')) + (flags['as-of'] ? `?as_of=${flags['as-of']}` : ''); break;
		case 'MW.lot.evaluate': path = path.replace('{id}', flags.all ? 'all' : need(0, 'lot')); break;
		case 'MW.lot.receive': path = path.replace('{id}', need(0, 'lot')); init = body({ on: flags.on ?? new Date().toISOString().slice(0, 10) }); break;
		case 'FE.order.trace': path = path.replace('{po}', need(0, 'po')); break;
		case 'FE.build.view': path = path.replace('{id}', need(0, 'build')); break;
		case 'AI.origin.extract': path = path.replace('{doc}', need(0, 'doc')); break;
		case 'AI.request.draft': path = path.replace('{id}', need(0, 'lot')); break;
		case 'MW.rules.sweep': init = body({ as_of: flags['as-of'] ?? '2027-01-01' }); break;
		case 'MW.extraction.review': path = path.replace('{id}', need(0, 'id')); init = body(flags.origin ? { action: 'correct', origin: flags.origin } : { action: 'accept' }); break;
		case 'MW.request.approve':
			if (!flags.yes) { err('approving a request is a human decision: add --yes'); process.exit(1); }
			path = path.replace('{id}', need(0, 'id')); init = body({ yes: true }); break;
		case 'MW.key.create': init = body({ name: need(0, 'name') }); break;
		case 'MW.pack.build': init = body(flags.po ? { po: flags.po } : flags.build ? { build: flags.build } : (err('give --po <po> or --build <build>'), process.exit(1))); break;
		case 'MW.lot.import': case 'MW.po.import': case 'MW.build.import': {
			const file = need(0, 'csv');
			init = body({ csv: readFileSync(file, 'utf8'), dry_run: !!flags['dry-run'] });
			err(`${flags['dry-run'] ? 'checking' : 'importing'} ${file}…`);
			break;
		}
		case 'MW.doc.add': {
			const file = need(0, 'file');
			if (!flags['not-cui']) { err('confirm the document is not export-controlled or CUI: add --not-cui'); process.exit(1); }
			const f = new FormData();
			f.set('file', new Blob([readFileSync(file)], { type: 'application/pdf' }), basename(file));
			f.set('not_cui', 'true');
			if (flags.lot) f.set('lot_id', String(flags.lot));
			init = { body: f };
			break;
		}
	}
	const data = await call(cmd, path, init);
	if (json) return out(JSON.stringify(data, null, 2));
	switch (cmd.process) {
		case 'FE.lot.list': return table(data.lots.map((l: any) => ({ ...l, next: l.next.label })), ['lot_id', 'material', 'supplier', 'origin_country', 'state', 'next']);
		case 'FE.lot.disposition': return out(`${data.word}  ${data.lot_id}  ${data.reason}`);
		case 'FE.order.trace': out(`PO ${data.po}: ${data.counts.lots} lots · ${data.counts.stated} stated · ${data.counts.unstated} not stated`); return table(data.lots.flatMap((l: any) => l.steps.map((s: any) => ({ lot: l.lot_id, step: s.step, country: s.stated ? s.country : '?', stated: s.stated }))), ['lot', 'step', 'country', 'stated']);
		case 'MW.rules.sweep': return out(`as of ${data.as_of}: ${data.counts.compliant} compliant · ${data.counts.needs_evidence} need evidence · ${data.counts.blocked} blocked (${data.total})`);
		case 'FE.build.view': out(`${data.build.build_no}: ${data.word} (${data.summary})`); return table(data.lots, ['lot_id', 'word', 'grade', 'reason']);
		case 'MW.pack.build': {
			out(`built ${data.id} (${data.lots} lots)`);
			if (flags.out) { mkdirSync(String(flags.out), { recursive: true }); writeFileSync(join(String(flags.out), `${data.id}.json`), JSON.stringify(data, null, 2)); }
			return;
		}
		default: return out(typeof data === 'string' ? data : JSON.stringify(data, null, 2));
	}
}
main();
