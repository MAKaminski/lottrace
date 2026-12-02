import { api } from '#lib/server/http';
import { csvBody } from '#lib/server/body';
import { importOrders } from '#lib/server/services/lots';
import { draftRequest } from '#lib/server/services/docs';
import { authorize } from '#lib/server/guard';
// MW.po.import marks lines needing origin proof, then AI.request.draft so the request can go out with the order.
export const POST = ({ locals, request, url }) => api(async () => {
	const b = await csvBody(request, url);
	const r = await importOrders(locals.ctx!, b.csv, b.dryRun);
	if (r.dry_run || !('needs_origin_proof' in r)) return r;
	authorize(locals.ctx!, 'AI.request.draft');
	const drafted: string[] = [];
	for (const lot of r.needs_origin_proof ?? []) {
		try { drafted.push((await draftRequest(locals.ctx!, lot)).id); } catch { /* lot not yet needs_evidence: nothing to ask */ }
	}
	return { ...r, drafted };
});
