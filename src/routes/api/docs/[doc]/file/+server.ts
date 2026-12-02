import { error } from '@sveltejs/kit';
import { authorize } from '#lib/server/guard';
import { Repo, must } from '#lib/server/repo';
import { docBytes } from '#lib/server/services/docs';
// Streams the stored PDF for the page view (same org only).
export const GET = async ({ locals, params }) => {
	const ctx = locals.ctx;
	if (!ctx) error(401, 'Sign in');
	authorize(ctx, 'FE.lot.view');
	const d = (must(await new Repo(ctx).sel('origin_doc').eq('doc_ref', params.doc), 'doc') as any[])[0];
	if (!d) error(404, 'No document');
	return new Response(new Blob([(await docBytes(ctx, d.storage_path)) as BlobPart]), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${d.filename}"`, 'cache-control': 'private, max-age=300' } });
};
