// OpenAPI 3.1 document generated from the command registry (src/lib/commands.ts).
// One source: every API route in the registry appears here with the same path, method, roles and description.
// Tier 0, no model. Served at /api/openapi.json and rendered at /docs/api.
import { COMMANDS, type Command } from '../commands';
import { RULESET } from '../domain/rules';
import EXAMPLES from './examples.json';

const TAG: Record<string, string> = { lot: 'Lots', doc: 'Documents', origin: 'Documents', rules: 'Rules', rule: 'Rules', review: 'Reviews', extraction: 'Reviews', request: 'Requests', pack: 'Evidence packs', activity: 'Activity', order: 'Orders', po: 'Orders', key: 'API keys', mcp: 'MCP', build: 'Builds', answer: 'Supplier answers' };

const BODY: Record<string, object> = {
	'MW.rules.sweep': { type: 'object', properties: { as_of: { type: 'string', format: 'date', example: '2027-01-01' } }, required: ['as_of'] },
	'MW.extraction.review': { type: 'object', properties: { action: { type: 'string', enum: ['accept', 'correct', 'not_origin'] }, origin: { type: 'string', description: 'ISO country code, for action=correct', example: 'US' }, evidence_span: { type: 'string', description: 'Quoted text, for action=correct' } }, required: ['action'] },
	'MW.pack.build': { type: 'object', properties: { po: { type: 'string', example: '4471' }, build: { type: 'string', example: 'B-0412' } } },
	'MW.lot.receive': { type: 'object', properties: { on: { type: 'string', format: 'date' } }, required: ['on'] },
	'MW.key.create': { type: 'object', properties: { name: { type: 'string', example: 'ERP sync' } }, required: ['name'] },
	'MW.lot.import': { type: 'object', properties: { csv: { type: 'string', description: 'Lots CSV text (template: /downloads/lots.csv)' }, dry_run: { type: 'boolean' } }, required: ['csv'] },
	'MW.po.import': { type: 'object', properties: { csv: { type: 'string' }, dry_run: { type: 'boolean' } }, required: ['csv'] },
	'MW.build.import': { type: 'object', properties: { csv: { type: 'string' }, dry_run: { type: 'boolean' } }, required: ['csv'] }
};
const QUERY: Record<string, object[]> = {
	'FE.lot.list': [{ name: 'state', in: 'query', schema: { type: 'string', enum: ['received', 'extracted', 'compliant', 'needs_evidence', 'blocked', 'packed'] } }],
	'FE.lot.disposition': [{ name: 'as_of', in: 'query', schema: { type: 'string', format: 'date' }, example: '2027-01-01' }]
};
const EX = EXAMPLES as Record<string, unknown>;

function op(c: Command) {
	const params = [...(c.path!.matchAll(/\{(\w+)\}/g))].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' }, example: ({ id: c.process.startsWith('FE.build') ? 'B-0412' : c.process === 'MW.extraction.review' ? 'EXT-005' : 'LOT-2611-0143', po: '4471', doc: 'DOC-0142-LTR', token: 'answer-link-token' } as Record<string, string>)[m[1]] }));
	const noun = c.process.split('.')[1];
	const ex = EX[c.process];
	return {
		operationId: c.process,
		summary: c.title,
		description: `${c.description}\n\nProcess \`${c.process}\` (${c.kind === 'judgment' ? 'AI step, Claude Haiku, every reading is quoted and checked' : c.kind === 'human' ? 'records a person\'s decision' : 'fixed rules, no AI'}).${c.cli ? `\n\nCLI: \`${c.cli}\`` : ''}${c.mcp ? `\n\nMCP tool: \`${c.mcp}\`` : ''}\n\nRoles: ${c.roles.length ? c.roles.join(', ') : 'none (token in the URL)'}${c.writes ? '. Writes data; the read-only demo key gets 403.' : '.'}`,
		tags: [TAG[noun] ?? 'Other'],
		...(c.process === 'MW.answer.receive' ? { security: [] } : {}),
		parameters: [...params, ...(QUERY[c.process] ?? [])],
		...(c.method === 'POST' && (BODY[c.process] || c.process === 'MW.doc.add' || c.process === 'MW.answer.receive')
			? { requestBody: c.process === 'MW.doc.add' || c.process === 'MW.answer.receive'
				? { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary', description: 'Supplier PDF. Not export-controlled data or CUI.' }, ...(c.process === 'MW.doc.add' ? { lot_id: { type: 'string' }, not_cui: { type: 'string', enum: ['true'], description: 'Confirms the file is not export-controlled or CUI' } } : {}) }, required: ['file'] } } } }
				: { content: { 'application/json': { schema: BODY[c.process] } } } }
			: {}),
		responses: {
			200: { description: 'OK', content: { 'application/json': { schema: { type: 'object' }, ...(ex ? { example: ex } : {}) } } },
			400: { $ref: '#/components/responses/BadRequest' },
			401: { $ref: '#/components/responses/Unauthorized' },
			403: { $ref: '#/components/responses/Forbidden' },
			404: { $ref: '#/components/responses/NotFound' }
		}
	};
}

export function openapi(origin: string) {
	const paths: Record<string, Record<string, unknown>> = {};
	for (const c of COMMANDS) {
		if (!c.method || !c.path?.startsWith('/api/') || c.process === 'MW.mcp.serve') continue;
		(paths[c.path] ??= {})[c.method.toLowerCase()] = op(c);
	}
	const err = (d: string) => ({ description: d, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
	return {
		openapi: '3.1.0',
		info: {
			title: 'Lottrace API',
			version: RULESET,
			description: 'Prove where the magnets, tantalum and tungsten in your parts came from (DFARS 252.225-7052). The same routes power the web app, the `lottrace` CLI and the MCP server.\n\n**Access.** Accounts are invite-only. An admin creates a key in Settings → API keys; it is shown once and only its hash is stored. Send it as `Authorization: Bearer lt_...`. Every key is scoped to its organisation.\n\n**Try it now** with the public demo key `lt_demo_readonly_sample_data_2026`: read-only, sample data from the demo org, writes return 403.',
			contact: { name: 'Michael Kaminski', email: 'michael@modularequity.com' }
		},
		servers: [{ url: origin, description: 'Production' }],
		security: [{ apiKey: [] }],
		tags: ['Lots', 'Documents', 'Reviews', 'Requests', 'Rules', 'Orders', 'Builds', 'Evidence packs', 'Activity', 'API keys', 'Supplier answers'].map((name) => ({ name })),
		paths,
		components: {
			securitySchemes: { apiKey: { type: 'http', scheme: 'bearer', bearerFormat: 'lt_<key>', description: 'Created by an admin in Settings → API keys. Demo: lt_demo_readonly_sample_data_2026' } },
			schemas: { Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'], example: { error: 'Invalid or revoked API key' } } },
			responses: { BadRequest: err('Bad input'), Unauthorized: err('No key, or the key is invalid or revoked'), Forbidden: err('Your role cannot do this, or it is the read-only demo'), NotFound: err('Not found in your organisation') }
		},
		'x-mcp': { url: `${origin}/api/mcp`, transport: 'streamable-http', auth: 'Same Bearer key' }
	};
}
