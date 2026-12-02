import { api } from '#lib/server/http';
import { viewLot } from '#lib/server/services/lots';
export const GET = ({ locals, params }) => api(() => viewLot(locals.ctx!, params.id));
