// In-memory stand-in for the subset of the supabase-js query builder the services use.
// It does NOT enforce RLS (like the service role); tests use it to prove that Repo scopes every query.
type Row = Record<string, any>;
type Filter = (r: Row) => boolean;

class Query implements PromiseLike<{ data: any; error: any; count?: number | null }> {
	private filters: Filter[] = [];
	private orderBy: { col: string; asc: boolean }[] = [];
	private lim: number | null = null;
	private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
	private payload: Row[] = [];
	private patch: Row = {};
	private onConflict: string[] = [];
	private head = false;
	private countMode = false;
	private single: 'maybe' | null = null;
	private returning = false;
	constructor(private db: FakeDb, private table: string) {}
	select(_cols = '*', opts?: { count?: string; head?: boolean }) {
		if (this.op !== 'select') this.returning = true;
		this.head = !!opts?.head;
		this.countMode = opts?.count === 'exact';
		return this;
	}
	insert(rows: Row[] | Row) { this.op = 'insert'; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
	upsert(rows: Row[], o?: { onConflict?: string }) { this.op = 'upsert'; this.payload = rows; this.onConflict = (o?.onConflict ?? 'id').split(','); return this; }
	update(p: Row) { this.op = 'update'; this.patch = p; return this; }
	delete() { this.op = 'delete'; return this; }
	eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
	neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
	is(c: string, v: any) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
	in(c: string, vs: any[]) { this.filters.push((r) => vs.includes(r[c])); return this; }
	or(expr: string) {
		const parts = expr.split(/,(?![^(]*\))/).map((p) => {
			const [c, op, ...rest] = p.split('.');
			const v = rest.join('.');
			if (op === 'eq') return (r: Row) => String(r[c]) === v;
			if (op === 'in') { const list = v.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, '')); return (r: Row) => list.includes(String(r[c])); }
			return () => false;
		});
		this.filters.push((r) => parts.some((f) => f(r)));
		return this;
	}
	order(col: string, o?: { ascending?: boolean }) { this.orderBy.push({ col, asc: o?.ascending !== false }); return this; }
	limit(n: number) { this.lim = n; return this; }
	maybeSingle() { this.single = 'maybe'; return this; }
	private rows(): Row[] { return (this.db.tables[this.table] ??= []); }
	private exec() {
		const all = this.rows();
		const match = (r: Row) => this.filters.every((f) => f(r));
		if (this.op === 'insert' || this.op === 'upsert') {
			for (const p of this.payload) {
				const row: Row = { id: p.id ?? `${this.table}-${++this.db.seq}`, created_at: new Date(Date.now() + this.db.seq).toISOString(), ...p };
				if (this.table === 'activity') row.at ??= new Date(Date.now() + this.db.seq).toISOString();
				const i = this.op === 'upsert' ? all.findIndex((r) => this.onConflict.every((k) => r[k] === row[k])) : -1;
				if (i >= 0) all[i] = { ...all[i], ...row }; else all.push(row);
			}
			this.db.writes.push({ table: this.table, op: this.op, rows: this.payload });
			return { data: this.returning ? this.payload : null, error: null };
		}
		if (this.op === 'update') {
			const hit = all.filter(match);
			for (const r of hit) Object.assign(r, this.patch);
			this.db.writes.push({ table: this.table, op: 'update', rows: hit });
			return { data: this.returning ? hit : null, error: null };
		}
		if (this.op === 'delete') {
			const keep = all.filter((r) => !match(r));
			this.db.tables[this.table] = keep;
			return { data: null, error: null };
		}
		let out = all.filter(match);
		for (const o of [...this.orderBy].reverse()) out = [...out].sort((a, b) => (a[o.col] > b[o.col] ? 1 : a[o.col] < b[o.col] ? -1 : 0) * (o.asc ? 1 : -1));
		if (this.lim !== null) out = out.slice(0, this.lim);
		this.db.reads.push({ table: this.table, filters: this.filters.length });
		if (this.single) return { data: out[0] ?? null, error: null };
		return { data: this.head ? null : out.map((r) => ({ ...r })), error: null, count: this.countMode ? out.length : null };
	}
	then<T1 = any, T2 = never>(ok?: ((v: any) => T1 | PromiseLike<T1>) | null, bad?: ((e: any) => T2 | PromiseLike<T2>) | null) {
		return Promise.resolve(this.exec()).then(ok, bad);
	}
}

export class FakeDb {
	tables: Record<string, Row[]> = {};
	reads: { table: string; filters: number }[] = [];
	writes: { table: string; op: string; rows: Row[] }[] = [];
	seq = 0;
	from(table: string) { return new Query(this, table); }
	storage = { from: () => ({ upload: async () => ({ error: null }), download: async () => ({ data: null, error: { message: 'no storage in tests' } }), createSignedUrl: async (p: string) => ({ data: { signedUrl: `https://signed.example/${p}` }, error: null }) }) };
}
