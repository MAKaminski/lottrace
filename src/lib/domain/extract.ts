// AI.origin.extract: everything around the judgment step is rule code.
// The model fills a Reading; guardReading() enforces the hard rules BEFORE anything is stored.
import { z } from 'zod';
import { countriesIn } from './countries';
import { HEDGE_CAP, NOT_PROOF, REVIEW_BELOW, norm } from './rules';
import type { ExtractionStatus, Reading } from './types';

export const PROMPT_VERSION = 'extract-2026-12-02.4';
export const STEPS = ['mined', 'refined', 'separated', 'melted', 'produced', 'shipped_from'] as const;
export const R3_STEPS = ['mined', 'refined', 'separated', 'melted', 'produced'] as const;

export const ModelReading = z.object({
	kind: z.enum(['coc', 'mill_cert', 'letter', 'declaration', 'invoice', 'packing_list', 'other']),
	origin_country: z.string().regex(/^[A-Z]{2}$/).nullable(),
	step_certified: z.string().nullable(),
	upstream_stated: z.boolean(),
	scope: z.enum(['lot_specific', 'blanket']),
	clause_named: z.string().nullable(),
	hedge_words: z.array(z.string()),
	signed: z.boolean(),
	dated: z.string().nullable(),
	confidence: z.number().min(0).max(1),
	evidence_span: z.string().nullable(),
	page: z.number().int().nullable(),
	reason: z.string().nullable(),
	steps: z.array(z.object({ step: z.enum(STEPS), country: z.string().regex(/^[A-Z]{2}$/).nullable(), place: z.string().nullable() })).default([])
});
export type ModelReadingT = z.infer<typeof ModelReading>;

export interface PageText { page: number; text: string }
export interface Guarded {
	reading: Reading;
	status: ExtractionStatus;
	notes: string[];
	rejected: boolean; // origin removed by a hard rule
}

/**
 * The paragraph that holds the span: the smallest run of lines containing it, widened to whole
 * sentences (PDF text has no blank lines, so a sentence end marks the paragraph edge).
 */
export function paragraphOf(pages: PageText[], span: string): string {
	const n = norm(span).replace(/^"+|"+$/g, '');
	const ends = (l: string) => /[.!?]["')]?\s*$/.test(l);
	for (const p of pages) {
		const lines = p.text.split(/\r?\n/);
		for (let j = 0; j < lines.length; j++) {
			for (let i = j; i >= 0; i--) {
				if (!norm(lines.slice(i, j + 1).join(' ')).includes(n)) continue;
				// Widen only into lines that continue the same sentence (header lines without a
				// full stop, like a letterhead address, are not part of the paragraph).
				const continues = (l: string) => /^\s*[a-z(]/.test(l);
				let a = i, b = j;
				while (a > 0 && !ends(lines[a - 1]) && continues(lines[a])) a--;
				while (b < lines.length - 1 && !ends(lines[b]) && continues(lines[b + 1])) b++;
				return lines.slice(a, b + 1).join('\n');
			}
		}
	}
	return span;
}

/**
 * Hard rules enforced in code after the call (BUILD.md, judgment step 1):
 * - non-null origin needs an evidence_span found verbatim in the document, else the origin is rejected;
 * - invoice / packing_list force origin null and reason "not origin proof";
 * - hedge words, or two countries in the span's paragraph that the stated steps do not account for, cap confidence at 0.75;
 * - places never come from anything but the quoted document: a step's place must appear in the text;
 * - scanned: verbatim check skipped, status forced to proposed;
 * - confidence < 0.80 -> proposed, else confirmed.
 */
export function guardReading(m: ModelReadingT, pages: PageText[], opts: { filename?: string; scanned?: boolean } = {}): Guarded {
	const notes: string[] = [];
	const text = pages.map((p) => p.text).join('\n');
	const r: Reading = { ...m, filename: opts.filename, scanned: !!opts.scanned, steps: m.steps.map((s) => ({ ...s })) };
	let rejected = false;

	if (NOT_PROOF.has(r.kind)) {
		if (r.origin_country) notes.push('origin on an invoice or packing list ignored');
		r.origin_country = null;
		r.reason = 'not origin proof';
		r.steps = [];
		r.upstream_stated = false;
	}

	if (r.origin_country && !opts.scanned) {
		if (!r.evidence_span) {
			notes.push('origin without a quote rejected');
			r.origin_country = null;
			rejected = true;
		} else if (!norm(text).includes(norm(r.evidence_span).replace(/^"+|"+$/g, ''))) {
			notes.push('quote not found word for word in the document; origin rejected');
			r.origin_country = null;
			rejected = true;
		}
	}
	if (!r.origin_country) r.upstream_stated = false; // no origin, no upstream claim

	// Places only from the document text.
	if (!opts.scanned) {
		for (const s of r.steps ?? []) {
			if (s.place && !norm(text).includes(norm(s.place))) {
				notes.push(`place "${s.place}" is not in the document; dropped`);
				s.place = null;
			}
		}
	}

	if ((r.hedge_words?.length ?? 0) > 0 && r.confidence > HEDGE_CAP) {
		r.confidence = HEDGE_CAP;
		notes.push('hedge words cap confidence at 0.75');
	}
	if (r.origin_country && r.evidence_span) {
		const para = paragraphOf(pages, r.evidence_span);
		const named = countriesIn(para);
		const accounted = new Set<string>([r.origin_country, ...(r.steps ?? []).map((s) => s.country).filter((c): c is string => !!c)]);
		const unexplained = named.filter((c) => !accounted.has(c));
		if (named.length >= 2 && unexplained.length > 0 && r.confidence > HEDGE_CAP) {
			r.confidence = HEDGE_CAP;
			notes.push(`a second country (${unexplained.join(', ')}) in the same passage caps confidence at 0.75`);
		}
	}
	if (opts.scanned && r.confidence > HEDGE_CAP) {
		r.confidence = HEDGE_CAP;
		notes.push('scanned page: a person must confirm the reading');
	}

	let status: ExtractionStatus = r.confidence < REVIEW_BELOW ? 'proposed' : 'confirmed';
	if (opts.scanned) status = 'proposed';
	if (NOT_PROOF.has(r.kind)) status = 'confirmed'; // recorded, never origin proof
	return { reading: r, status, notes, rejected };
}

/** For R3 materials, every required step the document does not state becomes a stated=false lot_step. */
export function stepsForLot(reading: Reading, r3Material: boolean) {
	const stated = (reading.steps ?? []).filter((s) => s.country);
	const out = stated.map((s) => ({ step: s.step, country: s.country, place: s.place ?? null, stated: true }));
	if (r3Material) {
		const have = new Set(stated.map((s) => s.step));
		for (const step of R3_STEPS) if (!have.has(step)) out.push({ step, country: null, place: null, stated: false });
	}
	return out;
}

/** MW.doc.match: lot number (full id or its trailing digits after "Lot") or part number found in the text. */
export function matchLot(text: string, candidates: { lot_id: string; part_no: string }[]): string | null {
	const t = norm(text);
	for (const c of candidates) if (t.includes(norm(c.lot_id))) return c.lot_id;
	for (const c of candidates) {
		const tail = c.lot_id.split('-').pop()!;
		if (new RegExp(`lot(?: no\\.?| number|)\\s*:?\\s*${tail}\\b`, 'i').test(text) || new RegExp(`batch\\s*/\\s*lot\\s*:?\\s*${tail}\\b`, 'i').test(text) || new RegExp(`customer lot\\s*:?\\s*${tail}\\b`, 'i').test(text))
			return c.lot_id;
	}
	for (const c of candidates) if (t.includes(norm(c.part_no))) return c.lot_id;
	return null;
}

/** Hash key for the exact-input cache (level A). */
export async function cacheKey(docSha: string, model: string): Promise<string> {
	const data = new TextEncoder().encode(`${docSha}|${PROMPT_VERSION}|${model}`);
	const h = await crypto.subtle.digest('SHA-256', data);
	return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
