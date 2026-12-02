import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { as, freshDb } from './db';

const A = '0000000a-0000-4000-8000-000000000000', B = '0000000b-0000-4000-8000-000000000000';
const ROLES = ['admin', 'quality', 'buyer', 'receiver', 'viewer', 'demo'] as const;
const uid = (org: 'a' | 'b', role: string) => `${org === 'a' ? 'aaaaaaaa' : 'bbbbbbbb'}-0000-4000-8000-${String(ROLES.indexOf(role as never) + 1).padStart(12, '0')}`;
let c: pg.Client;

beforeAll(async () => {
	c = await freshDb('lottrace_rls');
	await c.query(`insert into org (id, name, is_demo) values ($1, 'Org A', true), ($2, 'Org B', false)`, [A, B]);
	for (const [org, id] of [['a', A], ['b', B]] as const) {
		for (const role of ROLES) {
			await c.query(`insert into auth.users (id) values ($1)`, [uid(org, role)]);
			await c.query(`insert into member (user_id, org_id, role) values ($1, $2, $3)`, [uid(org, role), id, role]);
		}
		await c.query(`insert into supplier (id, org_id, name) values ('S1', $1, 'Supplier ${org}')`, [id]);
		await c.query(`insert into part (part_no, org_id) values ('P1', $1)`, [id]);
		await c.query(`insert into lot (lot_id, org_id, part_no, supplier_id, material_class, quantity, po_number) values ('L1', $1, 'P1', 'S1', 'other', 10, 'PO-${org}')`, [id]);
		await c.query(`insert into activity (org_id, actor_kind, action, object_ref) values ($1, 'system', 'seed', 'L1')`, [id]);
	}
});
afterAll(async () => { await c?.end(); });

const tables = ['org', 'member', 'supplier', 'part', 'lot', 'origin_doc', 'extraction', 'finding', 'request', 'evidence_pack', 'pack_lot', 'site', 'lot_step', 'api_key', 'build', 'build_lot', 'activity'];

describe('isolation: org A never sees org B rows', () => {
	for (const role of ROLES) {
		it(`${role} in A`, async () => {
			await as(c, uid('a', role), async (q) => {
				for (const t of tables) {
					const col = t === 'org' ? 'id' : 'org_id';
					const r = await q(`select count(*)::int n from ${t} where ${col} = $1`, [B]);
					expect(r.rows[0].n, `${role} reads ${t} of org B`).toBe(0);
				}
				expect((await q(`select po_number from lot`)).rows).toEqual([{ po_number: 'PO-a' }]);
			});
		});
	}
	it('every table has RLS forced', async () => {
		const r = await c.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not (relrowsecurity and relforcerowsecurity)`);
		expect(r.rows).toEqual([]);
	});
});

async function tryWrite(org: 'a' | 'b', role: string, sql: string, p: unknown[] = []) {
	return as(c, uid(org, role), async (q) => {
		try {
			const r = await q(sql, p);
			return (r.rowCount ?? 0) > 0 ? 'ok' : 'none';
		} catch {
			return 'denied';
		}
	});
}

// One row per line of the roles table (BUILD.md "Who uses it").
const WRITES: { what: string; sql: string; allowed: string[] }[] = [
	{ what: 'import a lot', sql: `insert into lot (lot_id, org_id, part_no, supplier_id, material_class, quantity, po_number) values ('L2', app.org(), 'P1', 'S1', 'other', 1, 'X')`, allowed: ['admin', 'buyer'] },
	{ what: 'review a reading (extraction)', sql: `insert into origin_doc (doc_ref, org_id, filename, storage_path, sha256) values ('D1', app.org(), 'f.pdf', 'p', 'h')`, allowed: ['admin', 'quality', 'buyer'] },
	{ what: 'draft / approve a request', sql: `insert into request (org_id, lot_id, supplier_id, asks_for, body) values (app.org(), 'L1', 'S1', 'x', 'y')`, allowed: ['admin', 'quality', 'buyer'] },
	{ what: 'build a build', sql: `insert into build (org_id, build_no, part_no, quantity, customer_order, delivered_on) values (app.org(), 'B1', 'P1', 1, 'SO', '2027-01-20')`, allowed: ['admin', 'quality'] },
	{ what: 'build a pack', sql: `insert into evidence_pack (org_id, po_number, pdf_path, json_path, xlsx_path, ruleset_version) values (app.org(), 'PO-a', 'a', 'b', 'c', 'v')`, allowed: ['admin', 'quality'] },
	{ what: 'create an API key', sql: `insert into api_key (org_id, name, key_hash) values (app.org(), 'k', md5(random()::text))`, allowed: ['admin'] },
	{ what: 'change the team', sql: `update member set role = role where org_id = app.org()`, allowed: ['admin'] },
	{ what: 'mark a lot received', sql: `update lot set received_on = '2026-12-02' where lot_id = 'L1'`, allowed: ['admin', 'quality', 'buyer', 'receiver'] },
	{ what: 'write activity', sql: `insert into activity (org_id, actor_kind, action, object_ref) values (app.org(), 'person', 'x', 'L1')`, allowed: ['admin', 'quality', 'buyer', 'receiver'] }
];

describe('roles table', () => {
	for (const w of WRITES) {
		for (const role of ROLES) {
			const expected = w.allowed.includes(role) ? 'ok' : 'blocked';
			it(`${role}: ${w.what} → ${expected}`, async () => {
				const r = await tryWrite('a', role, w.sql);
				expect(r === 'ok' ? 'ok' : 'blocked').toBe(expected);
			});
		}
	}
	it('a receiver cannot change anything but received_on', async () => {
		expect(await tryWrite('a', 'receiver', `update lot set state = 'compliant' where lot_id = 'L1'`)).toBe('denied');
		expect(await tryWrite('a', 'receiver', `update lot set quantity = 99 where lot_id = 'L1'`)).toBe('denied');
	});
	it('nobody writes into another org', async () => {
		expect(await tryWrite('a', 'admin', `insert into supplier (id, org_id, name) values ('S9', $1, 'x')`, [B])).toBe('denied');
		expect(await tryWrite('a', 'admin', `update lot set received_on = '2026-12-02' where org_id = $1`, [B])).toBe('none');
	});
	it('activity is append-only, even for admin and the owner', async () => {
		expect(await tryWrite('a', 'admin', `delete from activity`)).toBe('denied');
		await expect(c.query(`update activity set action = 'x'`)).rejects.toThrow(/append-only/);
	});
	it('rules are global and read-only', async () => {
		await as(c, uid('a', 'demo'), async (q) => expect((await q(`select count(*)::int n from rule`)).rows[0].n).toBe(4));
		expect(await tryWrite('a', 'admin', `update rule set status = 'pending'`)).not.toBe('ok');
	});
});
