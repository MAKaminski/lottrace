// Local Postgres harness: stub auth schema + every migration, then act as a given user.
import pg from 'pg';
import { readFileSync, readdirSync } from 'node:fs';

export const PG = { host: process.env.PGHOST ?? '/tmp/lottrace-pg', port: Number(process.env.PGPORT ?? 54329), user: 'postgres' };

export async function freshDb(name: string) {
	const admin = new pg.Client({ ...PG, database: 'postgres' });
	await admin.connect();
	await admin.query(`drop database if exists ${name} with (force)`);
	await admin.query(`create database ${name}`);
	await admin.end();
	const c = new pg.Client({ ...PG, database: name });
	await c.connect();
	await c.query(readFileSync('tests/db/auth-stub.sql', 'utf8'));
	for (const f of readdirSync('supabase/migrations').sort()) await c.query(readFileSync(`supabase/migrations/${f}`, 'utf8'));
	return c;
}

/** Run fn inside a transaction as `authenticated` with auth.uid() = uid; always rolled back. */
export async function as<T>(c: pg.Client, uid: string, fn: (q: (sql: string, p?: unknown[]) => Promise<pg.QueryResult>) => Promise<T>): Promise<T> {
	await c.query('begin');
	try {
		await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
		await c.query('set local role authenticated');
		return await fn((sql, p) => c.query(sql, p as unknown[]));
	} finally {
		await c.query('rollback');
	}
}
