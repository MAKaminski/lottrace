import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { importLots, importPurchaseOrders } from '../../src/lib/domain/importers';
import { check } from '../../src/lib/domain/rules';
import { calc, CALC_DEFAULTS, usd } from '../../src/lib/domain/calc';
import { guardReading, matchLot, stepsForLot, type ModelReadingT } from '../../src/lib/domain/extract';
import { guardDraft } from '../../src/lib/server/ai';
import { packJson, packScope } from '../../src/lib/server/services/packs';
import { loadSample } from '../sample-loader';
import { readingsFor, type Sample } from '../../src/lib/domain/sample';
import type { Reading } from '../../src/lib/domain/types';

describe('MW.lot.import', () => {
	it('accepts the 8-row sample fixture', () => {
		const r = importLots(readFileSync('fixtures/sample/nov-lots.csv', 'utf8'));
		expect(r.errors).toEqual([]);
		expect(r.ok).toHaveLength(8);
		expect(r.ok[0]).toMatchObject({ lot_id: 'LOT-2611-0142', material_class: 'ndfeb_magnet', quantity: 3600, po_number: '4471' });
	});
	const head = 'lot_id,part_no,supplier,material_class,quantity,po_number\n';
	it('rejects a bad material class, with its row number', () => {
		const r = importLots(head + 'L1,P1,S,unobtainium,5,PO\n');
		expect(r.errors).toMatchObject([{ row: 2, field: 'material_class' }]);
	});
	it('rejects a non-numeric quantity and a missing part', () => {
		const r = importLots(head + 'L1,,S,other,many,PO\n');
		expect(r.errors.map((e) => e.field).sort()).toEqual(['part_no', 'quantity']);
	});
	it('rejects a file missing a required column', () => {
		const r = importLots('lot_id,part_no,supplier\nL1,P1,S\n');
		expect(r.errors.map((e) => e.message)).toContain('missing column material_class');
		expect(r.ok).toEqual([]);
	});
	it('handles quoted commas and duplicate ids', () => {
		const r = importLots(head + 'L1,P1,"Carroll Wire, & Cable",other,5,PO\nL1,P1,S,other,5,PO\n');
		expect(r.ok[0].supplier).toBe('Carroll Wire, & Cable');
		expect(r.errors).toMatchObject([{ row: 3, field: 'lot_id' }]);
	});
	it('PO import marks only R3 classes delivered from 2027-01-01 as needing origin proof', () => {
		const r = importPurchaseOrders('po_number,line,part_no,supplier,material_class,quantity,need_date,delivered_on\nP,1,A,S,ndfeb_magnet,1,2026-12-15,2027-01-20\nP,2,B,S,ndfeb_magnet,1,2026-12-15,2026-12-20\nP,3,C,S,copper_wire,1,2026-12-15,2027-01-20\n');
		expect(r.ok.map((l) => l.needs_origin_proof)).toEqual([true, false, false]);
	});
});

const base: Reading = { filename: 'f.pdf', kind: 'coc', origin_country: 'US', upstream_stated: false, scope: 'lot_specific', hedge_words: [], signed: true, dated: '2026-11-01', confidence: 0.95, evidence_span: 'Made in the USA.' };
const lot = (material_class = 'other', delivered_on = '2027-01-15') => ({ lot_id: 'L', part_no: 'P', material_class, delivered_on });
const res = (r: Reading[], l = lot()) => Object.fromEntries(check(l, r).findings.map((f) => [f.rule, f.result]));

describe('each rule x pass / gap / block', () => {
	it('R1 pass and block on covered materials', () => {
		expect(res([base], lot('ndfeb_magnet')).R1).toBe('pass');
		expect(res([{ ...base, origin_country: 'RU' }], lot('tungsten')).R1).toBe('block');
	});
	it('R1 also blocks on an unconfirmed (review) reading naming a covered country', () => {
		expect(res([{ ...base, origin_country: 'CN', confidence: 0.5 }], lot('smco_magnet')).R1).toBe('block');
	});
	it('R1 does not apply to other materials: a China-origin bracket is not blocked, and a note says why', () => {
		const r = check(lot('aluminum'), [{ ...base, origin_country: 'CN' }]);
		expect(r.findings.find((f) => f.rule === 'R1')!.result).toBe('not_applicable');
		expect(r.state).toBe('compliant');
		expect(r.notes.join(' ')).toMatch(/not restricted by DFARS 252\.225-7052/);
	});
	it('R2 pass, and gap for blanket / unsigned / undated / invoice / low confidence', () => {
		expect(res([base]).R2).toBe('pass');
		for (const r of [{ scope: 'blanket' as const }, { signed: false }, { dated: null }, { kind: 'invoice' as const }, { confidence: 0.7 }]) expect(res([{ ...base, ...r }]).R2).toBe('gap');
		expect(res([{ ...base, confidence: 0.7, confirmed_by_person: true }]).R2).toBe('pass');
	});
	it('R3 not applicable, gap and pass', () => {
		expect(res([base], lot('copper_wire')).R3).toBe('not_applicable');
		expect(res([base], lot('ndfeb_magnet', '2026-12-31')).R3).toBe('not_applicable');
		expect(res([base], lot('tungsten')).R3).toBe('gap');
		expect(res([{ ...base, upstream_stated: true }], lot('tantalum')).R3).toBe('pass');
	});
	it('outcome mapping: block > gap > pass', () => {
		expect(check(lot('ndfeb_magnet', '2026-12-01'), [{ ...base, origin_country: 'IR', scope: 'blanket' }]).state).toBe('blocked');
		expect(check(lot('smco_magnet'), [base]).word).toBe('HOLD');
		expect(check(lot(), [base]).word).toBe('RELEASE');
	});
});

const m = (over: Partial<ModelReadingT>): ModelReadingT => ({ kind: 'coc', origin_country: 'US', step_certified: null, upstream_stated: false, scope: 'lot_specific', clause_named: null, hedge_words: [], signed: true, dated: '2026-11-01', confidence: 0.95, evidence_span: 'Made in the USA.', page: 1, reason: null, steps: [], ...over });
const pages = [{ page: 1, text: 'ACME CO\nRoom 1, Kowloon, Hong Kong\nLot No.: 0151 Part MAG-1\nMade in the USA.\nQuality Manager' }];

describe('AI.origin.extract hard rules (code, after the model)', () => {
	it('invoice and packing list force origin null, "not origin proof"', () => {
		for (const kind of ['invoice', 'packing_list'] as const) {
			const g = guardReading(m({ kind }), pages);
			expect([g.reading.origin_country, g.reading.reason]).toEqual([null, 'not origin proof']);
		}
	});
	it('rejects an origin whose quote is not verbatim in the document (no invented origins)', () => {
		const g = guardReading(m({ origin_country: 'MX', evidence_span: 'Made in Mexico.' }), pages);
		expect(g.reading.origin_country).toBeNull();
		expect(g.rejected).toBe(true);
	});
	it('hedge words cap confidence at 0.75 and send to review', () => {
		const g = guardReading(m({ hedge_words: ['mainly'] }), pages);
		expect([g.reading.confidence, g.status]).toEqual([0.75, 'proposed']);
	});
	it('a second country in the paragraph caps confidence; an address line elsewhere does not', () => {
		expect(guardReading(m({}), pages).status).toBe('confirmed'); // Hong Kong is in the letterhead, not the span's paragraph
		const two = [{ page: 1, text: 'Assembled in the USA. Housing sourced from Taiwan.' }];
		expect(guardReading(m({ evidence_span: 'Assembled in the USA. Housing sourced from Taiwan.' }), two).reading.confidence).toBe(0.75);
		const step = [{ page: 1, text: 'Machined in Mexico from billet melted in the USA.' }];
		const ok = guardReading(m({ origin_country: 'MX', evidence_span: 'Machined in Mexico from billet melted in the USA.', steps: [{ step: 'melted', country: 'US', place: null }] }), step);
		expect(ok.status).toBe('confirmed');
	});
	it('scanned: verbatim check skipped, status always proposed', () => {
		const g = guardReading(m({ evidence_span: 'not in text layer' }), [{ page: 1, text: '' }], { scanned: true });
		expect([g.reading.origin_country, g.status, g.reading.scanned]).toEqual(['US', 'proposed', true]);
	});
	it('places come only from the document; R3 materials get stated=false rows for missing steps', () => {
		const g = guardReading(m({ steps: [{ step: 'produced', country: 'US', place: 'Springfield' }] }), pages);
		expect(g.reading.steps![0].place).toBeNull();
		const rows = stepsForLot(g.reading, true);
		expect(rows.filter((r) => !r.stated).map((r) => r.step)).toEqual(['mined', 'refined', 'separated', 'melted']);
	});
	it('MW.doc.match finds the lot from "Lot No.: 0151" or the part number', () => {
		expect(matchLot(pages[0].text, [{ lot_id: 'LOT-2611-0151', part_no: 'X' }])).toBe('LOT-2611-0151');
		expect(matchLot('Part MAG-1 only', [{ lot_id: 'LOT-9', part_no: 'MAG-1' }])).toBe('LOT-9');
	});
});

describe('AI.request.draft guard', () => {
	it('removes any email address the supplier does not have on file', () => {
		expect(guardDraft({ asks_for: 'x', body: 'write to sales@evil.example' }, { contact_email: null }).body).toBe('write to [email removed]');
		expect(guardDraft({ asks_for: 'x', body: 'to q@s.example' }, { contact_email: 'q@s.example' }).body).toBe('to q@s.example');
	});
});

describe('calculator defaults (EXPECTED.md)', () => {
	it('100 lots, 3 docs, 10 min, $60/h, 15%', () => {
		const r = calc(CALC_DEFAULTS);
		expect([usd(r.hand), usd(r.price), usd(r.review), usd(r.keep), r.multiple.toFixed(1)]).toEqual(['$36,000', '$3,600', '$900', '$31,500', '10.0']);
	});
	it('price floor is $300 a month', () => expect(calc({ ...CALC_DEFAULTS, lots: 10 }).price).toBe(3600));
});

describe('evidence pack JSON', () => {
	let s: Sample;
	beforeAll(async () => { s = await loadSample(); });
	const PackSchema = z.object({
		pack_id: z.string(), po_number: z.string().nullable(), build_no: z.string().nullable(), org: z.string(), ruleset_version: z.literal('2026-12-03.a'),
		built_at: z.string(), disclaimer: z.string().includes('Not a legal determination'), grade_note: z.string().includes('does not say the paper is true'),
		lots: z.array(z.object({
			lot_id: z.string(), part_no: z.string(), supplier: z.string(), origin_country: z.string().length(2), evidence_span: z.string().min(1),
			source_file: z.string().endsWith('.pdf'), page: z.number().int(), grade: z.enum(['A', 'B', 'C', 'D']),
			rules: z.array(z.object({ rule: z.string(), result: z.enum(['pass', 'not_applicable']), detail: z.string() })).length(3)
		})).min(1)
	});
	function ws() {
		const lots = s.lots.map((l) => ({ ...l, origin_country: null, state: check(l, readingsFor(s, l.lot_id)).state }));
		return { lots, supplierBy: new Map(s.suppliers.map((x) => [x.id, x])), facts: (l: any) => l, readingsFor: (id: string) => readingsFor(s, id), evaluate: (l: any, asOf?: string) => check(asOf ? { ...l, delivered_on: asOf } : l, readingsFor(s, l.lot_id)) } as any;
	}
	it('PO 4471 pack holds only compliant lots and matches the schema', () => {
		const w = ws();
		const scope = packScope(w, { po: '4471' });
		expect(scope.lots.map((l: any) => l.lot_id).sort()).toEqual(['LOT-2611-0156', 'LOT-2611-0158', 'LOT-2611-0160']);
		const p = packJson(w, 'PACK-1', scope, { po: '4471', build_no: null, org: 'Acme Motors', at: '2026-12-02T00:00:00Z' });
		expect(() => PackSchema.parse(p)).not.toThrow();
		expect(p.lots.find((l) => l.lot_id === 'LOT-2611-0156')!.grade).toBe('A');
	});
	it('a build pack refuses until every lot is compliant', () => {
		const w = ws();
		expect(() => packScope(w, { build: { id: 'B', build_no: 'B-0412', delivered_on: '2027-01-20', lot_ids: s.buildLots.map((b) => b.lot_id) } })).toThrow(/locked until every lot is compliant/);
	});
});
