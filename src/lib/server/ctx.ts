import type { SupabaseClient } from '@supabase/supabase-js';
import type { Role } from '../domain/types';

/** Who is calling, and the client their queries run through. */
export interface Ctx {
	kind: 'session' | 'key' | 'supplier';
	orgId: string;
	orgName: string;
	isDemo: boolean;
	role: Role | 'agent' | 'supplier';
	userId: string | null; // auth user, or api_key id for kind=key
	actorLabel: string;
	db: SupabaseClient; // session: user client (RLS); key/supplier: service role, scoped by Repo
}
