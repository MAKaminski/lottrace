import { listMembers } from '#lib/server/services/admin';
import { listKeys } from '#lib/server/services/packs';
import { allowed } from '#lib/server/guard';
import { pageError } from '#lib/server/http';
// Reads: members (FE.lot.list) and, for admins only, API keys (MW.key.create). Creating a key goes through POST /api/keys.
export const load = async ({ locals }) => {
	try {
		const ctx = locals.ctx!;
		const { members } = await listMembers(ctx);
		const isAdmin = ctx.role === 'admin' && !ctx.isDemo;
		return { members, isAdmin, keys: isAdmin && allowed(ctx, 'MW.key.create') ? (await listKeys(ctx)).keys : [], me: ctx.userId };
	} catch (e) {
		return pageError(e);
	}
};
