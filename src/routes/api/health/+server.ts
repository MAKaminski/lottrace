// IN.health.ping: a daily Vercel cron (vercel.json) and uptime checks call this. It reads the rule table,
// which touches the database, so the Supabase project never counts as idle and the demo stays awake.
// Public, read-only, returns no customer data. 200 ok · 503 database unreachable.
import { json } from '@sveltejs/kit';
import { adminClient } from '#lib/server/supabase';
import { RULESET } from '#lib/domain/rules';

export async function GET() {
	const t0 = Date.now();
	const { count, error } = await adminClient().from('rule').select('rule_id', { count: 'exact', head: true }).eq('ruleset_version', RULESET);
	if (error) return json({ ok: false, db: false, error: error.message }, { status: 503 });
	return json({ ok: true, db: true, ruleset: RULESET, rules: count, ms: Date.now() - t0 }, { headers: { 'cache-control': 'no-store' } });
}
