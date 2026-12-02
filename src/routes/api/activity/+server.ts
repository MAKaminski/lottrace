import { api } from '#lib/server/http';
import { listActivity } from '#lib/server/services/lots';
import { toCsv } from '#lib/domain/csv';
export const GET = async ({ locals, url }) => {
	if (url.searchParams.get('format') === 'csv') {
		const { activity } = await listActivity(locals.ctx!, { limit: 10000 });
		return new Response(toCsv(activity, ['at', 'actor_kind', 'actor_id', 'action', 'object_ref', 'ruleset_version', 'detail']), { headers: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="activity.csv"' } });
	}
	return api(() => listActivity(locals.ctx!));
};
