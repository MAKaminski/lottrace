// pnpm openapi:examples — refreshes src/lib/api/examples.json with real responses from the read-only demo key.
// Arrays are cut to 2 items so the spec stays small. Run after the demo seed changes.
import { writeFileSync } from 'node:fs';
import { COMMANDS } from '../src/lib/commands';
import { DEMO_API_KEY } from '../src/lib/api/demo-key';
const base = process.argv[2] ?? 'https://lottrace-makaminski1337.vercel.app';
const ids: Record<string, string> = { id: 'LOT-2611-0143', po: '4471' };
const trim = (v: unknown): unknown => Array.isArray(v) ? v.slice(0, 2).map(trim) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x)])) : v;
const out: Record<string, unknown> = {};
for (const c of COMMANDS) {
	if (c.method !== 'GET' || !c.path?.startsWith('/api/') || c.path.includes('{doc}')) continue;
	const path = c.path.replace(/\{(\w+)\}/g, (_, k) => (c.process.startsWith('FE.build') && k === 'id' ? 'B-0412' : ids[k]));
	const r = await fetch(base + path, { headers: { authorization: `Bearer ${DEMO_API_KEY}` } });
	if (!r.ok) { console.error(`skip ${c.process} ${r.status}`); continue; }
	out[c.process] = trim(await r.json());
	console.error(`ok ${c.process}`);
}
writeFileSync('src/lib/api/examples.json', JSON.stringify(out, null, 1) + '\n');
