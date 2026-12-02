// Server env, read from process.env (Vercel sets these; locally `.env` is loaded by Vite's dev server
// or by `node --env-file`). Throws with the variable's name when one is missing.
export function env(name: string): string {
	const v = process.env[name];
	if (!v) throw new Error(`Missing environment variable ${name}`);
	return v;
}
export const optEnv = (name: string) => process.env[name] || undefined;
export const PUBLIC_SUPABASE_URL = () => env('PUBLIC_SUPABASE_URL');
export const anonKey = () => optEnv('PUBLIC_SUPABASE_ANON_KEY') ?? env('PUBLIC_SUPABASE_PUBLISHABLE_KEY');
