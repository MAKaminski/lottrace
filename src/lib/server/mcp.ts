// MW.mcp.serve — MCP tools generated from the command registry (read and check only).
// Nothing that approves, sends, builds a pack or creates a key is exposed to agents.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MCP_TOOLS } from '../commands';
import type { Ctx } from './ctx';
import { AppError } from './http';
import { listLots, viewLot, disposition, orderTrace, evaluateLot, evaluateAll, listRules, sweep, listReviews, listActivity, listBuilds, viewBuild } from './services/lots';
import { extractDoc } from './services/docs';

type Handler = (ctx: Ctx, a: Record<string, any>) => Promise<unknown>;
const TOOLS: Record<string, { input: z.ZodRawShape; run: Handler }> = {
	lots_list: { input: { state: z.string().optional().describe('compliant | needs_evidence | blocked | received | packed') }, run: (c, a) => listLots(c, { state: a.state }) },
	lots_trace: { input: { lot: z.string().describe('Lot id, e.g. LOT-2611-0143') }, run: (c, a) => viewLot(c, a.lot) },
	lots_disposition: { input: { lot: z.string(), as_of: z.string().optional().describe('YYYY-MM-DD; defaults to 2027-01-01') }, run: (c, a) => disposition(c, a.lot, a.as_of) },
	orders_trace: { input: { po: z.string().describe('Purchase order number, e.g. 4471') }, run: (c, a) => orderTrace(c, a.po) },
	docs_extract: { input: { doc: z.string().describe('Document reference (doc_ref)') }, run: (c, a) => extractDoc(c, a.doc) },
	lots_evaluate: { input: { lot: z.string().describe('Lot id, or "all"') }, run: async (c, a) => (a.lot === 'all' ? evaluateAll(c) : (({ result, ...r }) => ({ ...r, findings: result?.findings ?? [] }))(await evaluateLot(c, a.lot))) },
	rules_list: { input: {}, run: (c) => listRules(c) },
	rules_sweep: { input: { as_of: z.string().describe('YYYY-MM-DD') }, run: (c, a) => sweep(c, a.as_of) },
	reviews_list: { input: {}, run: (c) => listReviews(c) },
	activity_list: { input: { limit: z.number().int().min(1).max(500).optional() }, run: (c, a) => listActivity(c, { limit: a.limit ?? 100 }) },
	builds_list: { input: {}, run: (c) => listBuilds(c) },
	builds_view: { input: { build: z.string().describe('Build id or build number, e.g. B-0412') }, run: (c, a) => viewBuild(c, a.build) }
};

export function mcpServer(ctx: Ctx): McpServer {
	const server = new McpServer({ name: 'lottrace', version: '0.1.0' });
	for (const cmd of MCP_TOOLS) {
		const t = TOOLS[cmd.mcp!];
		if (!t) throw new Error(`MCP tool ${cmd.mcp} has no handler`);
		server.registerTool(cmd.mcp!, { title: cmd.title, description: `${cmd.description} (${cmd.process}; CLI: ${cmd.cli ?? '-'})`, inputSchema: t.input }, async (args: Record<string, any>) => {
			try {
				const data = await t.run(ctx, args ?? {});
				return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
			} catch (e) {
				const msg = e instanceof AppError ? `${e.status}: ${e.message}` : String((e as Error)?.message ?? e);
				return { isError: true, content: [{ type: 'text' as const, text: msg }] };
			}
		});
	}
	return server;
}

export const MCP_TOOL_NAMES = Object.keys(TOOLS);
