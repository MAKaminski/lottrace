import { splitSubject } from '../../domain/request';
// Read-only view models for /review, /requests, /documents and /suppliers. No writes here.
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { fail } from '../http';
import { pdfPages } from '../pdf';
import { docBytes } from './docs';
import { listActivity } from './lots';
import { loadWorkspace, type ExtractionRow, type Workspace } from './workspace';

export interface Segment { text: string; hl: boolean }
export interface PaperData {
	page: number | null; total: number; segments: Segment[]; found: boolean;
	/** 'ok' = text of the stored PDF; 'quote_only' = file text unavailable, only the quoted sentence is shown. */
	source: 'ok' | 'quote_only'; scanned: boolean; error: string | null;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** Case- and whitespace-insensitive search for the quote in a page of text. */
function spanRegex(span: string | null): RegExp | null {
	const toks = norm(span ?? '').trim().split(/\s+/).filter(Boolean);
	if (!toks.length) return null;
	return new RegExp(toks.map(escapeRe).join('\\s+'), 'i');
}

function segmentsFor(text: string, span: string | null): { segments: Segment[]; found: boolean } {
	const clean = text.replace(/\n{3,}/g, '\n\n').trim().slice(0, 14000);
	const m = spanRegex(span)?.exec(norm(clean)); // norm keeps the length, so indexes still fit the original
	if (!m) return { segments: [{ text: clean, hl: false }], found: false };
	return {
		segments: [{ text: clean.slice(0, m.index), hl: false }, { text: clean.slice(m.index, m.index + m[0].length), hl: true }, { text: clean.slice(m.index + m[0].length), hl: false }].filter((s) => s.text),
		found: true
	};
}

/** Renders the page of the stored PDF that holds the quote, with the quote marked. Never throws: a missing file is a state. */
async function paperFor(ctx: Ctx, storagePath: string | null, span: string | null, pageHint: number | null): Promise<PaperData> {
	const quoteOnly = (error: string | null): PaperData => ({ page: pageHint, total: 0, segments: span ? [{ text: span, hl: true }] : [], found: false, source: 'quote_only', scanned: false, error });
	if (!storagePath) return quoteOnly('No file stored for this document.');
	try {
		const { pages, scanned } = await pdfPages(await docBytes(ctx, storagePath));
		if (!pages.length) return { ...quoteOnly('This document has no readable text (scanned).'), scanned };
		const re = spanRegex(span);
		const order = [...pages].sort((a, b) => Number(b.page === pageHint) - Number(a.page === pageHint));
		const hit = re ? order.find((p) => re.test(norm(p.text).replace(/\n{3,}/g, '\n\n'))) : undefined;
		const p = hit ?? order[0];
		const { segments, found } = segmentsFor(p.text, span);
		return { page: p.page, total: pages.length, segments, found, source: 'ok', scanned, error: null };
	} catch (e) {
		return quoteOnly(`Document could not be opened: ${(e as Error).message}`);
	}
}

const latest = (w: Workspace, doc_ref: string) => [...w.extractions].reverse().find((e) => e.doc_ref === doc_ref) ?? null;

/** FE.review.list + the page text of one selected reading, plus whether the agent paused in the last day. */
export async function reviewQueue(ctx: Ctx, id?: string | null) {
	authorize(ctx, 'FE.review.list');
	const w = await loadWorkspace(ctx);
	const reviews = w.extractions.filter((e) => e.status === 'proposed').map((e) => {
		const d = w.docBy.get(e.doc_ref);
		const l = w.lots.find((x) => x.lot_id === d?.lot_id);
		return { ...e, filename: d?.filename ?? e.doc_ref, kind: d?.kind ?? null, lot_id: d?.lot_id ?? null, part_no: l?.part_no ?? null, supplier: l ? (w.supplierBy.get(l.supplier_id)?.name ?? null) : null };
	}).reverse();
	const selected = reviews.find((r) => r.id === id) ?? reviews[0] ?? null;
	const paper = selected ? await paperFor(ctx, w.docBy.get(selected.doc_ref)?.storage_path ?? null, selected.evidence_span, selected.page) : null;
	let paused = false;
	let doneToday: { object_ref: string; action: string }[] = [];
	try {
		const { activity } = await listActivity(ctx, { limit: 100 });
		const day = Date.now() - 864e5;
		paused = activity.some((a) => /agent paused/i.test(a.action) && new Date(a.at).getTime() > day);
		const start = new Date().toISOString().slice(0, 10);
		doneToday = activity.filter((a) => String(a.at).slice(0, 10) === start && /^(accepted reading|corrected reading|marked not origin)/.test(a.action)).map((a) => ({ object_ref: a.object_ref, action: a.action }));
	} catch { /* activity is optional context */ }
	return { reviews, selected, paper, paused, doneToday };
}

/** Requests table and the selected request's draft. */
export async function listRequests(ctx: Ctx, id?: string | null) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const rows = [...w.requests].reverse().map((q) => {
		const s = w.supplierBy.get(q.supplier_id);
		return {
			id: q.id as string, lot_id: q.lot_id as string, supplier: s?.name ?? q.supplier_id as string, contact_email: s?.contact_email ?? null,
			asks_for: q.asks_for as string, state: q.state as string, body: splitSubject(q.body, q.lot_id).text,
			sent_at: (q.sent_at ?? null) as string | null, approved_at: (q.approved_at ?? null) as string | null, created_at: q.created_at as string,
			subject: splitSubject(q.body, q.lot_id).subject
		};
	});
	const order: Record<string, number> = { draft: 0, approved: 1, sent: 2, reminded: 3, answered: 4 };
	rows.sort((a, b) => (order[a.state] ?? 9) - (order[b.state] ?? 9));
	const selected = rows.find((r) => r.id === id) ?? rows.find((r) => r.state === 'draft') ?? rows[0] ?? null;
	return { requests: rows, selected };
}

/** Every origin document with its latest reading. */
export async function listDocuments(ctx: Ctx) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const documents = [...w.docs].reverse().map((d) => {
		const e = latest(w, d.doc_ref);
		return { doc_ref: d.doc_ref, filename: d.filename, kind: d.kind, lot_id: d.lot_id, origin_country: e?.origin_country ?? null, reading: e?.status ?? null, uploaded_at: d.uploaded_at };
	});
	return { documents };
}

/** One document: paper view, what the agent read, and which rules it supports for its lot. */
export async function viewDocument(ctx: Ctx, doc_ref: string) {
	authorize(ctx, 'FE.lot.view');
	const w = await loadWorkspace(ctx);
	const doc = w.docs.find((d) => d.doc_ref === doc_ref) ?? fail(404, `No document ${doc_ref}`);
	const reading: ExtractionRow | null = latest(w, doc_ref);
	const lot = w.lots.find((l) => l.lot_id === doc.lot_id) ?? null;
	const findings = lot ? w.evaluate(lot).findings.map((f) => ({ rule: f.rule, result: f.result })) : [];
	const paper = await paperFor(ctx, doc.storage_path, reading?.evidence_span ?? null, reading?.page ?? null);
	return { doc: { doc_ref: doc.doc_ref, filename: doc.filename, kind: doc.kind, lot_id: doc.lot_id, uploaded_at: doc.uploaded_at }, reading, paper, findings };
}

/** Suppliers with their lots, open gaps, request history and contact. */
export async function listSuppliers(ctx: Ctx) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const suppliers = w.suppliers.map((s) => {
		const lots = w.lots.filter((l) => l.supplier_id === s.id);
		const reqs = w.requests.filter((r) => r.supplier_id === s.id);
		const count = (st: string) => reqs.filter((r) => r.state === st).length;
		return {
			id: s.id, name: s.name, contact_email: s.contact_email, lots: lots.map((l) => l.lot_id),
			gaps: lots.filter((l) => l.state === 'needs_evidence' || l.state === 'blocked').map((l) => ({ lot_id: l.lot_id, state: l.state })),
			requests: { total: reqs.length, draft: count('draft'), open: reqs.filter((r) => ['approved', 'sent', 'reminded'].includes(r.state)).length, answered: count('answered') }
		};
	}).sort((a, b) => b.gaps.length - a.gaps.length || a.name.localeCompare(b.name));
	return { suppliers };
}
