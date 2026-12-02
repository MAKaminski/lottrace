import { listDocuments } from '#lib/server/services/documents';
import { pageError } from '#lib/server/http';
export const load = async ({ locals }) => {
	try {
		return await listDocuments(locals.ctx!);
	} catch (e) {
		return pageError(e);
	}
};
