import type { Cookies } from '@sveltejs/kit';
import type { Ctx } from './ctx';
import { adminClient, userClient } from './supabase';
import type { Role } from '../domain/types';

export async function sha256(s: string): Promise<string> {
	const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
	return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Bearer API key → ctx scoped to the key's org (service role, through Repo only). */
export async function ctxFromKey(token: string): Promise<Ctx | null> {
	const db = adminClient();
	const { data } = await db.from('api_key').select('id, org_id, name, revoked_at, org:org_id (name, is_demo)').eq('key_hash', await sha256(token)).maybeSingle();
	if (!data || data.revoked_at) return null;
	await db.from('api_key').update({ last_used_at: new Date().toISOString() }).eq('org_id', data.org_id).eq('id', data.id);
	const org = data.org as unknown as { name: string; is_demo: boolean };
	return { kind: 'key', orgId: data.org_id, orgName: org.name, isDemo: org.is_demo, role: 'agent', userId: data.id, actorLabel: `key:${data.name}`, db };
}

/** Session cookie → ctx running through the user's own client (row-level security). */
export async function ctxFromSession(cookies: Cookies): Promise<Ctx | null> {
	const db = userClient(cookies);
	const { data: u } = await db.auth.getUser();
	if (!u.user) return null;
	const { data: m } = await db.from('member').select('org_id, role, org:org_id (name, is_demo)').eq('user_id', u.user.id).maybeSingle();
	if (!m) return null;
	const org = m.org as unknown as { name: string; is_demo: boolean };
	const role = m.role as Role;
	return { kind: 'session', orgId: m.org_id, orgName: org.name, isDemo: role === 'demo', role, userId: u.user.id, actorLabel: u.user.email ?? u.user.id, db };
}
