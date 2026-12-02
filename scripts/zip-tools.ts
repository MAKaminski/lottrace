// Build the four free-tool zips into static/downloads (gitignored). Deterministic order and timestamps.
import JSZip from 'jszip';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = process.cwd();
const out = join(root, 'static', 'downloads');
const DATE = new Date('2026-01-01T00:00:00Z');

async function walk(dir: string): Promise<string[]> {
	const names = (await readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1));
	const files: string[] = [];
	for (const e of names) {
		const p = join(dir, e.name);
		if (e.isDirectory()) files.push(...(await walk(p)));
		else files.push(p);
	}
	return files;
}

/** sources: [directory, prefix inside the zip] */
async function zip(name: string, sources: [string, string][]) {
	const z = new JSZip();
	for (const [dir, prefix] of sources) {
		const abs = join(root, dir);
		for (const f of await walk(abs)) {
			const rel = relative(abs, f).split('\\').join('/');
			z.file(`${prefix}/${rel}`.replace(/^\/+/, ''), await readFile(f), { date: DATE });
		}
	}
	const buf = await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
	await writeFile(join(out, name), buf);
	console.log(`zip-tools: ${name} (${buf.length} bytes)`);
}

await mkdir(out, { recursive: true });
await zip('lottrace-origin-check.zip', [['skills/lottrace-origin-check', 'lottrace-origin-check']]);
await zip('lottrace-chatgpt.zip', [['toolpack/chatgpt', 'lottrace-chatgpt']]);
await zip('lottrace-copilot.zip', [['toolpack/copilot', 'lottrace-copilot']]);
await zip('lottrace-toolpack-all.zip', [['skills/lottrace-origin-check', 'lottrace-origin-check'], ['toolpack', 'toolpack']]);
