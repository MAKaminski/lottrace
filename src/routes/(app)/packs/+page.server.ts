import { listPacks } from '#lib/server/services/packs';
import { pageError } from '#lib/server/http';
// FE.lot.list — GET /api/packs
export const load = async ({ locals }) => {
	try {
		return { l: await listPacks(locals.ctx!) };
	} catch (e) {
		return pageError(e);
	}
};
