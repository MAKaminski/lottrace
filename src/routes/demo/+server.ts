import { redirect } from '@sveltejs/kit';
import { userClient } from '#lib/server/supabase';
import { env } from '#lib/server/env';
// MW.demo.enter: sign the visitor in server-side as the read-only demo user, then open /lots.
export const GET = async ({ cookies }) => {
	const db = userClient(cookies);
	const { error } = await db.auth.signInWithPassword({ email: env('DEMO_USER_EMAIL'), password: env('DEMO_USER_PASSWORD') });
	if (error) redirect(303, `/login?demo_error=${encodeURIComponent(error.message)}`);
	redirect(303, '/lots');
};
