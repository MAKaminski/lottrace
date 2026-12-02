import { api } from '#lib/server/http';
import { buildPack, listPacks } from '#lib/server/services/packs';
export const GET = ({ locals }) => api(() => listPacks(locals.ctx!));
export const POST = ({ locals, request }) => api(async () => {
	const b = await request.json().catch(() => ({}));
	const r = await buildPack(locals.ctx!, { po: b.po, build: b.build });
	return { id: r.id, lots: r.lots };
});
