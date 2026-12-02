import { viewLot } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
import { allowed } from '#lib/server/guard';
// FE.lot.view — GET /api/lots/{id}
export const load = async ({ locals, params }) => {
	try {
		const ctx = locals.ctx!;
		return { v: await viewLot(ctx, params.id), can: { draft: allowed(ctx, 'AI.request.draft'), evaluate: allowed(ctx, 'MW.lot.evaluate') } };
	} catch (e) {
		return pageError(e);
	}
};
