import { RULESET } from '../domain/rules';
// The one shared helper for data access. Every query is pinned to ctx.orgId — required when the
// client is the service role (API keys, answer links), and a second fence under RLS for sessions.
import type { Ctx } from './ctx';
import { fail } from './http';

type Res<T> = { data: T | null; error: { message: string; code?: string } | null; count?: number | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function must<T = any>(r: Res<T>, what: string): T {
	if (r.error) {
		if (r.error.code === '42501') fail(403, `Not allowed: ${what}`);
		fail(500, `${what}: ${r.error.message}`);
	}
	return r.data as T;
}

export class Repo {
	constructor(private ctx: Ctx) {}
	get org() { return this.ctx.orgId; }
	// Rows are typed at the call site; the builder is untyped (no generated DB types).
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	sel(table: string, cols = '*', opts?: { count?: 'exact'; head?: boolean }): any {
		return this.ctx.db.from(table).select(cols, opts).eq('org_id', this.ctx.orgId);
	}
	ins(table: string, rows: Record<string, unknown> | Record<string, unknown>[]): any {
		const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({ ...r, org_id: this.ctx.orgId }));
		return this.ctx.db.from(table).insert(list);
	}
	upsert(table: string, rows: Record<string, unknown>[], onConflict: string): any {
		return this.ctx.db.from(table).upsert(rows.map((r) => ({ ...r, org_id: this.ctx.orgId })), { onConflict });
	}
	upd(table: string, patch: Record<string, unknown>): any {
		const { org_id: _ignored, ...p } = patch;
		return this.ctx.db.from(table).update(p).eq('org_id', this.ctx.orgId);
	}
	del(table: string): any {
		return this.ctx.db.from(table).delete().eq('org_id', this.ctx.orgId);
	}
	/** Rules are global (no org_id). Only the current rule set; older sets stay for the audit trail. */
	rules(): any {
		return this.ctx.db.from('rule').select('*').eq('ruleset_version', RULESET).order('rule_id');
	}
	/** Append-only activity row; one per state transition. */
	async log(action: string, object_ref: string, opts: { actor_kind?: 'agent' | 'rules' | 'person' | 'supplier' | 'system'; ruleset_version?: string; detail?: string } = {}) {
		const actor_kind = opts.actor_kind ?? (this.ctx.kind === 'supplier' ? 'supplier' : this.ctx.kind === 'key' ? 'system' : 'person');
		must(await this.ins('activity', { actor_kind, actor_id: actor_kind === 'person' || actor_kind === 'system' ? this.ctx.actorLabel : null, action, object_ref, ruleset_version: opts.ruleset_version ?? null, detail: opts.detail ?? null }), 'activity');
	}
}
