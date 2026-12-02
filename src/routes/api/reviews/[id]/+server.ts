import { api } from '#lib/server/http';
import { reviewExtraction } from '#lib/server/services/lots';
export const POST = ({ locals, params, request }) => api(async () => reviewExtraction(locals.ctx!, params.id, await request.json().catch(() => ({}))));
