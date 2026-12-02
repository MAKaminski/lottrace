// Server-side authorization from the command registry (RLS enforces the same rules in the database).
import { byProcess } from '../commands';
import type { Ctx } from './ctx';
import { fail } from './http';

export function authorize(ctx: Ctx, process: string) {
	const cmd = byProcess(process);
	if (!cmd) fail(500, `unknown process ${process}`);
	if (ctx.isDemo && cmd.writes) fail(403, 'Live demo with sample data. Read-only: nothing is saved and nothing is sent.', { demo: true });
	if (ctx.kind === 'key') {
		if (!cmd.mcp) fail(403, 'API keys can read and check only.');
		return;
	}
	if (ctx.kind === 'supplier') {
		if (process !== 'MW.answer.receive') fail(403, 'Not available from an answer link.');
		return;
	}
	if (!cmd.roles.includes(ctx.role as never)) fail(403, `Your role (${ctx.role}) cannot do this.`);
}

/** Pure decision used by tests and the UI (to grey out controls). */
export function allowed(ctx: Pick<Ctx, 'isDemo' | 'kind' | 'role'>, process: string): boolean {
	try {
		authorize(ctx as Ctx, process);
		return true;
	} catch {
		return false;
	}
}
