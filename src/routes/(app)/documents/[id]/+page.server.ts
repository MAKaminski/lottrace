import { viewDocument } from '#lib/server/services/documents';
import { pageError } from '#lib/server/http';
// FE.lot.view — the document, its reading, and what it supports; the file itself is GET /api/docs/{doc}/file
export const load = async ({ locals, params }) => {
	try {
		return { v: await viewDocument(locals.ctx!, params.id) };
	} catch (e) {
		return pageError(e);
	}
};
