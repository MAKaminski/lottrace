import { listLots } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
import { allowed } from '#lib/server/guard';
import { CUI_TICK } from '#lib/server/services/docs';
// Uploads go to POST /api/lots/import, /api/docs (+ /extract), /api/orders/import, /api/builds/import.
export const load = async ({ locals, url }) => {
	try {
		const ctx = locals.ctx!;
		const { lots } = await listLots(ctx);
		return {
			lotIds: lots.map((l) => l.lot_id), lot: url.searchParams.get('lot') ?? '', cuiTick: CUI_TICK,
			can: { lots: allowed(ctx, 'MW.lot.import'), docs: allowed(ctx, 'MW.doc.add') && allowed(ctx, 'AI.origin.extract'), orders: allowed(ctx, 'MW.po.import'), builds: allowed(ctx, 'MW.build.import') }
		};
	} catch (e) {
		return pageError(e);
	}
};
