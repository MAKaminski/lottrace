// Read-only services for the public website (no account): the home page sample and the supplier answer page.
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { Repo } from '../repo';
import { adminClient } from '../supabase';
import { listLots } from './lots';
import { answerContext } from './docs';

/** Public home page: the demo org's lot summary, read with the service role through Repo. FE.lot.list. */
export async function publicSample() {
	const db = adminClient();
	const { data, error } = await db.from('org').select('id, name').eq('is_demo', true).limit(1).maybeSingle();
	if (error) throw new Error(error.message);
	if (!data) throw new Error('No demo organization');
	const ctx: Ctx = { kind: 'key', orgId: data.id, orgName: data.name, isDemo: true, role: 'agent', userId: null, actorLabel: 'public', db };
	const l = await listLots(ctx);
	return {
		lots: l.lots.map((x) => ({ lot_id: x.lot_id, material: x.material, supplier: x.supplier, origin_country: x.origin_country, state: x.state })),
		counts: { compliant: l.counts.compliant ?? 0, needs_evidence: l.counts.needs_evidence ?? 0, blocked: l.counts.blocked ?? 0 }
	};
}

/** Supplier answer page: the request text, lot and part. MW.answer.receive (token is the only key). Throws AppError 410 when the link is dead. */
export async function answerView(token: string) {
	const { ctx, request } = await answerContext(token);
	authorize(ctx, 'MW.answer.receive');
	const repo = new Repo(ctx);
	const lot = (await repo.sel('lot', 'lot_id, part_no').eq('lot_id', request.lot_id).maybeSingle()).data as { lot_id: string; part_no: string } | null;
	const part = lot ? ((await repo.sel('part', 'part_no, description').eq('part_no', lot.part_no).maybeSingle()).data as { description: string } | null) : null;
	return {
		body: String(request.body ?? ''),
		lot_id: request.lot_id as string,
		part_no: lot?.part_no ?? null,
		part: part?.description || null,
		org: ctx.orgName
	};
}
