import { api } from '#lib/server/http';
import { listReviews } from '#lib/server/services/lots';
export const GET = ({ locals }) => api(() => listReviews(locals.ctx!));
