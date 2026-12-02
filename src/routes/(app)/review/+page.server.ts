import { reviewQueue } from '#lib/server/services/documents';
import { pageError } from '#lib/server/http';
import { allowed } from '#lib/server/guard';
// FE.review.list — GET /api/reviews (plus the page text of the selected reading)
export const load = async ({ locals, url }) => {
	try {
		const ctx = locals.ctx!;
		return { q: await reviewQueue(ctx, url.searchParams.get('id')), can: allowed(ctx, 'MW.extraction.review') };
	} catch (e) {
		return pageError(e);
	}
};
