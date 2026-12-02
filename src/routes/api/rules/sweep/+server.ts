import { api } from '#lib/server/http';
import { sweep } from '#lib/server/services/lots';
export const POST = ({ locals, request, url }) => api(async () => {
	const b = await request.json().catch(() => ({}));
	return sweep(locals.ctx!, b.as_of ?? url.searchParams.get('as_of') ?? '2027-01-01');
});
