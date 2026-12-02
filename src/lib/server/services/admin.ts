// Read-only helpers for /settings.
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { must, Repo } from '../repo';

/** Members of the caller's organization (RLS limits rows to the org). */
export async function listMembers(ctx: Ctx) {
	authorize(ctx, 'FE.lot.list');
	const rows = must(await new Repo(ctx).sel('member', 'user_id, role').order('role'), 'members') as { user_id: string; role: string }[];
	return { members: rows };
}
