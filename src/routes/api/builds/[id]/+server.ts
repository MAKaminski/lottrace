import { api } from '#lib/server/http';
import { viewBuild } from '#lib/server/services/lots';
export const GET = ({ locals, params }) => api(() => viewBuild(locals.ctx!, params.id));
