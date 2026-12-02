import { listSuppliers } from '#lib/server/services/documents';
import { pageError } from '#lib/server/http';
export const load = async ({ locals }) => {
	try {
		return await listSuppliers(locals.ctx!);
	} catch (e) {
		return pageError(e);
	}
};
