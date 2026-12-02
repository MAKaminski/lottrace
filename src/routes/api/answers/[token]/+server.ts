import { api, fail } from '#lib/server/http';
import { receiveAnswer } from '#lib/server/services/docs';
// MW.answer.receive: no account; the token is the only key and it works once.
export const POST = ({ params, request }) => api(async () => {
	const f = await request.formData();
	const file = f.get('file');
	if (!(file instanceof File)) fail(400, 'Attach one PDF in the "file" field.');
	const doc = file as File;
	return receiveAnswer(params.token, { name: doc.name, bytes: new Uint8Array(await doc.arrayBuffer()) }, f.get('not_cui') === 'true');
});
