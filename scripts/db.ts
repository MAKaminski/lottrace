// pnpm db:status  — migrations in supabase/migrations vs. those recorded in the project's history.
// pnpm db:migrate — applies only pending files, in order, through the Supabase Management API
//                   (POST /v1/projects/{ref}/database/migrations), which records each one in
//                   supabase_migrations.schema_migrations: the same history the CLI and dashboard show.
// Never hand-run schema SQL: add a new numbered file in supabase/migrations and run pnpm db:migrate.
// Env: SUPABASE_PROJECT_REF; SUPABASE_ACCESS_TOKEN (personal access token). In the build container the
// network proxy injects the token, so a placeholder is sent. Exit 0 ok · 1 user error · 2 upstream error.
import { readdirSync, readFileSync } from 'node:fs';

const REF = process.env.SUPABASE_PROJECT_REF;
if (!REF) { console.error('set SUPABASE_PROJECT_REF'); process.exit(1); }
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN ?? 'injected-by-proxy';
const API = `https://api.supabase.com/v1/projects/${REF}`;

async function api(path: string, init: RequestInit = {}) {
	const res = await fetch(API + path, { ...init, headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', ...(init.headers ?? {}) } });
	const text = await res.text();
	if (!res.ok) { console.error(`${init.method ?? 'GET'} ${path}: ${res.status} ${text.slice(0, 500)}`); process.exit(res.status === 401 || res.status === 403 ? 1 : 2); }
	return text ? JSON.parse(text) : null;
}

const files = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
const stem = (f: string) => f.replace(/\.sql$/, '');
const nameOf = (f: string) => stem(f).replace(/^\d+_/, ''); // the API stores version + name separately

const applied: { version: string; name?: string }[] = (await api('/database/migrations')) ?? [];
const done = (f: string) => applied.some((a) => a.name === nameOf(f) || a.name === stem(f) || stem(f).startsWith(a.version));
const pending = files.filter((f) => !done(f));

if (process.argv[2] === 'status') {
	console.log(JSON.stringify({ project: REF, applied, pending: pending.map(stem) }, null, 2));
	process.exit(0);
}
if (process.argv[2] === 'migrate') {
	if (!pending.length) { console.error('db: up to date'); process.exit(0); }
	for (const f of pending) {
		console.error(`db: applying ${f}`);
		await api('/database/migrations', { method: 'POST', body: JSON.stringify({ name: nameOf(f), query: readFileSync(`supabase/migrations/${f}`, 'utf8') }) });
	}
	const after = await api('/database/migrations');
	console.log(JSON.stringify({ project: REF, applied: after }, null, 2));
	process.exit(0);
}
console.error('usage: tsx scripts/db.ts status|migrate');
process.exit(1);
