import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { mcpServer } from '#lib/server/mcp';
import type { RequestHandler } from '@sveltejs/kit';

// Stateless streamable HTTP: a fresh server + transport per request, scoped to the caller's org
// (API key → service role pinned by Repo; session → RLS).
const handle: RequestHandler = async ({ locals, request }) => {
	if (!locals.ctx) return new Response(JSON.stringify({ error: 'Send Authorization: Bearer <api key>' }), { status: 401, headers: { 'content-type': 'application/json' } });
	const server = mcpServer(locals.ctx);
	const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
	await server.connect(transport);
	try {
		return await transport.handleRequest(request);
	} finally {
		void transport.close();
		void server.close();
	}
};
export const POST = handle;
export const GET = handle;
export const DELETE = handle;
