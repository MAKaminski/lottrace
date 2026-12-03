// MW.doc.add, AI.origin.extract (+ MW.doc.match), AI.request.draft, MW.request.approve, MW.answer.receive.
import { createHash, randomBytes } from 'node:crypto';
import { guardReading, matchLot, stepsForLot, cacheKey, PROMPT_VERSION } from '../../domain/extract';
import { UPSTREAM_CLASSES, ASK_R2, ASK_R3 } from '../../domain/rules';
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { fail } from '../http';
import { must } from '../repo';
import { adminClient } from '../supabase';
import { pdfPages } from '../pdf';
import { AgentPaused, draftRequest as aiDraft, extractReading, MODEL } from '../ai';
import { sha256 } from '../auth';
import { evaluateLot } from './lots';
import { splitSubject } from '../../domain/request';
import { loadWorkspace } from './workspace';

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const CUI_TICK = 'This document is not export-controlled or CUI';

function isPdf(b: Uint8Array) {
	return b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF
}

/** MW.doc.add — store a PDF in the private `docs` bucket and record it. */
export async function addDoc(ctx: Ctx, file: { name: string; bytes: Uint8Array }, opts: { lot_id?: string | null; cuiTicked: boolean }) {
	authorize(ctx, 'MW.doc.add');
	if (!opts.cuiTicked) fail(400, `Tick "${CUI_TICK}" before uploading.`);
	if (!isPdf(file.bytes)) fail(400, 'Only PDF files are accepted.');
	if (file.bytes.length > MAX_PDF_BYTES) fail(413, 'PDF is over 10 MB.');
	const w = await loadWorkspace(ctx);
	if (opts.lot_id && !w.lots.some((l) => l.lot_id === opts.lot_id)) fail(404, `No lot ${opts.lot_id}`);
	const sha = createHash('sha256').update(file.bytes).digest('hex');
	const existing = w.docs.find((d) => d.sha256 === sha);
	if (existing) return { doc_ref: existing.doc_ref, duplicate: true };
	const doc_ref = `DOC-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;
	const path = `${ctx.orgId}/${doc_ref}.pdf`;
	const up = await adminClient().storage.from('docs').upload(path, file.bytes, { contentType: 'application/pdf', upsert: false });
	if (up.error) fail(500, `storage: ${up.error.message}`);
	must(await w.repo.ins('origin_doc', { doc_ref, lot_id: opts.lot_id ?? null, filename: file.name.slice(0, 200), storage_path: path, sha256: sha }), 'document');
	await w.repo.log(`uploaded document (${CUI_TICK}: ticked)`, doc_ref);
	return { doc_ref, duplicate: false };
}

export async function docBytes(ctx: Ctx, storage_path: string): Promise<Uint8Array> {
	if (!storage_path.startsWith(`${ctx.orgId}/`)) fail(403, 'Not your document');
	const r = await adminClient().storage.from('docs').download(storage_path);
	if (r.error || !r.data) fail(404, `Document file missing: ${r.error?.message ?? ''}`);
	return new Uint8Array(await r.data!.arrayBuffer());
}

/**
 * AI.origin.extract: PDF → text (rule) → reading (judgment) → hard rules (rule) → match lot (rule)
 * → lot_steps → MW.lot.evaluate (rule) → AI.request.draft if needs_evidence (judgment).
 */
export async function extractDoc(ctx: Ctx, doc_ref: string) {
	authorize(ctx, 'AI.origin.extract');
	const w = await loadWorkspace(ctx);
	const doc = w.docs.find((d) => d.doc_ref === doc_ref) ?? fail(404, `No document ${doc_ref}`);
	const key = await cacheKey(doc.sha256, MODEL);
	const cached = w.extractions.find((e) => (e as any).cache_key === key && e.status !== 'failed');
	if (cached) return { doc_ref, cached: true, extraction_id: cached.id, status: cached.status, lot_id: doc.lot_id };

	const bytes = await docBytes(ctx, doc.storage_path);
	const { pages, scanned } = await pdfPages(bytes);
	const candidates = (doc.lot_id ? w.lots.filter((l) => l.lot_id === doc.lot_id) : w.lots).map((l) => ({ lot_id: l.lot_id, part_no: l.part_no }));
	let reading;
	try {
		reading = (await extractReading({ pages, candidates, scannedPdf: scanned ? bytes : undefined })).reading;
	} catch (e) {
		if (e instanceof AgentPaused) {
			await w.repo.log('agent paused: model did not answer after two retries', doc_ref, { actor_kind: 'agent' });
			fail(503, e.message, { paused: true, doc_ref });
		}
		throw e;
	}
	const g = guardReading(reading, pages, { filename: doc.filename, scanned });
	const lot_id = doc.lot_id ?? matchLot(pages.map((p) => p.text).join('\n'), w.lots);
	if (lot_id && !doc.lot_id) must(await w.repo.upd('origin_doc', { lot_id }).eq('doc_ref', doc_ref), 'match');
	must(await w.repo.upd('origin_doc', { kind: g.reading.kind }).eq('doc_ref', doc_ref), 'kind');
	const id = `EXT-${Date.now().toString(36).toUpperCase()}`;
	const r = g.reading;
	must(await w.repo.ins('extraction', {
		id, doc_ref, origin_country: r.origin_country, step_certified: r.step_certified ?? null, upstream_stated: r.upstream_stated, scope: r.scope,
		clause_named: r.clause_named ?? null, hedge_words: r.hedge_words ?? [], signed: r.signed, dated: r.dated, confidence: r.confidence,
		evidence_span: r.evidence_span, page: r.page ?? null, prompt_version: PROMPT_VERSION, status: g.status, scanned, cache_key: key
	}), 'reading');
	await w.repo.log(`read document: ${r.origin_country ?? 'no origin'} (${g.status}${scanned ? ', scanned' : ''})`, doc_ref, { actor_kind: 'agent', detail: g.notes.join('; ') || undefined });

	let evaluated: Awaited<ReturnType<typeof evaluateLot>> | null = null;
	let drafted: Awaited<ReturnType<typeof draftRequest>> | null = null;
	if (lot_id) {
		const lot = w.lots.find((l) => l.lot_id === lot_id)!;
		// Steps: places only from the quoted document.
		const steps = stepsForLot(r, UPSTREAM_CLASSES.has(lot.material_class));
		if (steps.length && r.origin_country !== null) {
			must(await w.repo.del('lot_step').eq('lot_id', lot_id).is('extraction_id', null).eq('stated', false), 'clear unknowns');
			const base = (must(await w.repo.sel('lot_step', 'seq').eq('lot_id', lot_id), 'steps') as { seq: number }[]).reduce((m, s) => Math.max(m, s.seq), 0);
			must(await w.repo.ins('lot_step', steps.map((s, i) => ({ lot_id, seq: base + i + 1, step: s.step, country: s.country, place: s.place, stated: s.stated, extraction_id: s.stated ? id : null }))), 'steps');
		}
		if (lot.state === 'received') {
			must(await w.repo.upd('lot', { state: 'extracted' }).eq('lot_id', lot_id), 'extracted');
			await w.repo.log('extracted', lot_id, { actor_kind: 'agent' });
		}
		evaluated = await evaluateLot(ctx, lot_id);
		if (evaluated.state === 'needs_evidence' && !w.requests.some((q) => q.lot_id === lot_id && q.state !== 'answered')) {
			try {
				drafted = await draftRequest(ctx, lot_id);
			} catch (e) {
				if (!(e instanceof Error && 'status' in e)) console.error('draft after extract', e);
			}
		}
	}
	return { doc_ref, cached: false, extraction_id: id, status: g.status, scanned, notes: g.notes, lot_id, state: evaluated?.state ?? null, request: drafted?.id ?? null };
}

/** AI.request.draft — asks only for the facts the failing rules need; never invents an address. */
export async function draftRequest(ctx: Ctx, lot_id: string) {
	authorize(ctx, 'AI.request.draft');
	const w = await loadWorkspace(ctx);
	const lot = w.lots.find((l) => l.lot_id === lot_id) ?? fail(404, `No lot ${lot_id}`);
	const result = w.evaluate(lot);
	if (result.state !== 'needs_evidence') fail(409, `Lot ${lot_id} is ${result.state}; nothing to ask for.`);
	const missing = result.ask_supplier_for;
	const supplier = w.supplierBy.get(lot.supplier_id)!;
	let asks_for: string, body: string;
	try {
		({ asks_for, body } = await aiDraft({
			lot_id, part_no: lot.part_no, po_number: lot.po_number, supplier: supplier.name, contact_email: supplier.contact_email, missing,
			evidence: result.evidence.map((e) => ({ filename: e.filename, span: e.evidence_span })), team: `${ctx.orgName} receiving quality`
		}));
	} catch (e) {
		if (e instanceof AgentPaused) fail(503, e.message, { paused: true });
		throw e;
	}
	const id = `REQ-${Date.now().toString(36).toUpperCase()}`;
	must(await w.repo.ins('request', { id, lot_id, supplier_id: lot.supplier_id, asks_for: missing.join('; ') || asks_for, body, state: 'draft' }), 'request');
	await w.repo.log('drafted request', id, { actor_kind: 'agent', detail: lot_id });
	return { id, lot_id, asks_for: missing, body, state: 'draft' };
}

export const ANSWER_DAYS = 30;

/** MW.request.approve — mints the single-use answer link; the person sends the text from their own mail. */
export async function approveRequest(ctx: Ctx, id: string, opts: { yes: boolean; markSent?: boolean; appUrl: string }) {
	authorize(ctx, 'MW.request.approve');
	if (!opts.yes) fail(400, 'Confirm with yes: approving a request is a human decision.');
	const w = await loadWorkspace(ctx);
	const q = w.requests.find((r) => r.id === id) ?? fail(404, `No request ${id}`);
	if (opts.markSent) {
		if (q.state !== 'approved' && q.state !== 'sent') fail(409, 'Approve the request first.');
		must(await w.repo.upd('request', { state: 'sent', sent_at: new Date().toISOString() }).eq('id', id), 'sent');
		await w.repo.log('confirmed request sent', id);
		return { id, state: 'sent' };
	}
	if (q.state !== 'draft') fail(409, `Request is already ${q.state}.`);
	const token = randomBytes(32).toString('base64url');
	const expires = new Date(Date.now() + ANSWER_DAYS * 864e5).toISOString();
	must(await w.repo.upd('request', { state: 'approved', approved_by: ctx.userId, approved_at: new Date().toISOString(), answer_token_hash: await sha256(token), answer_expires_at: expires }).eq('id', id), 'approve');
	await w.repo.log('approved request', id);
	const supplier = w.supplierBy.get(q.supplier_id);
	const link = `${opts.appUrl}/r/${token}`;
	const { subject, text: bodyText } = splitSubject(q.body, q.lot_id);
	const text = `${bodyText}\n\nUpload the PDF here (one file, link valid ${ANSWER_DAYS} days): ${link}`;
	const mailto = `mailto:${supplier?.contact_email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
	return { id, state: 'approved', link, text, mailto, expires_at: expires };
}

/** Answer-link lookup: valid, unexpired, unused. Anything else is 410. Runs with no account. */
export async function answerContext(token: string): Promise<{ ctx: Ctx; request: Record<string, any> }> {
	const db = adminClient();
	const { data } = await db.from('request').select('*, org:org_id (name, is_demo)').eq('answer_token_hash', await sha256(token)).maybeSingle();
	if (!data) fail(410, 'This link is no longer valid.');
	if (data.state === 'answered' || data.answered_doc_ref) fail(410, 'This link has already been used. Thank you.');
	if (!data.answer_expires_at || new Date(data.answer_expires_at) < new Date()) fail(410, 'This link has expired.');
	const org = data.org as { name: string; is_demo: boolean };
	if (org.is_demo) fail(410, 'Answer links are disabled in the demo.');
	const ctx: Ctx = { kind: 'supplier', orgId: data.org_id, orgName: org.name, isDemo: false, role: 'supplier', userId: null, actorLabel: 'supplier', db };
	return { ctx, request: data };
}

/** MW.answer.receive — one PDF, then the link stops working. */
export async function receiveAnswer(token: string, file: { name: string; bytes: Uint8Array }, cuiTicked: boolean) {
	const { ctx, request } = await answerContext(token);
	authorize(ctx, 'MW.answer.receive');
	if (!cuiTicked) fail(400, `Tick "${CUI_TICK}" before uploading.`);
	if (!isPdf(file.bytes)) fail(400, 'Only a PDF is accepted.');
	if (file.bytes.length > MAX_PDF_BYTES) fail(413, 'PDF is over 10 MB.');
	// Claim the token first (single use even under a double submit).
	const claim = await ctx.db.from('request').update({ state: 'answered' }).eq('org_id', ctx.orgId).eq('id', request.id).neq('state', 'answered').select('id');
	if (claim.error || !claim.data?.length) fail(410, 'This link has already been used. Thank you.');
	const sha = createHash('sha256').update(file.bytes).digest('hex');
	const doc_ref = `DOC-${Date.now().toString(36).toUpperCase()}-S`;
	const path = `${ctx.orgId}/${doc_ref}.pdf`;
	const up = await ctx.db.storage.from('docs').upload(path, file.bytes, { contentType: 'application/pdf' });
	if (up.error) fail(500, `storage: ${up.error.message}`);
	const { Repo } = await import('../repo');
	const repo = new Repo(ctx);
	must(await repo.ins('origin_doc', { doc_ref, lot_id: request.lot_id, filename: file.name.slice(0, 200), storage_path: path, sha256: sha }), 'document');
	must(await repo.upd('request', { answered_doc_ref: doc_ref }).eq('id', request.id), 'answered');
	await repo.log(`supplier uploaded answer (${CUI_TICK}: ticked)`, request.id, { actor_kind: 'supplier', detail: doc_ref });
	// Run extract and evaluate inline, with the agent identity.
	const agentCtx: Ctx = { ...ctx, kind: 'key', role: 'agent', actorLabel: 'supplier answer' };
	let state: string | null = null;
	try {
		const r = await extractDoc(agentCtx, doc_ref);
		state = 'state' in r ? (r.state ?? null) : null;
	} catch (e) {
		console.error('answer extract', e);
	}
	return { ok: true, doc_ref, state };
}

export const ASKS = { R2: ASK_R2, R3: ASK_R3 };
