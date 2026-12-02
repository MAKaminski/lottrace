import { api } from '#lib/server/http';
import { draftRequest } from '#lib/server/services/docs';
export const POST = ({ locals, params }) => api(() => draftRequest(locals.ctx!, params.id));
