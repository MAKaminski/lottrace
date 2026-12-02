import { api } from '#lib/server/http';
import { csvBody } from '#lib/server/body';
import { importBuilds } from '#lib/server/services/lots';
export const POST = ({ locals, request, url }) => api(async () => { const b = await csvBody(request, url); return importBuilds(locals.ctx!, b.csv, b.dryRun); });
