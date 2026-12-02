// Services, guard, routes and MCP against an in-memory database seeded with the sample org (A)
// and a second org (B). Proves: Repo scopes every query to ctx.orgId (the API-key / service-role path),
// every mutating endpoint returns 403 to the demo, roles follow BUILD.md, MCP exposes read/check only.
import { beforeEach, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { FakeDb } from '../fake-db';
import { loadSample } from '../sample-loader';
import { check, RULESET } from '../../src/lib/domain/rules';
import { readingsFor, type Sample } from '../../src/lib/domain/sample';
import { COMMANDS, MUTATING, MCP_TOOLS } from '../../src/lib/commands';
import { allowed } from '../../src/lib/server/guard';
import type { Ctx } from '../../src/lib/server/ctx';
import { listLots, disposition, viewBuild, orderTrace } from '../../src/lib/server/services/lots';
import { mcpServer } from '../../src/lib/server/mcp';
import { buildPack } from '../../src/lib/server/services/packs';

const A = '00000000-0000-4000-8000-00000000ac3e';
const B = '00000000-0000-4000-8000-0000000000bb';
let sample: Sample;
let db: FakeDb;

function seed(db: FakeDb, s: Sample) {
	const t = db.tables;
	t.org = [{ id: A, name: 'Acme Motors', is_demo: true }, { id: B, name: 'Other Co', is_demo: false }];
	t.supplier = [...s.suppliers.map((x) => ({ ...x, org_id: A })), { id: 'SUP-001', org_id: B, name: 'B Supplier', contact_email: null }];
	t.part = [...s.parts.map((p) => ({ ...p, org_id: A })), { part_no: 'B-PART', org_id: B, description: 'Secret part' }];
	t.lot = s.lots.map((l) => ({ ...l, org_id: A, origin_country: null, state: check(l, readingsFor(s, l.lot_id)).state }));
	t.lot.push({ lot_id: 'LOT-B-0001', org_id: B, part_no: 'B-PART', supplier_id: 'SUP-001', material_class: 'other', quantity: 1, po_number: '4471', state: 'blocked', delivered_on: '2027-01-01', received_on: null });
	t.origin_doc = s.docs.map((d) => ({ ...d, org_id: A, storage_path: `${A}/${d.doc_ref}.pdf`, sha256: d.doc_ref, uploaded_at: '2026-11-20T14:00:00Z' }));
	t.extraction = s.extractions.map((e) => ({ id: e.id, org_id: A, doc_ref: e.doc_ref, ...e.reading, status: e.status, reviewed_by: e.confirmed_by_person ? 'u' : null, prompt_version: 'seed', created_at: '2026-11-20T14:02:00Z' }));
	t.site = s.sites.map((x) => ({ ...x, org_id: A }));
	t.lot_step = s.lotSteps.map((x) => ({ ...x, org_id: A }));
	t.lot_step.push({ id: 'B1', org_id: B, lot_id: 'LOT-B-0001', seq: 1, step: 'produced', country: 'CN', stated: true, site_id: null });
	t.build = s.builds.map(({ description, ...b }) => ({ ...b, org_id: A }));
	t.build_lot = s.buildLots.map((b) => ({ ...b, org_id: A }));
	t.request = [{ id: 'REQ-0142', org_id: A, lot_id: 'LOT-2611-0142', supplier_id: s.lots[0].supplier_id, asks_for: 'x', body: 'y', state: 'draft', created_at: '2026-11-20' }];
	t.activity = [];
	t.rule = [{ rule_id: 'R1', ruleset_version: RULESET, status: 'in_force' }, { rule_id: 'R2', ruleset_version: RULESET, status: 'in_force' }, { rule_id: 'R3', ruleset_version: RULESET, status: 'in_force' }];
	t.evidence_pack = []; t.pack_lot = []; t.finding = []; t.member = []; t.api_key = [];
}
const ctxFor = (role: Ctx['role'], kind: Ctx['kind'] = 'session', orgId = A): Ctx =>
	({ kind, orgId, orgName: orgId === A ? 'Acme Motors' : 'Other Co', isDemo: role === 'demo', role, userId: 'u', actorLabel: 'test', db: db as never });

beforeEach(async () => {
	sample ??= await loadSample();
	db = new FakeDb();
	seed(db, sample);
});

describe('Repo scopes every query to the caller org (service-role path)', () => {
	it('API key for org A lists only org A lots', async () => {
		const r = await listLots(ctxFor('agent', 'key', A));
		expect(r.lots).toHaveLength(8);
		expect(r.lots.some((l) => l.lot_id === 'LOT-B-0001')).toBe(false);
	});
	it('API key for org B never sees org A lots, even on a shared PO number', async () => {
		const r = await listLots(ctxFor('agent', 'key', B));
		expect(r.lots.map((l) => l.lot_id)).toEqual(['LOT-B-0001']);
		const t = await orderTrace(ctxFor('agent', 'key', B), '4471');
		expect(t.counts.lots).toBe(1);
	});
	it('every read carried an org filter', async () => {
		db.reads = [];
		await listLots(ctxFor('agent', 'key', A));
		expect(db.reads.length).toBeGreaterThan(0);
		expect(db.reads.every((r) => r.filters >= 1)).toBe(true);
	});
});

describe('acceptance figures through the services', () => {
	it('dock: 0156 RELEASE, 0143 HOLD, 0151 REJECT as of 2027-01-01', async () => {
		const c = ctxFor('receiver');
		const words = await Promise.all(['0156', '0143', '0151'].map((id) => disposition(c, id, '2027-01-01').then((d) => d.word)));
		expect(words).toEqual(['RELEASE', 'HOLD', 'REJECT']);
	});
	it('trace 4471: 5 lots, 7 stated, 2 unstated', async () => {
		expect((await orderTrace(ctxFor('viewer'), '4471')).counts).toEqual({ lots: 5, stated: 7, unstated: 2 });
	});
	it('build B-0412: HOLD with "2 of 6 lots"; its pack refuses', async () => {
		const v = await viewBuild(ctxFor('quality'), 'B-0412');
		expect([v.word, v.summary, v.packable]).toEqual(['HOLD', '2 of 6 lots', false]);
		await expect(buildPack(ctxFor('quality'), { build: 'B-0412' })).rejects.toMatchObject({ status: 409 });
	});
});

describe('demo session cannot write: every mutating endpoint returns 403', () => {
	const routes = import.meta.glob('/src/routes/api/**/+server.ts');
	const fileFor = (p: string) => `/src/routes${p.replace(/\{(\w+)\}/g, '[$1]')}/+server.ts`;
	const demoTargets = MUTATING.filter((c) => c.process !== 'MW.answer.receive');
	it('covers every mutating registry entry', () => expect(demoTargets.length).toBe(12));
	for (const cmd of demoTargets) {
		it(`${cmd.method} ${cmd.path} (${cmd.process})`, async () => {
			const file = fileFor(cmd.path!);
			expect(routes[file], `route file for ${cmd.path}`).toBeDefined();
			const mod: any = await routes[file]();
			const params = { id: 'LOT-2611-0142', doc: 'DOC-0143-COC', po: '4471', token: 't' };
			const url = new URL(`http://x${cmd.path!.replace(/\{(\w+)\}/g, (_, k) => (params as any)[k])}`);
			const request = new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ yes: true, name: 'k', po: '4471', csv: 'lot_id\n', as_of: '2027-01-01', action: 'accept' }) });
			const before = db.writes.length;
			const res: Response = await mod.POST({ locals: { ctx: ctxFor('demo') }, params, request, url });
			if (cmd.process === 'MW.mcp.serve') return; // read/check only by design
			expect(res.status, cmd.process).toBe(403);
			expect(db.writes.length).toBe(before);
		});
	}
});

describe('roles (BUILD.md "Who uses it")', () => {
	const writes = COMMANDS.filter((c) => c.writes && c.process !== 'MW.answer.receive');
	it('viewer and demo can write nothing', () => {
		for (const role of ['viewer', 'demo'] as const) for (const c of writes) expect(allowed(ctxFor(role), c.process), `${role} ${c.process}`).toBe(false);
	});
	it('receiver can mark a lot received and read the dock word, nothing that writes elsewhere', () => {
		const r = ctxFor('receiver');
		expect(allowed(r, 'MW.lot.receive')).toBe(true);
		expect(allowed(r, 'FE.lot.disposition')).toBe(true);
		expect(writes.filter((c) => allowed(r, c.process)).map((c) => c.process)).toEqual(['MW.lot.receive']);
	});
	it('buyer imports orders and lots and approves requests; cannot review readings, pack, or create keys', () => {
		const b = ctxFor('buyer');
		for (const p of ['MW.lot.import', 'MW.po.import', 'MW.request.approve']) expect(allowed(b, p)).toBe(true);
		for (const p of ['MW.extraction.review', 'MW.pack.build', 'MW.key.create', 'MW.build.import']) expect(allowed(b, p)).toBe(false);
	});
	it('quality reviews readings, approves requests, builds packs and builds; no keys', () => {
		const q = ctxFor('quality');
		for (const p of ['MW.extraction.review', 'MW.request.approve', 'MW.pack.build', 'MW.build.import']) expect(allowed(q, p)).toBe(true);
		expect(allowed(q, 'MW.key.create')).toBe(false);
	});
	it('admin can do everything including keys', () => {
		for (const c of writes) expect(allowed(ctxFor('admin'), c.process), c.process).toBe(true);
	});
	it('API keys read and check only: no approve, send, pack or key', () => {
		const k = ctxFor('agent', 'key');
		for (const p of ['MW.request.approve', 'MW.pack.build', 'MW.key.create', 'AI.request.draft', 'MW.lot.import', 'MW.extraction.review']) expect(allowed(k, p)).toBe(false);
		for (const c of MCP_TOOLS) expect(allowed(k, c.process), c.process).toBe(true);
	});
});

describe('MCP endpoint', () => {
	async function connect(ctx: Ctx) {
		const [a, b] = InMemoryTransport.createLinkedPair();
		await mcpServer(ctx).connect(a);
		const client = new Client({ name: 'test', version: '0' });
		await client.connect(b);
		return client;
	}
	it('lists the read/check tools from the registry and nothing that approves, sends, packs or creates keys', async () => {
		const client = await connect(ctxFor('agent', 'key'));
		const names = (await client.listTools()).tools.map((t) => t.name).sort();
		expect(names).toEqual(['activity_list', 'builds_list', 'builds_view', 'docs_extract', 'lots_disposition', 'lots_evaluate', 'lots_list', 'lots_trace', 'orders_trace', 'reviews_list', 'rules_list', 'rules_sweep']);
	});
	it('lots_list with a key for org B cannot read org A', async () => {
		const client = await connect(ctxFor('agent', 'key', B));
		const r: any = await client.callTool({ name: 'lots_list', arguments: {} });
		const data = JSON.parse(r.content[0].text);
		expect(data.lots.map((l: any) => l.lot_id)).toEqual(['LOT-B-0001']);
	});
});
