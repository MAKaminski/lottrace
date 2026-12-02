import { beforeAll, describe, expect, it } from 'vitest';
import { loadSample } from '../sample-loader';
import { readingsFor, type Sample } from '../../src/lib/domain/sample';
import { check, disposition, sweep } from '../../src/lib/domain/rules';
import { rollUp } from '../../src/lib/domain/build';
import { buildTrace } from '../../src/lib/domain/trace';

let s: Sample;
beforeAll(async () => { s = await loadSample(); });
const facts = (id: string) => { const l = s.lots.find((x) => x.lot_id === id)!; return { ...l }; };
const all = () => s.lots.map((l) => ({ lot: facts(l.lot_id), readings: readingsFor(s, l.lot_id) }));

describe('EXPECTED.md on the sample set', () => {
	it('lot list as of 2027-01-01: 4 / 3 / 1', () => {
		const st = Object.fromEntries(s.lots.map((l) => [l.lot_id.slice(-4), check(facts(l.lot_id), readingsFor(s, l.lot_id)).state]));
		expect(st).toEqual({ '0142': 'needs_evidence', '0143': 'needs_evidence', '0151': 'blocked', '0156': 'compliant', '0158': 'compliant', '0160': 'compliant', '0163': 'compliant', '0170': 'needs_evidence' });
	});
	it('sweep today 5/2/1, from 2027-01-01 4/3/1, both sum to 8', () => {
		const today = sweep(all(), '2026-12-02').counts, later = sweep(all(), '2027-01-01').counts;
		expect(today).toEqual({ compliant: 5, needs_evidence: 2, blocked: 1 });
		expect(later).toEqual({ compliant: 4, needs_evidence: 3, blocked: 1 });
	});
	it('0143 fails R3; 0142 and 0170 fail R2 and R3', () => {
		const fails = (id: string) => check(facts(id), readingsFor(s, id)).findings.filter((f) => f.result === 'gap').map((f) => f.rule);
		expect(fails('LOT-2611-0143')).toEqual(['R3']);
		expect(fails('LOT-2611-0142')).toEqual(['R2', 'R3']);
		expect(fails('LOT-2611-0170')).toEqual(['R2', 'R3']);
	});
	it('readings: invoice gives origin_country null; review set is 0142 and 0170', () => {
		const inv = s.extractions.find((e) => e.filename === 'invoice-harbor-4466.pdf')!;
		expect(inv.reading.origin_country).toBeNull();
		expect(inv.reading.reason).toBe('not origin proof');
		expect(s.extractions.filter((e) => e.status === 'proposed').map((e) => e.lot_id).sort()).toEqual(['LOT-2611-0142', 'LOT-2611-0170']);
		const hsinchu = s.extractions.find((e) => e.lot_id === 'LOT-2611-0163')!;
		expect(hsinchu.reading.confidence).toBeLessThan(0.8); // review, then accepted
		expect(hsinchu.confirmed_by_person).toBe(true);
		const sonora = s.extractions.find((e) => e.lot_id === 'LOT-2611-0158')!;
		expect(sonora.status).toBe('confirmed');
	});
	it('evidence grades', () => {
		const g = Object.fromEntries(s.lots.map((l) => [l.lot_id.slice(-4), check(facts(l.lot_id), readingsFor(s, l.lot_id)).evidence_grade]));
		expect(g).toEqual({ '0156': 'A', '0158': 'B', '0160': 'B', '0143': 'B', '0151': 'B', '0163': 'B', '0142': 'C', '0170': 'C' });
	});
	it('dock disposition as of 2027-01-01', () => {
		const w = (id: string) => disposition(facts(id), readingsFor(s, id), '2027-01-01').word;
		expect([w('LOT-2611-0156'), w('LOT-2611-0143'), w('LOT-2611-0151')]).toEqual(['RELEASE', 'HOLD', 'REJECT']);
		expect(disposition(facts('LOT-2611-0156'), [], '2027-01-01')).toMatchObject({ word: 'HOLD', reason: 'No document received' });
	});
	it('build B-0412: HOLD, 2 of 6 lots, not packable', () => {
		const b = s.builds.find((x) => x.build_no === 'B-0412')!;
		const ids = s.buildLots.filter((x) => x.build_id === b.id).map((x) => x.lot_id);
		const r = rollUp(b.delivered_on, ids.map((id) => ({ lot: facts(id), readings: readingsFor(s, id) })));
		expect(r).toMatchObject({ word: 'HOLD', summary: '2 of 6 lots', packable: false });
	});
	it('trace PO 4471: 5 lots, 7 stated, 2 unstated', () => {
		const lots = s.lots.filter((l) => l.po_number === '4471').map((l) => ({ ...l, state: '', findings: check(facts(l.lot_id), readingsFor(s, l.lot_id)).findings }));
		const t = buildTrace('4471', lots, s.lotSteps, s.sites);
		expect(t.counts).toEqual({ lots: 5, stated: 7, unstated: 2 });
		expect(t.lots.flatMap((l) => l.steps).filter((x) => !x.stated).every((x) => x.point === null)).toBe(true);
	});
});
