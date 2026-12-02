// Loads an org's working set and turns extraction rows into the readings the rules take.
import { check, evaluateAsOf } from '../../domain/rules';
import type { CheckResult, ExtractionStatus, LotFacts, Reading } from '../../domain/types';
import type { Ctx } from '../ctx';
import { Repo, must } from '../repo';

export interface LotRow { lot_id: string; part_no: string; supplier_id: string; material_class: string; quantity: number; po_number: string; origin_country: string | null; state: string; delivered_on: string; received_on: string | null }
export interface ExtractionRow {
	id: string; doc_ref: string; origin_country: string | null; step_certified: string | null; upstream_stated: boolean; scope: 'lot_specific' | 'blanket' | null;
	clause_named: string | null; hedge_words: string[]; signed: boolean; dated: string | null; confidence: number; evidence_span: string | null; page: number | null;
	prompt_version: string; status: ExtractionStatus; scanned: boolean; reviewed_by: string | null; reviewed_at: string | null; created_at: string;
}
export interface SupplierRow { id: string; name: string; contact_email: string | null }
export interface DocRow { doc_ref: string; lot_id: string | null; filename: string; storage_path: string; sha256: string; kind: string | null; uploaded_at: string }

export function toReading(e: ExtractionRow, doc: DocRow | undefined): Reading {
	return {
		filename: doc?.filename, kind: (doc?.kind ?? 'other') as Reading['kind'], origin_country: e.origin_country, step_certified: e.step_certified,
		upstream_stated: e.upstream_stated, scope: e.scope ?? 'blanket', clause_named: e.clause_named, hedge_words: e.hedge_words ?? [],
		signed: e.signed, dated: e.dated, confidence: Number(e.confidence), evidence_span: e.evidence_span, page: e.page,
		confirmed_by_person: e.status === 'confirmed' && !!e.reviewed_by, scanned: e.scanned,
		reason: (doc?.kind === 'invoice' || doc?.kind === 'packing_list') ? 'not origin proof' : null
	};
}

export async function loadWorkspace(ctx: Ctx) {
	const repo = new Repo(ctx);
	const res = await Promise.all([
		repo.sel('lot').order('lot_id'), repo.sel('supplier'), repo.sel('part'),
		repo.sel('origin_doc').order('uploaded_at'), repo.sel('extraction').order('created_at'), repo.sel('request').order('created_at')
	]);
	const lots: LotRow[] = must(res[0], 'lots');
	const suppliers: SupplierRow[] = must(res[1], 'suppliers');
	const parts: { part_no: string; description: string }[] = must(res[2], 'parts');
	const docs: DocRow[] = must(res[3], 'documents');
	const extractions: ExtractionRow[] = must(res[4], 'readings');
	const requests: Record<string, any>[] = must(res[5], 'requests');
	const docBy = new Map(docs.map((d) => [d.doc_ref, d]));
	const supplierBy = new Map(suppliers.map((s) => [s.id, s]));
	const partBy = new Map(parts.map((p) => [p.part_no, p]));
	const readingsFor = (lot_id: string) =>
		extractions.filter((e) => docBy.get(e.doc_ref)?.lot_id === lot_id && e.status !== 'not_origin' && e.status !== 'failed').map((e) => toReading(e, docBy.get(e.doc_ref)));
	const facts = (l: LotRow): LotFacts => ({ lot_id: l.lot_id, part_no: l.part_no, material_class: l.material_class, delivered_on: l.delivered_on });
	const evaluate = (l: LotRow, asOf?: string): CheckResult => (asOf ? evaluateAsOf(facts(l), readingsFor(l.lot_id), asOf) : check(facts(l), readingsFor(l.lot_id)));
	return { repo, lots, suppliers, parts, docs, extractions, requests, docBy, supplierBy, partBy, readingsFor, facts, evaluate };
}
export type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;

/** "Next step" column on /lots. */
export function nextStep(w: Workspace, l: LotRow): { label: string; href: string | null } {
	const docs = w.docs.filter((d) => d.lot_id === l.lot_id);
	if (!docs.length) return { label: 'Upload the supplier document', href: '/import' };
	const ex = w.extractions.filter((e) => docs.some((d) => d.doc_ref === e.doc_ref));
	if (ex.some((e) => e.status === 'proposed')) return { label: 'Review the reading', href: '/review' };
	if (l.state === 'blocked') return { label: 'Find another source', href: null };
	if (l.state === 'packed') return { label: 'Packed', href: `/packs/${l.po_number}` };
	if (l.state === 'compliant') {
		const confirmed = ex.find((e) => e.reviewed_by && e.status === 'confirmed');
		return confirmed ? { label: 'Reading confirmed by a person', href: `/lots/${l.lot_id}` } : { label: 'Pack ready', href: `/packs/${l.po_number}` };
	}
	if (l.state === 'needs_evidence') {
		const req = [...w.requests].reverse().find((r) => r.lot_id === l.lot_id);
		if (!req) return { label: 'Draft a supplier request', href: `/lots/${l.lot_id}` };
		if (req.state === 'draft') return { label: 'Approve drafted request', href: '/requests' };
		if (req.state === 'answered') return { label: 'Answer received; read it', href: `/lots/${l.lot_id}` };
		return { label: `Supplier asked ${String(req.sent_at ?? req.approved_at ?? '').slice(0, 10)}`, href: '/requests' };
	}
	return { label: 'Waiting for the agent', href: null };
}
