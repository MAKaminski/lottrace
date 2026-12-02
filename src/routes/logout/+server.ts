import { redirect } from '@sveltejs/kit';
import { userClient } from '#lib/server/supabase';
export const GET = async ({ cookies }) => {
	await userClient(cookies).auth.signOut();
	redirect(303, '/');
};
