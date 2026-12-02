import { listBuilds } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.build.list — GET /api/builds
export const load = async ({ locals }) => {
	try {
		return { l: await listBuilds(locals.ctx!) };
	} catch (e) {
		return pageError(e);
	}
};
