import { api } from '#lib/server/http';
import { extractDoc } from '#lib/server/services/docs';
export const POST = ({ locals, params }) => api(() => extractDoc(locals.ctx!, params.doc));
