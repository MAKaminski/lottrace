import { listActivity } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.activity.list — GET /api/activity
export const load = async ({ locals, url }) => {
	try {
		const { activity } = await listActivity(locals.ctx!);
		const actor = url.searchParams.get('actor') ?? '';
		return { all: activity.length, actor, rows: actor ? activity.filter((a) => a.actor_kind === actor) : activity };
	} catch (e) {
		return pageError(e);
	}
};
