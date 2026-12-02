import { api } from '#lib/server/http';
import { receiveLot } from '#lib/server/services/lots';
export const POST = ({ locals, params, request }) => api(async () => {
	const b = await request.json().catch(() => ({}));
	return receiveLot(locals.ctx!, params.id, b.on ?? new Date().toISOString().slice(0, 10));
});
