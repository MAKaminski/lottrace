import { listLots } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.lot.list — GET /api/lots
export const load = async ({ locals, url }) => {
	try {
		return { list: await listLots(locals.ctx!), filter: url.searchParams.get('state') ?? '' };
	} catch (e) {
		return pageError(e);
	}
};
