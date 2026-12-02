// Golden readings for the nine sample documents: what AI.origin.extract must return
// (EXPECTED.md is the answer key). Used by the seed (as the demo's stored readings),
// by the pipeline replay test, and as the first nine cases of the extractor eval.
import type { ModelReadingT } from '../src/lib/domain/extract';

export interface GoldenDoc {
	filename: string;
	doc_ref: string;
	lot_id: string;
	expect: { origin_country: string | null; review: boolean; kind: ModelReadingT['kind'] };
	reading: ModelReadingT;
}

const base = { step_certified: null, clause_named: null, hedge_words: [], reason: null, page: 1 } as const;

export const GOLDEN: GoldenDoc[] = [
	{
		filename: 'mill-cert-carroll-0156.pdf', doc_ref: 'DOC-0156-MTR', lot_id: 'LOT-2611-0156',
		expect: { origin_country: 'US', review: false, kind: 'mill_cert' },
		reading: { ...base, kind: 'mill_cert', origin_country: 'US', step_certified: 'melted, drawn', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-11-12', confidence: 0.97,
			evidence_span: 'This material was melted and drawn in Carrollton, Georgia, USA.',
			steps: [{ step: 'melted', country: 'US', place: 'Carrollton' }, { step: 'produced', country: 'US', place: 'Carrollton' }], hedge_words: [] }
	},
	{
		filename: 'coc-sonora-0158.pdf', doc_ref: 'DOC-0158-COC', lot_id: 'LOT-2611-0158',
		expect: { origin_country: 'MX', review: false, kind: 'coc' },
		reading: { ...base, kind: 'coc', origin_country: 'MX', step_certified: 'machined', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-11-08', confidence: 0.93,
			evidence_span: 'Machined in Hermosillo, Mexico from billet melted in the USA.',
			steps: [{ step: 'melted', country: 'US', place: null }, { step: 'produced', country: 'MX', place: 'Hermosillo' }], hedge_words: [] }
	},
	{
		filename: 'coc-rhein-0160.pdf', doc_ref: 'DOC-0160-COC', lot_id: 'LOT-2611-0160',
		expect: { origin_country: 'DE', review: false, kind: 'coc' },
		reading: { ...base, kind: 'coc', origin_country: 'DE', step_certified: 'manufactured', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-11-03', confidence: 0.95,
			evidence_span: 'Manufactured in Schweinfurt, Germany.',
			steps: [{ step: 'produced', country: 'DE', place: 'Schweinfurt' }], hedge_words: [] }
	},
	{
		filename: 'coc-penang-0143.pdf', doc_ref: 'DOC-0143-COC', lot_id: 'LOT-2611-0143',
		expect: { origin_country: 'MY', review: false, kind: 'coc' },
		reading: { ...base, kind: 'coc', origin_country: 'MY', step_certified: 'sintered, magnetized', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-11-18', confidence: 0.94,
			evidence_span: 'Country of origin: Malaysia. Magnets sintered and magnetized at our Penang facility.',
			steps: [{ step: 'produced', country: 'MY', place: 'Penang' }], hedge_words: [] }
	},
	{
		filename: 'letter-kestrel-dfars.pdf', doc_ref: 'DOC-0142-LTR', lot_id: 'LOT-2611-0142',
		expect: { origin_country: 'JP', review: true, kind: 'letter' },
		reading: { ...base, kind: 'letter', origin_country: 'JP', upstream_stated: false, scope: 'blanket', signed: true, dated: '2025-03-14', confidence: 0.9,
			clause_named: null, hedge_words: ['regarded as', 'mainly'],
			evidence_span: 'Magnets are mainly produced at our Kawasaki plant in Japan, a qualifying country.',
			steps: [{ step: 'produced', country: 'JP', place: 'Kawasaki' }] }
	},
	{
		filename: 'letter-allegheny-smco.pdf', doc_ref: 'DOC-0170-LTR', lot_id: 'LOT-2611-0170',
		expect: { origin_country: 'US', review: true, kind: 'letter' },
		reading: { ...base, kind: 'letter', origin_country: 'US', step_certified: 'alloy melted', upstream_stated: false, scope: 'blanket', signed: true, dated: '2023-06-02', confidence: 0.85,
			clause_named: 'DFARS 225.7018', hedge_words: ['to the best of our knowledge'],
			evidence_span: 'Allegheny Magnet Corporation melts its samarium-cobalt magnet alloys in the United States',
			steps: [{ step: 'melted', country: 'US', place: null }] }
	},
	{
		filename: 'coc-hsinchu-0163.pdf', doc_ref: 'DOC-0163-COC', lot_id: 'LOT-2611-0163',
		expect: { origin_country: 'TW', review: true, kind: 'coc' },
		reading: { ...base, kind: 'coc', origin_country: 'TW', step_certified: 'fabricated, assembled', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-11-20', confidence: 0.88,
			evidence_span: 'Boards fabricated and assembled in Taiwan. Laminate sourced from our approved vendor in Kunshan, China.',
			reason: 'laminate from a second country', steps: [{ step: 'produced', country: 'TW', place: 'Hsinchu' }], hedge_words: [] }
	},
	{
		filename: 'coc-harbor-0151.pdf', doc_ref: 'DOC-0151-COC', lot_id: 'LOT-2611-0151',
		expect: { origin_country: 'CN', review: false, kind: 'coc' },
		reading: { ...base, kind: 'coc', origin_country: 'CN', step_certified: 'manufactured', upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-10-29', confidence: 0.96,
			evidence_span: 'Manufactured by our partner factory in Ningbo, Zhejiang, China.',
			steps: [{ step: 'produced', country: 'CN', place: 'Ningbo' }], hedge_words: [] }
	},
	{
		filename: 'invoice-harbor-4466.pdf', doc_ref: 'DOC-0151-INV', lot_id: 'LOT-2611-0151',
		expect: { origin_country: null, review: false, kind: 'invoice' },
		reading: { ...base, kind: 'invoice', origin_country: null, upstream_stated: false, scope: 'lot_specific', signed: true, dated: '2026-10-30', confidence: 0.95,
			evidence_span: null, reason: 'not origin proof', steps: [], hedge_words: [] }
	}
];
