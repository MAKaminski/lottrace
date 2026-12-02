import { listRules } from '#lib/server/services/lots';
import { pageError } from '#lib/server/http';
// FE.rule.list — GET /api/rules
export const load = async ({ locals }) => {
	try {
		return { r: await listRules(locals.ctx!) };
	} catch (e) {
		return pageError(e);
	}
};
