import { openapi } from '#lib/api/openapi';
// Public: the API description, generated from the command registry.
export const GET = ({ url }) => new Response(JSON.stringify(openapi(url.origin), null, 2), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
