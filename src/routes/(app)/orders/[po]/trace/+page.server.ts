import { orderTrace } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.order.trace — GET /api/orders/{po}/trace
export const load = async ({ locals, params }) => {
	try {
		return { trace: await orderTrace(locals.ctx!, params.po) };
	} catch (e) {
		return pageError(e);
	}
};
