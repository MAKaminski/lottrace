import type { Ctx } from '$lib/server/ctx';
declare global {
	namespace App {
		interface Locals { ctx: Ctx | null }
		interface Error { message: string }
	}
}
export {};
