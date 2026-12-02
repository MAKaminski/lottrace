import { api } from '#lib/server/http';
import { shareLink } from '#lib/server/services/packs';
export const GET = ({ locals, params, url }) => api(() => shareLink(locals.ctx!, params.id, (url.searchParams.get('file') as 'pdf' | 'json' | 'xlsx') ?? 'pdf'));
