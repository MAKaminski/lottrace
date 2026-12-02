// The sample workspace ("Acme Motors"), built from fixtures/sample/*.csv and the golden readings.
// Pure function of its inputs so tests, the seed SQL generator and the pipeline replay share one source.
import { csvObjects } from './csv';
import { guardReading, type PageText } from './extract';
import type { GoldenDoc } from '../../../evals/golden';
import type { ExtractionStatus, MaterialClass, Reading } from './types';

export const DEMO_ORG = { id: '00000000-0000-4000-8000-00000000ac3e', name: 'Acme Motors', is_demo: true };
export const SAMPLE_DELIVERED_ON = '2027-01-01';
export const SAMPLE_USER = 'J. Ortiz';

export interface SampleFiles { lots: string; sites: string; lotSteps: string; builds: string }

export interface SampleExtraction {
	id: string; doc_ref: string; lot_id: string; filename: string; reading: Reading; status: ExtractionStatus;
	confirmed_by_person: boolean; notes: string[];
}

export function buildSample(files: SampleFiles, golden: GoldenDoc[], docText: Record<string, PageText[]>) {
	const lotRows = csvObjects(files.lots);
	const suppliers = [...new Set(lotRows.map((r) => r.supplier))].map((name, i) => ({
		id: `SUP-${String(i + 1).padStart(3, '0')}`, name, contact_email: null as string | null
	}));
	const supplierId = (name: string) => suppliers.find((s) => s.name === name)!.id;
	const lots = lotRows.map((r) => ({
		lot_id: r.lot_id, part_no: r.part_no, supplier_id: supplierId(r.supplier), supplier: r.supplier,
		material_class: r.material_class as MaterialClass, quantity: Number(r.quantity), po_number: r.po_number,
		delivered_on: SAMPLE_DELIVERED_ON, received_on: null as string | null
	}));
	const parts = lots.map((l) => ({ part_no: l.part_no, description: PART_DESCRIPTIONS[l.part_no] ?? l.part_no }));

	const sites = csvObjects(files.sites).map((s) => ({
		id: s.site_id, supplier_id: s.supplier ? supplierId(s.supplier) : null, name: s.name, city: s.city, country: s.country,
		lat: Number(s.lat), lon: Number(s.lon), is_own: s.is_own === 'true'
	}));

	const docs = golden.map((g) => ({ doc_ref: g.doc_ref, lot_id: g.lot_id, filename: g.filename, kind: g.reading.kind }));

	// Stored readings: the golden model output passed through the same hard rules as production.
	// Seed state (EXPECTED.md): 0163 accepted by the sample user; 0142 and 0170 waiting in /review.
	const extractions: SampleExtraction[] = golden.map((g, i) => {
		const pages = docText[g.filename] ?? [];
		const gr = guardReading(g.reading, pages, { filename: g.filename });
		const accepted = g.lot_id === 'LOT-2611-0163';
		return {
			id: `EXT-${String(i + 1).padStart(3, '0')}`, doc_ref: g.doc_ref, lot_id: g.lot_id, filename: g.filename,
			reading: { ...gr.reading, confirmed_by_person: accepted }, status: accepted ? 'confirmed' : gr.status,
			confirmed_by_person: accepted, notes: gr.notes
		};
	});

	const lotSteps = csvObjects(files.lotSteps).map((s, i) => ({
		id: `STEP-${String(i + 1).padStart(3, '0')}`, lot_id: s.lot_id, seq: Number(s.seq), step: s.step,
		site_id: s.site_id || null, country: s.country || null, stated: s.stated === 'true',
		extraction_id: s.source_doc ? extractions.find((e) => e.filename === s.source_doc && e.lot_id === s.lot_id)?.id ?? null : null
	}));

	const buildRows = csvObjects(files.builds);
	const builds = [...new Set(buildRows.map((b) => b.build_no))].map((no, i) => {
		const r = buildRows.find((b) => b.build_no === no)!;
		return { id: `BLD-${String(i + 1).padStart(3, '0')}`, build_no: no, part_no: r.part_no, description: r.description, quantity: Number(r.quantity), customer_order: r.customer_order, delivered_on: r.delivered_on };
	});
	const buildLots = buildRows.map((b) => ({ build_id: builds.find((x) => x.build_no === b.build_no)!.id, lot_id: b.lot_id }));
	for (const b of builds) if (!parts.find((p) => p.part_no === b.part_no)) parts.push({ part_no: b.part_no, description: b.description });

	return { org: DEMO_ORG, suppliers, parts, lots, sites, docs, extractions, lotSteps, builds, buildLots };
}
export type Sample = ReturnType<typeof buildSample>;

export const PART_DESCRIPTIONS: Record<string, string> = {
	'MAG-N48SH-ARC-12': 'NdFeB magnet', 'MAG-N42-RING-08': 'NdFeB magnet', 'MAG-N52-BLOCK-20': 'NdFeB magnet',
	'CU-WIRE-AWG22': 'Copper magnet wire', 'HSG-6061-M28': '6061 housing', 'BRG-608-ZZ': 'Bearing 608-ZZ',
	'ESC-40A-PCB': 'ESC circuit board', 'MAG-SMCO-DISC-06': 'SmCo magnet'
};

/** Readings on file for a lot, the way MW.lot.evaluate assembles them from extraction rows. */
export function readingsFor(sample: Sample, lot_id: string): Reading[] {
	return sample.extractions.filter((e) => e.lot_id === lot_id && e.status !== 'not_origin' && e.status !== 'failed').map((e) => e.reading);
}
