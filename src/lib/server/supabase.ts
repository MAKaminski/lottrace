import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import type { Cookies } from '@sveltejs/kit';
import { PUBLIC_SUPABASE_URL, anonKey, env } from './env';

let admin: SupabaseClient | null = null;
/** Service-role client. Only `Repo` (scoped to one org) and the auth/key bootstrap may use it. */
export function adminClient(): SupabaseClient {
	admin ??= createClient(PUBLIC_SUPABASE_URL(), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
	return admin;
}

/** Per-request client carrying the signed-in user's session: every query passes row-level security. */
export function userClient(cookies: Cookies): SupabaseClient {
	return createServerClient(PUBLIC_SUPABASE_URL(), anonKey(), {
		cookies: {
			getAll: () => cookies.getAll(),
			setAll: (list) => list.forEach(({ name, value, options }) => cookies.set(name, value, { ...options, path: '/' }))
		}
	});
}
