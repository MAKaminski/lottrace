import { api, fail } from '#lib/server/http';
import { addDoc } from '#lib/server/services/docs';
import { authorize } from '#lib/server/guard';
export const POST = ({ locals, request }) => api(async () => {
	authorize(locals.ctx!, 'MW.doc.add');
	const f = await request.formData();
	const file = f.get('file');
	if (!(file instanceof File)) fail(400, 'Send a PDF in the "file" field.');
	const doc = file as File;
	return addDoc(locals.ctx!, { name: doc.name, bytes: new Uint8Array(await doc.arrayBuffer()) }, { lot_id: (f.get('lot_id') as string) || null, cuiTicked: f.get('not_cui') === 'true' });
});
