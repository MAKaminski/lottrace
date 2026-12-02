import { listRequests } from '#lib/server/services/documents';
import { pageError } from '#lib/server/http';
import { allowed } from '#lib/server/guard';
// MW.request.approve acts on one of these rows via POST /api/requests/{id}/approve
export const load = async ({ locals, url }) => {
	try {
		const ctx = locals.ctx!;
		return { r: await listRequests(ctx, url.searchParams.get('id')), can: allowed(ctx, 'MW.request.approve') };
	} catch (e) {
		return pageError(e);
	}
};
