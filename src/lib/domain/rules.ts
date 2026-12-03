// RULES lane. Fixed code, Tier 0. A line-for-line port of skills/lottrace-origin-check/check_lot.py,
// which is the reference (parity test: src/lib/domain/rules.test.ts). Never change logic here
// without changing the skill first.
import type { CheckResult, Finding, LotFacts, Outcome, Reading, Word } from './types';

export const RULESET = '2026-12-03.a';
export const COVERED = new Set(['CN', 'RU', 'KP', 'IR']); // covered nations, 10 U.S.C. 4872(f)
export const UPSTREAM_CLASSES = new Set(['ndfeb_magnet', 'smco_magnet', 'tantalum', 'tungsten']); // covered materials, DFARS 252.225-7052
export const R3_FROM = '2027-01-01';
export const NOT_PROOF = new Set(['invoice', 'packing_list']);
export const REVIEW_BELOW = 0.8;
export const HEDGE_CAP = 0.75;
export const DISCLAIMER = 'Organizes supplier evidence. Not a legal determination.';
export const WORD: Record<Outcome, Word> = { blocked: 'REJECT', needs_evidence: 'HOLD', compliant: 'RELEASE' };
export const ASK_R2 =
	'a signed, dated certificate that names this lot number or part number and states the country of origin';
export const ASK_R3 =
	'a signed statement naming the countries where the material for this lot was mined, refined, separated, melted and produced';

export const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

const stripQuotes = (s: string) => s.replace(/^"+|"+$/g, '');

export interface Cleaned extends Reading { usable: boolean; needs_review: boolean }

/** Apply the hard rules to one reading. */
export function clean(input: Reading): { r: Cleaned; notes: string[] } {
	const r = { ...input } as Cleaned;
	const notes: string[] = [];
	if (NOT_PROOF.has(r.kind)) {
		if (r.origin_country) notes.push('origin on an invoice or packing list ignored');
		r.origin_country = null;
		r.reason = 'not origin proof';
	}
	if (r.origin_country) {
		const span = r.evidence_span;
		if (!span) {
			notes.push('origin without a quote rejected');
			r.origin_country = null;
		} else if (r.document_text !== undefined && !norm(r.document_text).includes(stripQuotes(norm(span)))) {
			notes.push('quote not found word for word in the document; origin rejected');
			r.origin_country = null;
		}
	}
	const conf = r.confidence ?? 0;
	if (r.hedge_words && r.hedge_words.length && conf > HEDGE_CAP) {
		r.confidence = HEDGE_CAP;
		notes.push('hedge words cap confidence at 0.75');
	}
	if (r.scanned && (r.confidence ?? 0) > HEDGE_CAP) {
		r.confidence = HEDGE_CAP;
		notes.push('scanned page: a person must confirm the reading');
	}
	r.usable = !!r.origin_country && ((r.confidence ?? 0) >= REVIEW_BELOW || r.confirmed_by_person === true);
	r.needs_review = !!r.origin_country && !r.usable;
	return { r, notes };
}

export function check(lot: LotFacts, readings: Reading[]): CheckResult {
	const notes: string[] = [];
	const rs: Cleaned[] = [];
	for (const input of readings) {
		const { r, notes: n } = clean(input);
		rs.push(r);
		for (const x of n) notes.push(`${r.filename ?? 'document'}: ${x}`);
	}
	const stated = rs.filter((r) => r.origin_country);
	const usable = rs.filter((r) => r.usable);
	const proof = usable.filter((r) => r.scope === 'lot_specific' && r.signed && r.dated);
	const findings: Finding[] = [];
	const ask: string[] = [];

	const bad = [...new Set(stated.map((r) => r.origin_country!).filter((c) => COVERED.has(c)))].sort();
	if (!UPSTREAM_CLASSES.has(String(lot.material_class))) {
		// R1 covers magnets, tantalum and tungsten only.
		findings.push({ rule: 'R1', result: 'not_applicable', detail: 'applies to magnets, tantalum and tungsten' });
		if (bad.length) notes.push(`stated origin ${bad.join(', ')}: not restricted by DFARS 252.225-7052 for this material; check the other clauses in your contract`);
	} else {
		findings.push({
			rule: 'R1',
			result: bad.length ? 'block' : 'pass',
			detail: bad.length ? `stated origin ${bad.join(', ')} is a covered country` : 'no stated origin is a covered country'
		});
	}

	if (proof.length) {
		findings.push({ rule: 'R2', result: 'pass', detail: `${proof[0].filename ?? 'document'} names the lot or part, signed and dated` });
	} else {
		findings.push({ rule: 'R2', result: 'gap', detail: 'no signed, dated document that names this lot or part states the origin' });
		ask.push(ASK_R2);
	}

	const r3On = UPSTREAM_CLASSES.has(String(lot.material_class)) && String(lot.delivered_on ?? '') >= R3_FROM;
	if (!r3On) {
		findings.push({ rule: 'R3', result: 'not_applicable', detail: 'applies to magnets, tantalum and tungsten delivered on or after 2027-01-01' });
	} else if (proof.some((r) => r.upstream_stated)) {
		findings.push({ rule: 'R3', result: 'pass', detail: 'origin stated back to the mine' });
	} else {
		findings.push({ rule: 'R3', result: 'gap', detail: 'mined, refined, separated, melted, produced countries not all stated' });
		ask.push(ASK_R3);
	}

	let grade: CheckResult['evidence_grade'] = 'D';
	if (stated.some((r) => r.scope === 'blanket')) grade = 'C';
	if (proof.length) grade = proof.some((r) => r.kind === 'mill_cert') ? 'A' : 'B';

	const results = new Set(findings.map((f) => f.result));
	const state: Outcome = results.has('block') ? 'blocked' : results.has('gap') ? 'needs_evidence' : 'compliant';
	return {
		lot_id: lot.lot_id,
		ruleset: RULESET,
		word: WORD[state],
		state,
		findings,
		review: rs.some((r) => r.needs_review),
		evidence_grade: grade,
		ask_supplier_for: state === 'needs_evidence' ? ask : [],
		evidence: stated.map((r) => ({ filename: r.filename, origin_country: r.origin_country, evidence_span: r.evidence_span, page: r.page })),
		notes,
		disclaimer: DISCLAIMER
	};
}

/** Evaluate a lot as of a date: the date picks the rule set (R3 effective date). */
export function evaluateAsOf(lot: LotFacts, readings: Reading[], asOf?: string): CheckResult {
	return check(asOf ? { ...lot, delivered_on: asOf } : lot, readings);
}

/** FE.lot.disposition: one word for the dock. No readings at all = HOLD "No document received". */
export function disposition(lot: LotFacts, readings: Reading[], asOf?: string): { word: Word; reason: string; result: CheckResult | null } {
	if (!readings.length) return { word: 'HOLD', reason: 'No document received', result: null };
	const res = evaluateAsOf(lot, readings, asOf);
	const failing = res.findings.filter((f) => f.result === 'block' || f.result === 'gap');
	const reason = failing.length ? failing.map((f) => `${f.rule}: ${f.detail}`).join('; ') : 'All rules pass';
	return { word: res.word, reason, result: res };
}

/** MW.rules.sweep: re-evaluate every lot as of a date without writing state. */
export function sweep(lots: { lot: LotFacts; readings: Reading[] }[], asOf: string) {
	const counts: Record<Outcome, number> = { compliant: 0, needs_evidence: 0, blocked: 0 };
	const rows = lots.map(({ lot, readings }) => {
		const r = evaluateAsOf(lot, readings, asOf);
		counts[r.state]++;
		return { lot_id: lot.lot_id, state: r.state, word: r.word };
	});
	return { as_of: asOf, ruleset: RULESET, counts, total: rows.length, rows };
}
