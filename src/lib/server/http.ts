import { error, json } from '@sveltejs/kit';

export class AppError extends Error {
	constructor(public status: number, message: string, public body: Record<string, unknown> = {}) { super(message); }
}
export const fail = (status: number, message: string, body: Record<string, unknown> = {}): never => { throw new AppError(status, message, body); };

/** Wrap an API handler: AppError → JSON with status; anything else → 500 with the message. */
export function api<T>(fn: () => Promise<T>, init?: ResponseInit) {
	return fn().then(
		(data) => json(data, init),
		(e) => {
			if (e instanceof AppError) return json({ error: e.message, ...e.body }, { status: e.status });
			if (e?.status && e?.body) throw e; // SvelteKit error()/redirect()
			console.error(e);
			return json({ error: e?.message ?? 'Internal error' }, { status: 500 });
		}
	);
}
export const pageError = (e: unknown) => {
	if (e instanceof AppError) error(e.status, e.message);
	throw e;
};
