import { viewBuild } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.build.view — GET /api/builds/{id}
export const load = async ({ locals, params }) => {
	try {
		const ctx = locals.ctx!;
		return { v: await viewBuild(ctx, params.id), canPack: ctx.isDemo || ctx.role === 'admin' || ctx.role === 'quality' };
	} catch (e) {
		return pageError(e);
	}
};
