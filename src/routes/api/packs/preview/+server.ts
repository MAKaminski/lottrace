import { error } from '@sveltejs/kit';
import { previewPack, packPdf, packXlsx } from '#lib/server/services/packs';
import { AppError } from '#lib/server/http';
// Read-only: renders the pack a PO would get right now (compliant lots only). Stores nothing,
// so it works in the demo. Building and sharing a real pack is still MW.pack.build.
export const GET = async ({ locals, url }) => {
	const po = url.searchParams.get('po') ?? error(400, 'po is required');
	const format = url.searchParams.get('format') ?? 'pdf';
	try {
		const { preview } = await previewPack(locals.ctx!, po);
		if (format === 'json') return new Response(JSON.stringify(preview, null, 2), { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="lottrace-pack-${po}.json"` } });
		if (format === 'xlsx') return new Response(new Blob([(await packXlsx(preview)) as BlobPart]), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="lottrace-bom-${po}.xlsx"` } });
		return new Response(new Blob([(await packPdf(preview)) as BlobPart]), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="lottrace-pack-${po}.pdf"` } });
	} catch (e) {
		if (e instanceof AppError) error(e.status, e.message);
		throw e;
	}
};
