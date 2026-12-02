import { api } from '#lib/server/http';
import { listRules } from '#lib/server/services/lots';
export const GET = ({ locals }) => api(() => listRules(locals.ctx!));
