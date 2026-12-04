import { describe, expect, it, vi } from 'vitest';
import { COMMANDS } from '../../src/lib/commands';
import { openapi } from '../../src/lib/api/openapi';

vi.mock('#lib/server/auth', () => ({ ctxFromKey: vi.fn(async () => null), ctxFromSession: vi.fn(async () => null) }));

describe('OpenAPI from the command registry', () => {
	const spec = openapi('https://example.test') as any;
	it('lists every API route in the registry, with the same method and process id', () => {
		const api = COMMANDS.filter((c) => c.method && c.path?.startsWith('/api/') && c.process !== 'MW.mcp.serve');
		for (const c of api) expect(spec.paths[c.path!]?.[c.method!.toLowerCase()]?.operationId, c.process).toBe(c.process);
		const ops = Object.values(spec.paths).flatMap((p: any) => Object.values(p));
		expect(ops.length).toBe(api.length);
	});
	it('declares Bearer auth and names the public demo key', () => {
		expect(spec.components.securitySchemes.apiKey).toMatchObject({ type: 'http', scheme: 'bearer' });
		expect(spec.info.description).toContain('lt_demo_readonly_sample_data_2026');
	});
	it('every path parameter in a template is declared', () => {
		for (const [path, item] of Object.entries<any>(spec.paths))
			for (const op of Object.values<any>(item))
				for (const m of path.matchAll(/\{(\w+)\}/g)) expect(op.parameters.some((p: any) => p.name === m[1] && p.in === 'path'), `${path} ${m[1]}`).toBe(true);
	});
});

describe('CSRF rule in hooks', () => {
	const ev = (headers: Record<string, string>) => ({ url: new URL('https://app.test/api/docs'), request: new Request('https://app.test/api/docs', { method: 'POST', headers }), locals: {} as any, cookies: {} as any });
	it('blocks a cross-site form post without a key', async () => {
		const { handle } = await import('../../src/hooks.server');
		const r = await handle({ event: ev({ 'content-type': 'multipart/form-data; boundary=x', origin: 'https://evil.test' }) as any, resolve: async () => new Response('ok') });
		expect(r.status).toBe(403);
	});
	it('lets a Bearer call with a form body through to key auth (no cookie, no CSRF)', async () => {
		const { handle } = await import('../../src/hooks.server');
		const r = await handle({ event: ev({ 'content-type': 'multipart/form-data; boundary=x', authorization: 'Bearer lt_x' }) as any, resolve: async () => new Response('ok') });
		expect(r.status).toBe(401); // reached ctxFromKey (mocked: unknown key), not the CSRF 403
	});
});
