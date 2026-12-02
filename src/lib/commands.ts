// The command registry: one source for API routes, UI actions, the ⌘K palette, the CLI and MCP tools.
// BUILD.md "Command registry". A button and a CLI command that do the same thing call the same route.
import type { Role } from './domain/types';

export type Kind = 'rule' | 'judgment' | 'human';
export type Method = 'GET' | 'POST';

export interface Command {
	process: string; // <LAYER>.<noun>.<verb>
	kind: Kind;
	method: Method | null;
	path: string | null; // API path template; {x} = param
	cli: string | null; // lottrace <noun> <verb> ...
	title: string; // palette label
	page?: string; // UI route the palette opens
	writes: boolean;
	roles: Role[]; // who may call it (server-enforced in guard.ts; RLS enforces again)
	mcp?: string; // MCP tool name; read and check only
	description: string;
}

const ALL: Role[] = ['admin', 'quality', 'buyer', 'receiver', 'viewer', 'demo'];
const READ: Role[] = ['admin', 'quality', 'buyer', 'viewer', 'demo'];

export const COMMANDS: Command[] = [
	{ process: 'MW.session.create', kind: 'rule', method: null, path: null, cli: 'lottrace auth login', title: 'Sign in', page: '/login', writes: false, roles: ALL, description: 'Sign in with email and password (Supabase Auth).' },
	{ process: 'MW.demo.enter', kind: 'rule', method: 'GET', path: '/demo', cli: null, title: 'Open the live demo', page: '/demo', writes: false, roles: ALL, description: 'Signs in as the read-only demo user and opens /lots.' },
	{ process: 'FE.lot.list', kind: 'rule', method: 'GET', path: '/api/lots', cli: 'lottrace lots list [--state <state>] [--json]', title: 'Lots', page: '/lots', writes: false, roles: READ, mcp: 'lots_list', description: 'Lists lots with state and next step.' },
	{ process: 'FE.lot.view', kind: 'rule', method: 'GET', path: '/api/lots/{id}', cli: 'lottrace lots trace <lot> [--json]', title: 'Open a lot', writes: false, roles: READ, mcp: 'lots_trace', description: 'One lot: rule results, quoted evidence, steps, requests, history.' },
	{ process: 'MW.lot.import', kind: 'rule', method: 'POST', path: '/api/lots/import', cli: 'lottrace lots import <csv> [--dry-run]', title: 'Import lots', page: '/import', writes: true, roles: ['admin', 'buyer'], description: 'Imports a lots CSV (fixtures/templates/lots.csv).' },
	{ process: 'MW.doc.add', kind: 'rule', method: 'POST', path: '/api/docs', cli: 'lottrace docs add <file> [--lot <lot>]', title: 'Upload a document', page: '/import', writes: true, roles: ['admin', 'quality', 'buyer'], description: 'Stores a supplier PDF (not export-controlled or CUI).' },
	{ process: 'AI.origin.extract', kind: 'judgment', method: 'POST', path: '/api/docs/{doc}/extract', cli: 'lottrace docs extract <doc>', title: 'Read a document', writes: true, roles: ['admin', 'quality', 'buyer'], mcp: 'docs_extract', description: 'The agent reads the document, quotes the origin statement; rules then evaluate the lot.' },
	{ process: 'MW.doc.match', kind: 'rule', method: null, path: null, cli: null, title: 'Match document to lot', writes: true, roles: ['admin', 'quality', 'buyer'], description: 'Inside extract: lot or part number found in the text.' },
	{ process: 'MW.lot.evaluate', kind: 'rule', method: 'POST', path: '/api/lots/{id}/evaluate', cli: 'lottrace lots evaluate <lot|--all>', title: 'Evaluate a lot', writes: true, roles: ['admin', 'quality', 'buyer'], mcp: 'lots_evaluate', description: 'Runs the fixed rules and records findings and state.' },
	{ process: 'MW.rules.sweep', kind: 'rule', method: 'POST', path: '/api/rules/sweep', cli: 'lottrace rules sweep --as-of <date>', title: 'Run 2027 sweep', page: '/rules', writes: false, roles: READ, mcp: 'rules_sweep', description: 'Re-evaluates every lot as of a date without writing state.' },
	{ process: 'FE.review.list', kind: 'rule', method: 'GET', path: '/api/reviews', cli: 'lottrace reviews list [--json]', title: 'Review readings', page: '/review', writes: false, roles: READ, mcp: 'reviews_list', description: 'Low-confidence readings waiting for a person.' },
	{ process: 'MW.extraction.review', kind: 'human', method: 'POST', path: '/api/reviews/{id}', cli: 'lottrace reviews confirm <id> [--origin XX]', title: 'Accept or correct a reading', page: '/review', writes: true, roles: ['admin', 'quality'], description: 'Accept, correct, or mark not origin proof.' },
	{ process: 'AI.request.draft', kind: 'judgment', method: 'POST', path: '/api/lots/{id}/request', cli: 'lottrace requests draft <lot>', title: 'Draft a supplier request', writes: true, roles: ['admin', 'quality', 'buyer'], description: 'The agent drafts a request for exactly the missing fact.' },
	{ process: 'MW.request.approve', kind: 'human', method: 'POST', path: '/api/requests/{id}/approve', cli: 'lottrace requests approve <id> --yes', title: 'Approve and send a request', page: '/requests', writes: true, roles: ['admin', 'quality', 'buyer'], description: 'Marks approved, mints the answer link; you send it from your own mail.' },
	{ process: 'MW.pack.build', kind: 'rule', method: 'POST', path: '/api/packs', cli: 'lottrace packs build (--po <po>|--build <build>) [--out <dir>]', title: 'Build evidence pack', page: '/packs', writes: true, roles: ['admin', 'quality'], description: 'PDF, JSON and spreadsheet for compliant lots on one PO or build.' },
	{ process: 'FE.rule.list', kind: 'rule', method: 'GET', path: '/api/rules', cli: 'lottrace rules list [--json]', title: 'Rules', page: '/rules', writes: false, roles: READ, mcp: 'rules_list', description: 'Rule cards with effective dates.' },
	{ process: 'FE.activity.list', kind: 'rule', method: 'GET', path: '/api/activity', cli: 'lottrace activity list [--json]', title: 'Activity', page: '/activity', writes: false, roles: READ, mcp: 'activity_list', description: 'Append-only log.' },
	{ process: 'FE.lot.disposition', kind: 'rule', method: 'GET', path: '/api/lots/{id}/disposition', cli: 'lottrace lots disposition <lot> [--as-of <date>] [--json]', title: 'Dock word for a lot', page: '/receive', writes: false, roles: ALL, mcp: 'lots_disposition', description: 'RELEASE, HOLD or REJECT, with the reason.' },
	{ process: 'MW.lot.receive', kind: 'rule', method: 'POST', path: '/api/lots/{id}/receive', cli: 'lottrace lots receive <lot> --on <date>', title: 'Mark a lot received', page: '/receive', writes: true, roles: ['admin', 'quality', 'buyer', 'receiver'], description: 'Records the receiving date at the dock.' },
	{ process: 'FE.order.trace', kind: 'rule', method: 'GET', path: '/api/orders/{po}/trace', cli: 'lottrace orders trace <po> [--json]', title: 'Trace an order', page: '/orders/4471/trace', writes: false, roles: READ, mcp: 'orders_trace', description: 'Lots on a PO and their stated and unstated steps.' },
	{ process: 'MW.po.import', kind: 'rule', method: 'POST', path: '/api/orders/import', cli: 'lottrace orders import <csv> [--dry-run]', title: 'Import purchase orders', page: '/import', writes: true, roles: ['admin', 'buyer'], description: 'Marks PO lines that need origin proof and drafts the request.' },
	{ process: 'MW.key.create', kind: 'human', method: 'POST', path: '/api/keys', cli: 'lottrace keys create <name>', title: 'Create an API key', page: '/settings', writes: true, roles: ['admin'], description: 'Shows the key once; only its hash is stored.' },
	{ process: 'MW.mcp.serve', kind: 'rule', method: 'POST', path: '/api/mcp', cli: null, title: 'MCP endpoint', page: '/integrations', writes: false, roles: READ, description: 'Read and check tools for agents.' },
	{ process: 'FE.build.list', kind: 'rule', method: 'GET', path: '/api/builds', cli: 'lottrace builds list [--json]', title: 'Builds', page: '/builds', writes: false, roles: READ, mcp: 'builds_list', description: 'Finished builds and the word each carries.' },
	{ process: 'FE.build.view', kind: 'rule', method: 'GET', path: '/api/builds/{id}', cli: 'lottrace builds view <build> [--json]', title: 'Open a build', writes: false, roles: READ, mcp: 'builds_view', description: 'Lots in one build with word and evidence grade.' },
	{ process: 'MW.build.import', kind: 'rule', method: 'POST', path: '/api/builds/import', cli: 'lottrace builds import <csv> [--dry-run]', title: 'Import builds', page: '/import', writes: true, roles: ['admin', 'quality'], description: 'Imports a builds CSV.' },
	{ process: 'MW.answer.receive', kind: 'rule', method: 'POST', path: '/api/answers/{token}', cli: null, title: 'Supplier answer upload', writes: true, roles: [], description: 'No account: one PDF per valid token, then the link stops working.' }
];

export const byProcess = (p: string) => COMMANDS.find((c) => c.process === p)!;
export const MCP_TOOLS = COMMANDS.filter((c) => c.mcp);
export const MUTATING = COMMANDS.filter((c) => c.writes && c.method === 'POST' && c.path);
