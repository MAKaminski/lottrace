// pnpm seed — loads fixtures/sample into the "Acme Motors" demo org over the Supabase REST API.
// Needs PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_USER_EMAIL, DEMO_USER_PASSWORD.
// Idempotent: upserts by key; storage uploads use upsert. Progress to stderr, summary JSON to stdout.
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadSample } from '../tests/sample-loader';
import { check, RULESET } from '../src/lib/domain/rules';
import { readingsFor } from '../src/lib/domain/sample';
import { ASK_R2, ASK_R3 } from '../src/lib/domain/rules';
import { DEMO_API_KEY } from '../src/lib/api/demo-key';

const env = (k: string) => {
	const v = process.env[k];
	if (!v) { console.error(`missing ${k}`); process.exit(1); }
	return v;
};
const db = createClient(env('PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const log = (m: string) => console.error(`seed: ${m}`);

async function up(table: string, rows: object[], onConflict: string) {
	if (!rows.length) return;
	const { error } = await db.from(table).upsert(rows, { onConflict });
	if (error) throw new Error(`${table}: ${error.message}`);
	log(`${table} ${rows.length}`);
}

async function main() {
	const s = await loadSample();
	const org = s.org.id;

	// Demo user (read-only via member.role = demo).
	const email = env('DEMO_USER_EMAIL'), password = env('DEMO_USER_PASSWORD');
	const list = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
	if (list.error) throw list.error;
	let demo = list.data.users.find((u) => u.email === email);
	if (!demo) {
		const r = await db.auth.admin.createUser({ email, password, email_confirm: true });
		if (r.error) throw r.error;
		demo = r.data.user;
	} else {
		const r = await db.auth.admin.updateUserById(demo.id, { password });
		if (r.error) throw r.error;
	}
	log(`demo user ${demo.id}`);

	await up('org', [{ id: org, name: s.org.name, is_demo: true }], 'id');
	await up('member', [{ user_id: demo.id, org_id: org, role: 'demo' }], 'user_id');
	// Public read-only API key for the docs page (src/lib/api/demo-key.ts). Upsert on its hash.
	await up('api_key', [{ id: 'demo-public', org_id: org, name: 'Public demo key (read-only)', key_hash: createHash('sha256').update(DEMO_API_KEY).digest('hex') }], 'org_id,id');
	await up('supplier', s.suppliers.map((x) => ({ ...x, org_id: org })), 'org_id,id');
	await up('part', s.parts.map((p) => ({ ...p, org_id: org })), 'org_id,part_no');

	// Lot state comes from the rules, never typed in.
	const evals = new Map(s.lots.map((l) => [l.lot_id, check(l, readingsFor(s, l.lot_id))]));
	await up('lot', s.lots.map((l) => {
		const r = evals.get(l.lot_id)!;
		const origin = r.evidence.find((e) => e.origin_country)?.origin_country ?? null;
		return { lot_id: l.lot_id, org_id: org, part_no: l.part_no, supplier_id: l.supplier_id, material_class: l.material_class, quantity: l.quantity, po_number: l.po_number, origin_country: origin, state: r.state, delivered_on: l.delivered_on, received_on: null };
	}), 'org_id,lot_id');

	// Documents to Storage, then origin_doc rows.
	const docRows: Record<string, unknown>[] = [];
	for (const d of s.docs) {
		const bytes = readFileSync(`fixtures/sample/${d.filename}`);
		const path = `${org}/${d.doc_ref}.pdf`;
		const { error } = await db.storage.from('docs').upload(path, bytes, { contentType: 'application/pdf', upsert: true });
		if (error) throw new Error(`storage ${d.filename}: ${error.message}`);
		docRows.push({ doc_ref: d.doc_ref, org_id: org, lot_id: d.lot_id, filename: d.filename, storage_path: path, sha256: createHash('sha256').update(bytes).digest('hex'), kind: d.kind, uploaded_at: '2026-11-20T14:00:00Z' });
	}
	await up('origin_doc', docRows, 'org_id,doc_ref');

	await up('extraction', s.extractions.map((e) => ({
		id: e.id, org_id: org, doc_ref: e.doc_ref, origin_country: e.reading.origin_country, step_certified: e.reading.step_certified ?? null,
		upstream_stated: e.reading.upstream_stated, scope: e.reading.scope, clause_named: e.reading.clause_named ?? null,
		hedge_words: e.reading.hedge_words ?? [], signed: e.reading.signed, dated: e.reading.dated, confidence: e.reading.confidence,
		evidence_span: e.reading.evidence_span, page: e.reading.page ?? null, prompt_version: 'seed', status: e.status,
		scanned: false, reviewed_by: e.confirmed_by_person ? demo!.id : null, reviewed_at: e.confirmed_by_person ? '2026-11-26T15:10:00Z' : null
	})), 'org_id,id');

	await db.from('finding').delete().eq('org_id', org);
	await up('finding', [...evals.entries()].flatMap(([lot_id, r]) => r.findings.map((f, i) => ({
		id: `${lot_id}-${f.rule}`, org_id: org, lot_id, rule_id: f.rule, ruleset_version: RULESET, result: f.result, detail: f.detail
	}))), 'org_id,id');

	await up('site', s.sites.map((x) => ({ ...x, org_id: org })), 'org_id,id');
	await up('lot_step', s.lotSteps.map((x) => ({ ...x, org_id: org, place: null })), 'org_id,id');
	await up('build', s.builds.map(({ description, ...b }) => ({ ...b, org_id: org })), 'org_id,id');
	await up('build_lot', s.buildLots.map((b) => ({ ...b, org_id: org })), 'org_id,build_id,lot_id');

	// Requests (EXPECTED.md seed state): drafts for 0142 and 0143; 0170 sent 2026-11-24.
	const sup = (lot: string) => s.lots.find((l) => l.lot_id === lot)!;
	const BODIES: Record<string, { subject: string; body: string }> = {
		'LOT-2611-0143': { subject: 'Origin statement needed for lot 0143 (PO 4471)', body: 'Hello,\n\nFor MAG-N42-RING-08, lot 0143, your certificate states the magnets were sintered and magnetized in Malaysia. From January 1, 2027 our customer also needs the countries where the neodymium, iron and boron were mined, refined and separated.\n\nCould you send a signed statement naming those countries for this lot?\n\nThank you,\nAcme Motors receiving quality' },
		'LOT-2611-0142': { subject: 'Lot-specific origin certificate for lot 0142 (PO 4471)', body: 'Hello,\n\nThank you for your DFARS letter of 14 March 2025. For MAG-N48SH-ARC-12, lot 0142, we need a signed, dated certificate that names this lot or part number and states the country of origin. From January 1, 2027 our customer also needs the countries where the material was mined, refined and separated.\n\nCould you send that for this lot?\n\nThank you,\nAcme Motors receiving quality' },
		'LOT-2611-0170': { subject: 'Lot-specific origin certificate for lot 0170 (PO 4480)', body: 'Hello,\n\nYour 2023 statement covers your SmCo product line in general. For MAG-SMCO-DISC-06, lot 0170, we need a signed, dated certificate that names this lot or part number, states the country of origin, and names the countries where the material was mined, refined, separated and melted.\n\nCould you send that for this lot?\n\nThank you,\nAcme Motors receiving quality' }
	};
	const req = (id: string, lot: string, asks: string[], state: string, sent?: string) => {
		const l = sup(lot);
		const b = BODIES[lot];
		return { id, org_id: org, lot_id: lot, supplier_id: l.supplier_id, asks_for: asks.join('; '), body: `Subject: ${b.subject}\n\n${b.body}`, state, sent_at: sent ?? null, created_at: '2026-11-20T14:04:00Z' };
	};
	await up('request', [
		req('REQ-0142', 'LOT-2611-0142', [ASK_R2, ASK_R3], 'draft'),
		req('REQ-0143', 'LOT-2611-0143', [ASK_R3], 'draft'),
		req('REQ-0170', 'LOT-2611-0170', [ASK_R2, ASK_R3], 'sent', '2026-11-24T15:00:00Z')
	], 'org_id,id');

	// Activity is append-only: write the seed history once.
	const { count } = await db.from('activity').select('*', { count: 'exact', head: true }).eq('org_id', org);
	if (!count) {
		const rows: object[] = [];
		const at = (d: string) => `2026-11-${d}Z`;
		rows.push({ org_id: org, at: at('20T13:58:00'), actor_kind: 'person', actor_id: 'sample user', action: 'imported lots', object_ref: 'nov-lots.csv' });
		for (const d of s.docs) rows.push({ org_id: org, at: at('20T14:00:00'), actor_kind: 'person', actor_id: 'sample user', action: 'uploaded document', object_ref: d.doc_ref });
		for (const e of s.extractions) rows.push({ org_id: org, at: at('20T14:02:00'), actor_kind: 'agent', action: `read document (${e.status})`, object_ref: e.doc_ref });
		for (const [lot_id, r] of evals) rows.push({ org_id: org, at: at('20T14:03:00'), actor_kind: 'rules', action: `evaluated: ${r.state}`, object_ref: lot_id, ruleset_version: RULESET });
		rows.push({ org_id: org, at: at('20T14:04:00'), actor_kind: 'agent', action: 'drafted request', object_ref: 'REQ-0142' });
		rows.push({ org_id: org, at: at('20T14:04:00'), actor_kind: 'agent', action: 'drafted request', object_ref: 'REQ-0143' });
		rows.push({ org_id: org, at: at('24T15:00:00'), actor_kind: 'person', actor_id: 'sample user', action: 'marked request sent', object_ref: 'REQ-0170' });
		rows.push({ org_id: org, at: at('26T15:10:00'), actor_kind: 'person', actor_id: 'J. Ortiz', action: 'accepted reading (TW)', object_ref: 'DOC-0163-COC' });
		const { error } = await db.from('activity').insert(rows);
		if (error) throw new Error(`activity: ${error.message}`);
		log(`activity ${rows.length}`);
	}
	console.log(JSON.stringify({ ok: true, org, lots: s.lots.length, states: Object.fromEntries([...evals].map(([k, v]) => [k, v.state])) }));
}

main().catch((e) => { console.error(`seed failed: ${e.message ?? e}`); process.exit(2); });
