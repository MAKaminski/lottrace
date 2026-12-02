import { fail, redirect } from '@sveltejs/kit';
import { userClient } from '#lib/server/supabase';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({ demoError: url.searchParams.get('demo_error') });

// MW.session.create: email + password; accounts are invitation-only (public sign-up is off in Supabase).
export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const f = await request.formData();
		const email = String(f.get('email') ?? '').trim(), password = String(f.get('password') ?? '');
		if (!email || !password) return fail(400, { email, message: 'Enter your work email and password.' });
		const { error } = await userClient(cookies).auth.signInWithPassword({ email, password });
		if (error) return fail(400, { email, message: 'That email and password did not match an invited account.' });
		const next = url.searchParams.get('next');
		redirect(303, next && next.startsWith('/') && !next.startsWith('//') ? next : '/lots');
	}
};
