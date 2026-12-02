import { api } from '#lib/server/http';
import { createKey, listKeys } from '#lib/server/services/packs';
export const GET = ({ locals }) => api(() => listKeys(locals.ctx!));
export const POST = ({ locals, request }) => api(async () => createKey(locals.ctx!, (await request.json().catch(() => ({}))).name));
