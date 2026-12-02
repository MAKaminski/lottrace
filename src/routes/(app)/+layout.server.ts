import { redirect } from '@sveltejs/kit';
import { Repo } from '#lib/server/repo';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const ctx = locals.ctx;
	if (!ctx || ctx.kind !== 'session') redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const repo = new Repo(ctx);
	const [rev, req] = await Promise.all([
		repo.sel('extraction', 'id', { count: 'exact', head: true }).eq('status', 'proposed'),
		repo.sel('request', 'id', { count: 'exact', head: true }).eq('state', 'draft')
	]);
	return { isDemo: ctx.isDemo, role: ctx.role, orgName: ctx.orgName, badges: { review: rev.count ?? 0, requests: req.count ?? 0 } };
};
