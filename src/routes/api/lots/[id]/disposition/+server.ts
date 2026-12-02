import { api } from '#lib/server/http';
import { disposition } from '#lib/server/services/lots';
export const GET = ({ locals, params, url }) => api(() => disposition(locals.ctx!, params.id, url.searchParams.get('as_of') ?? undefined));
