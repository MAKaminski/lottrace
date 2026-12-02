import { api } from '#lib/server/http';
import { listBuilds } from '#lib/server/services/lots';
export const GET = ({ locals }) => api(() => listBuilds(locals.ctx!));
