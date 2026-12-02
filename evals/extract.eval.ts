// pnpm eval:extract [filter] — AI.origin.extract against the answer key.
// Cases: the 9 samples (evals/golden.ts) + the written variants (evals/variants/*.json).
// Pass bar (BUILD.md): >= 95% origin_country match and 0 invented origins (a non-null origin that is
// not the key's). Also reports review routing. Table to stderr, JSON to stdout; exit 0 = pass.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pdfPages } from '../src/lib/server/pdf';
import { extractReading, MODEL } from '../src/lib/server/ai';
import { guardReading, PROMPT_VERSION, type PageText } from '../src/lib/domain/extract';
import { GOLDEN } from './golden';

interface Case { name: string; pages: PageText[]; candidates: { lot_id: string; part_no: string }[]; expect: { origin_country: string | null; review?: boolean } }

const partOf = Object.fromEntries(
	readFileSync('fixtures/sample/nov-lots.csv', 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')).map((c) => [c[0], c[1]])
);
const cases: Case[] = [];
for (const g of GOLDEN) {
	const { pages } = await pdfPages(readFileSync(`fixtures/sample/${g.filename}`));
	cases.push({ name: g.filename, pages, candidates: [{ lot_id: g.lot_id, part_no: partOf[g.lot_id] }], expect: { origin_country: g.expect.origin_country, review: g.expect.review } });
}
if (existsSync('evals/variants')) {
	for (const f of readdirSync('evals/variants').filter((x) => x.endsWith('.json')).sort()) {
		const v = JSON.parse(readFileSync(`evals/variants/${f}`, 'utf8'));
		cases.push({ name: f, pages: [{ page: 1, text: v.text }], candidates: [{ lot_id: v.lot_id, part_no: v.part_no }], expect: v.expect });
	}
}
const filter = process.argv[2];
const run = filter ? cases.filter((c) => c.name.includes(filter)) : cases;

let match = 0, invented = 0, reviewOk = 0, reviewChecked = 0, inTok = 0, outTok = 0, cacheRead = 0;
const rows: unknown[] = [];
for (const c of run) {
	try {
		const r = await extractReading({ pages: c.pages, candidates: c.candidates });
		const g = guardReading(r.reading, c.pages, { filename: c.name });
		const got = g.reading.origin_country;
		const ok = got === c.expect.origin_country;
		const inv = got !== null && got !== c.expect.origin_country;
		const review = g.status === 'proposed';
		if (ok) match++;
		if (inv) invented++;
		if (c.expect.review !== undefined) {
			reviewChecked++;
			if (review === c.expect.review) reviewOk++;
		}
		inTok += r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0);
		outTok += r.usage.output_tokens;
		cacheRead += r.usage.cache_read_input_tokens ?? 0;
		rows.push({ case: c.name, expect: c.expect.origin_country, got, review, expectReview: c.expect.review, ok, ms: r.ms, span: g.reading.evidence_span, notes: g.notes });
		const rv = c.expect.review === undefined ? '' : `/${c.expect.review}`;
		console.error(`${ok ? 'PASS' : 'FAIL'}${inv ? ' INVENTED' : ''}  ${c.name.padEnd(38)} expect=${c.expect.origin_country} got=${got} review=${review}${rv} ${r.ms}ms`);
	} catch (e) {
		rows.push({ case: c.name, error: String(e) });
		console.error(`ERROR ${c.name}: ${e}`);
	}
}
const rate = run.length ? match / run.length : 0;
const estUsd = (inTok * 0.1 + outTok * 0.5) / 1e6; // Haiku 5.5 list rates; cache reads make the real figure lower
const summary = {
	model: MODEL, prompt_version: PROMPT_VERSION, cases: run.length, origin_match: rate, invented,
	review_routing: reviewChecked ? `${reviewOk}/${reviewChecked}` : 'n/a', pass: rate >= 0.95 && invented === 0,
	tokens: { in: inTok, out: outTok, cache_read: cacheRead }, est_usd: Number(estUsd.toFixed(4))
};
console.error(`\norigin match ${(rate * 100).toFixed(1)}%  invented ${invented}  review ${summary.review_routing}  ${summary.pass ? 'PASS' : 'FAIL'}  ~$${summary.est_usd}`);
console.log(JSON.stringify({ summary, rows }, null, 1));
process.exit(summary.pass ? 0 : 1);
