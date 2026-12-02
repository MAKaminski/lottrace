import { api } from '#lib/server/http';
import { listLots } from '#lib/server/services/lots';
export const GET = ({ locals, url }) => api(() => listLots(locals.ctx!, { state: url.searchParams.get('state') ?? undefined }));
