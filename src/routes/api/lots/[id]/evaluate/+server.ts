import { api } from '#lib/server/http';
import { evaluateAll, evaluateLot } from '#lib/server/services/lots';
export const POST = ({ locals, params }) => api(async () => (params.id === 'all' ? evaluateAll(locals.ctx!) : (({ result, ...r }) => ({ ...r, findings: result?.findings ?? [] }))(await evaluateLot(locals.ctx!, params.id))));
