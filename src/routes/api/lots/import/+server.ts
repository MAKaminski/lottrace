import { api } from '#lib/server/http';
import { csvBody } from '#lib/server/body';
import { importLots } from '#lib/server/services/lots';
export const POST = ({ locals, request, url }) => api(async () => { const b = await csvBody(request, url); return importLots(locals.ctx!, b.csv, b.dryRun); });
