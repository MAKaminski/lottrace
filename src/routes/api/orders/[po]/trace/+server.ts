import { api } from '#lib/server/http';
import { orderTrace } from '#lib/server/services/lots';
export const GET = ({ locals, params }) => api(() => orderTrace(locals.ctx!, params.po));
