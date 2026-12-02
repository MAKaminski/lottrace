import { api } from '#lib/server/http';
import { approveRequest } from '#lib/server/services/docs';
export const POST = ({ locals, params, request, url }) => api(async () => {
	const b = await request.json().catch(() => ({}));
	return approveRequest(locals.ctx!, params.id, { yes: b.yes === true, markSent: b.mark_sent === true, appUrl: url.origin });
});
