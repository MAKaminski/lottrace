import { readFileSync, readdirSync } from 'node:fs';
import { buildSample } from '../src/lib/domain/sample';
import { GOLDEN } from '../evals/golden';
import { pdfPages } from '../src/lib/server/pdf';
import type { PageText } from '../src/lib/domain/extract';

const dir = 'fixtures/sample';
export async function loadDocText() {
	const out: Record<string, PageText[]> = {};
	for (const f of readdirSync(dir).filter((f) => f.endsWith('.pdf'))) out[f] = (await pdfPages(readFileSync(`${dir}/${f}`))).pages;
	return out;
}
export async function loadSample() {
	const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8');
	return buildSample({ lots: read('nov-lots.csv'), sites: read('sites.csv'), lotSteps: read('lot_steps.csv'), builds: read('builds.csv') }, GOLDEN, await loadDocText());
}
