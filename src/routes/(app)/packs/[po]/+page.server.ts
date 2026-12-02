import { previewPack } from '#lib/server/services/packs';
import { pageError } from '#lib/server/http';
// FE.lot.list — pack preview for one purchase order (build via POST /api/packs)
export const load = async ({ locals, params }) => {
	try {
		const ctx = locals.ctx!;
		return { p: await previewPack(ctx, params.po), canBuild: ctx.isDemo || ctx.role === 'admin' || ctx.role === 'quality' };
	} catch (e) {
		return pageError(e);
	}
};
