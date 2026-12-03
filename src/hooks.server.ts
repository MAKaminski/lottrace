import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { ctxFromKey, ctxFromSession } from '#lib/server/auth';

// Website and public pages need no account. Everything else in the app redirects to /login.
const PUBLIC = [/^\/$/, /^\/demo$/, /^\/login$/, /^\/logout$/, /^\/pricing$/, /^\/tools$/, /^\/investors$/, /^\/how-it-works$/, /^\/r\/[^/]+$/, /^\/api\/answers\//, /^\/downloads\//, /^\/favicon/, /^\/api\/health$/];
const RECEIVER_PAGES = [/^\/receive$/, /^\/logout$/];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	event.locals.ctx = null;
	const auth = event.request.headers.get('authorization');
	if (auth?.startsWith('Bearer ') && path.startsWith('/api/')) {
		event.locals.ctx = await ctxFromKey(auth.slice(7).trim());
		if (!event.locals.ctx) return new Response(JSON.stringify({ error: 'Invalid or revoked API key' }), { status: 401, headers: { 'content-type': 'application/json' } });
	} else if (!PUBLIC.some((r) => r.test(path)) || path === '/') {
		try {
			event.locals.ctx = await ctxFromSession(event.cookies);
		} catch (e) {
			console.error('session', e);
		}
	}
	const isPublic = PUBLIC.some((r) => r.test(path));
	if (!isPublic && !event.locals.ctx) {
		if (path.startsWith('/api/')) return new Response(JSON.stringify({ error: 'Sign in or send an API key' }), { status: 401, headers: { 'content-type': 'application/json' } });
		redirect(303, `/login?next=${encodeURIComponent(path)}`);
	}
	const c = event.locals.ctx;
	if (c?.kind === 'session' && c.role === 'receiver' && !path.startsWith('/api/') && !isPublic && !RECEIVER_PAGES.some((r) => r.test(path))) redirect(303, '/receive');
	return resolve(event);
};
