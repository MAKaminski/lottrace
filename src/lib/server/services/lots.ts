// Services behind the lot, rule, review, activity, dock, trace and build registry entries.
// Each function: authorize → load → rule steps → (writes + one activity row per transition).
import { RULESET, sweep as runSweep, disposition as dispo, WORD } from '../../domain/rules';
import { importLots as parseLots, importPurchaseOrders, importBuilds as parseBuilds } from '../../domain/importers';
import { rollUp, GRADE_LINE } from '../../domain/build';
import { buildTrace } from '../../domain/trace';
import type { CheckResult, Outcome } from '../../domain/types';
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { fail } from '../http';
import { must } from '../repo';
import { loadWorkspace, nextStep, type LotRow, type Workspace } from './workspace';

export const SAMPLE_AS_OF = '2027-01-01';
const today = () => new Date().toISOString().slice(0, 10);

function lotSummary(w: Workspace, l: LotRow) {
	const part = w.partBy.get(l.part_no);
	return {
		lot_id: l.lot_id, part_no: l.part_no, material: part?.description ?? l.part_no, material_class: l.material_class,
		supplier: w.supplierBy.get(l.supplier_id)?.name ?? l.supplier_id, supplier_id: l.supplier_id, origin_country: l.origin_country,
		state: l.state, po_number: l.po_number, quantity: l.quantity, delivered_on: l.delivered_on, received_on: l.received_on, next: nextStep(w, l)
	};
}

/** FE.lot.list */
export async function listLots(ctx: Ctx, opts: { state?: string } = {}) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const all = w.lots.map((l) => lotSummary(w, l));
	const counts = { all: all.length, compliant: 0, needs_evidence: 0, blocked: 0, received: 0, extracted: 0, packed: 0 } as Record<string, number>;
	for (const l of all) counts[l.state] = (counts[l.state] ?? 0) + 1;
	const reviews = w.extractions.filter((e) => e.status === 'proposed').length;
	const drafts = w.requests.filter((r) => r.state === 'draft').length;
	const agentRead = w.extractions.length;
	const agentDrafted = w.requests.length;
	return {
		lots: opts.state ? all.filter((l) => l.state === opts.state) : all,
		counts, reviews, drafts, agentRead, agentDrafted, rulesChecked: 3, ruleset: RULESET,
		asOfNote: `Shown under the rule set for deliveries from ${SAMPLE_AS_OF}`
	};
}

/** FE.lot.view */
export async function viewLot(ctx: Ctx, lot_id: string) {
	authorize(ctx, 'FE.lot.view');
	const w = await loadWorkspace(ctx);
	const l = w.lots.find((x) => x.lot_id === lot_id) ?? fail(404, `No lot ${lot_id}`);
	const result = w.evaluate(l);
	const docs = w.docs.filter((d) => d.lot_id === lot_id);
	const readings = w.extractions.filter((e) => docs.some((d) => d.doc_ref === e.doc_ref)).map((e) => ({ ...e, filename: w.docBy.get(e.doc_ref)?.filename, kind: w.docBy.get(e.doc_ref)?.kind }));
	const [steps, history] = await Promise.all([
		w.repo.sel('lot_step').eq('lot_id', lot_id).order('seq').then((r: any) => must(r, 'steps') as Record<string, any>[]),
		w.repo.sel('activity').or(`object_ref.eq.${lot_id},object_ref.in.(${[...docs.map((d) => d.doc_ref), ...w.requests.filter((r) => r.lot_id === lot_id).map((r) => r.id)].map((x) => `"${x}"`).join(',') || '""'})`).order('at', { ascending: false }).limit(50).then((r: any) => must(r, 'history') as Record<string, any>[])
	]);
	return {
		lot: lotSummary(w, l), result, word: result.word, grade: result.evidence_grade, gradeLine: GRADE_LINE,
		docs, readings, steps, requests: w.requests.filter((r) => r.lot_id === lot_id), history, ruleset: RULESET
	};
}

/** MW.lot.evaluate — the only writer of lot.state after extraction. Model output never sets state. */
export async function evaluateLot(ctx: Ctx, lot_id: string, w?: Workspace) {
	authorize(ctx, 'MW.lot.evaluate');
	w ??= await loadWorkspace(ctx);
	const l = w.lots.find((x) => x.lot_id === lot_id) ?? fail(404, `No lot ${lot_id}`);
	const docs = w.docs.filter((d) => d.lot_id === lot_id);
	if (!docs.length || !w.readingsFor(lot_id).length) return { lot_id, state: l.state, changed: false, result: null as CheckResult | null };
	const result = w.evaluate(l);
	must(await w.repo.del('finding').eq('lot_id', lot_id), 'clear findings');
	must(await w.repo.ins('finding', result.findings.map((f) => ({ lot_id, rule_id: f.rule, ruleset_version: RULESET, result: f.result, detail: f.detail }))), 'findings');
	const origin = result.evidence.find((e) => e.origin_country)?.origin_country ?? null;
	const changed = l.state !== result.state && l.state !== 'packed';
	if (l.state !== 'packed') must(await w.repo.upd('lot', { state: result.state, origin_country: origin }).eq('lot_id', lot_id), 'lot state');
	if (changed) await w.repo.log(`evaluated: ${result.state}`, lot_id, { actor_kind: 'rules', ruleset_version: RULESET });
	l.state = l.state === 'packed' ? 'packed' : result.state;
	return { lot_id, state: l.state, changed, result };
}

export async function evaluateAll(ctx: Ctx) {
	authorize(ctx, 'MW.lot.evaluate');
	const w = await loadWorkspace(ctx);
	const out: Awaited<ReturnType<typeof evaluateLot>>[] = [];
	for (const l of w.lots) out.push(await evaluateLot(ctx, l.lot_id, w));
	return { evaluated: out.length, results: out.map(({ lot_id, state, changed }) => ({ lot_id, state, changed })) };
}

/** MW.rules.sweep — re-evaluates every lot as of a date; writes nothing. */
export async function sweep(ctx: Ctx, asOf: string) {
	authorize(ctx, 'MW.rules.sweep');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) fail(400, 'as_of must be YYYY-MM-DD');
	const w = await loadWorkspace(ctx);
	return runSweep(w.lots.map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })), asOf);
}

/** FE.rule.list */
export async function listRules(ctx: Ctx) {
	authorize(ctx, 'FE.rule.list');
	const w = await loadWorkspace(ctx);
	const rules = must(await w.repo.rules(), 'rules') as Record<string, any>[];
	const affected = (rule: string, asOf: string) =>
		w.lots.filter((l) => w.evaluate(l, asOf).findings.some((f) => f.rule === rule && (f.result === 'gap' || f.result === 'block'))).map((l) => l.lot_id);
	const now = runSweep(w.lots.map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })), today());
	const later = runSweep(w.lots.map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })), SAMPLE_AS_OF);
	return {
		ruleset: RULESET,
		rules: rules.map((r) => ({ ...r, affected: r.status === 'in_force' ? affected(r.rule_id, SAMPLE_AS_OF) : [] })),
		sweep: { today: now, from: later },
		changes: later.rows.filter((r) => now.rows.find((n) => n.lot_id === r.lot_id)?.state !== r.state).map((r) => ({ lot_id: r.lot_id, today: now.rows.find((n) => n.lot_id === r.lot_id)!.state, from: r.state }))
	};
}

/** FE.activity.list */
export async function listActivity(ctx: Ctx, opts: { limit?: number } = {}) {
	authorize(ctx, 'FE.activity.list');
	const { Repo } = await import('../repo');
	const rows = must(await new Repo(ctx).sel('activity').order('at', { ascending: false }).limit(opts.limit ?? 500), 'activity') as Record<string, any>[];
	return { activity: rows };
}

/** FE.review.list */
export async function listReviews(ctx: Ctx) {
	authorize(ctx, 'FE.review.list');
	const w = await loadWorkspace(ctx);
	return {
		reviews: w.extractions.filter((e) => e.status === 'proposed').map((e) => {
			const d = w.docBy.get(e.doc_ref);
			const l = w.lots.find((x) => x.lot_id === d?.lot_id);
			return { ...e, filename: d?.filename, kind: d?.kind, lot_id: d?.lot_id ?? null, part_no: l?.part_no, supplier: l ? w.supplierBy.get(l.supplier_id)?.name : null };
		})
	};
}

/** MW.extraction.review — a person accepts, corrects, or marks "not origin proof"; then rules run. */
export async function reviewExtraction(ctx: Ctx, id: string, body: { action: 'accept' | 'correct' | 'not_origin'; origin?: string; evidence_span?: string }) {
	authorize(ctx, 'MW.extraction.review');
	const w = await loadWorkspace(ctx);
	const e = w.extractions.find((x) => x.id === id) ?? fail(404, `No reading ${id}`);
	const patch: Record<string, unknown> = { reviewed_by: ctx.userId, reviewed_at: new Date().toISOString() };
	if (body.action === 'accept') {
		if (!e.origin_country) fail(400, 'This reading has no origin to accept; correct it or mark it not origin proof.');
		patch.status = 'confirmed';
	} else if (body.action === 'correct') {
		if (!body.origin || !/^[A-Z]{2}$/.test(body.origin)) fail(400, 'origin must be a two-letter country code');
		patch.status = 'confirmed';
		patch.origin_country = body.origin;
		if (body.evidence_span) patch.evidence_span = body.evidence_span;
	} else if (body.action === 'not_origin') {
		patch.status = 'not_origin';
		patch.origin_country = null;
	} else fail(400, 'action must be accept, correct or not_origin');
	must(await w.repo.upd('extraction', patch).eq('id', id), 'review');
	await w.repo.log(body.action === 'accept' ? `accepted reading (${e.origin_country})` : body.action === 'correct' ? `corrected reading to ${body.origin}` : 'marked not origin proof', e.doc_ref);
	const lot_id = w.docBy.get(e.doc_ref)?.lot_id;
	const evaluated = lot_id ? await evaluateLot(ctx, lot_id) : null;
	return { id, status: patch.status, lot: evaluated && { lot_id: evaluated.lot_id, state: evaluated.state } };
}

/** FE.lot.disposition — one word for the dock, plus the expected lots on the order. */
export async function disposition(ctx: Ctx, lot_id: string, asOf?: string) {
	authorize(ctx, 'FE.lot.disposition');
	const w = await loadWorkspace(ctx);
	const l = w.lots.find((x) => x.lot_id === lot_id || x.lot_id.endsWith(`-${lot_id}`)) ?? fail(404, `No lot ${lot_id}`);
	const d = dispo(w.facts(l), w.readingsFor(l.lot_id), asOf ?? SAMPLE_AS_OF);
	const order = w.lots.filter((x) => x.po_number === l.po_number).map((x) => ({
		lot_id: x.lot_id, part_no: x.part_no, received_on: x.received_on,
		word: dispo(w.facts(x), w.readingsFor(x.lot_id), asOf ?? SAMPLE_AS_OF).word
	}));
	return {
		lot_id: l.lot_id, part_no: l.part_no, supplier: w.supplierBy.get(l.supplier_id)?.name, po_number: l.po_number, quantity: l.quantity,
		as_of: asOf ?? SAMPLE_AS_OF, word: d.word, reason: d.reason, received_on: l.received_on, order
	};
}

/** MW.lot.receive */
export async function receiveLot(ctx: Ctx, lot_id: string, on: string) {
	authorize(ctx, 'MW.lot.receive');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) fail(400, 'on must be YYYY-MM-DD');
	const w = await loadWorkspace(ctx);
	const l = w.lots.find((x) => x.lot_id === lot_id) ?? fail(404, `No lot ${lot_id}`);
	must(await w.repo.upd('lot', { received_on: on }).eq('lot_id', l.lot_id), 'receive');
	await w.repo.log(`received at the dock on ${on}`, l.lot_id);
	return { lot_id: l.lot_id, received_on: on };
}

/** FE.order.trace */
export async function orderTrace(ctx: Ctx, po: string) {
	authorize(ctx, 'FE.order.trace');
	const w = await loadWorkspace(ctx);
	const lots = w.lots.filter((l) => l.po_number === po);
	if (!lots.length) fail(404, `No lots on purchase order ${po}`);
	const [steps, sites] = await Promise.all([
		w.repo.sel('lot_step').in('lot_id', lots.map((l) => l.lot_id)).then((r: any) => must(r, 'steps') as any[]),
		w.repo.sel('site').then((r: any) => must(r, 'sites') as any[])
	]);
	const orders = [...new Set(w.lots.map((l) => l.po_number))].sort();
	const trace = buildTrace(po, lots.map((l) => ({ lot_id: l.lot_id, part_no: l.part_no, supplier: w.supplierBy.get(l.supplier_id)?.name ?? '', material_class: l.material_class, state: l.state, findings: w.evaluate(l).findings })), steps, sites);
	return { ...trace, orders };
}

/** FE.build.list */
export async function listBuilds(ctx: Ctx) {
	authorize(ctx, 'FE.build.list');
	const w = await loadWorkspace(ctx);
	const [builds, links] = await Promise.all([
		w.repo.sel('build').order('build_no').then((r: any) => must(r, 'builds') as any[]),
		w.repo.sel('build_lot').then((r: any) => must(r, 'build lots') as any[])
	]);
	return {
		builds: builds.map((b) => {
			const ids = links.filter((x) => x.build_id === b.id).map((x) => x.lot_id);
			const r = rollUp(b.delivered_on, ids.map((id) => w.lots.find((l) => l.lot_id === id)!).filter(Boolean).map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })));
			return { ...b, description: w.partBy.get(b.part_no)?.description ?? b.part_no, lots: ids.length, word: r.word, summary: r.summary, packable: r.packable };
		})
	};
}

/** FE.build.view — build word = worst lot word, evaluated as of the build's delivered_on. */
export async function viewBuild(ctx: Ctx, idOrNo: string) {
	authorize(ctx, 'FE.build.view');
	const w = await loadWorkspace(ctx);
	const builds = must(await w.repo.sel('build').or(`id.eq.${idOrNo},build_no.eq.${idOrNo}`), 'build') as any[];
	const b = builds[0] ?? fail(404, `No build ${idOrNo}`);
	const links = must(await w.repo.sel('build_lot').eq('build_id', b.id), 'build lots') as any[];
	const lots = links.map((x) => w.lots.find((l) => l.lot_id === x.lot_id)!).filter(Boolean);
	const r = rollUp(b.delivered_on, lots.map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })));
	return {
		build: { ...b, description: w.partBy.get(b.part_no)?.description ?? b.part_no },
		word: r.word, summary: r.summary, packable: r.packable, gradeLine: GRADE_LINE,
		lots: r.rows.map((row) => {
			const l = lots.find((x) => x.lot_id === row.lot_id)!;
			const ev = row.result?.evidence.find((e) => e.origin_country);
			return { lot_id: row.lot_id, part_no: row.part_no, material: w.partBy.get(l.part_no)?.description, supplier: w.supplierBy.get(l.supplier_id)?.name, word: row.word, reason: row.reason, grade: row.grade, restsOn: ev ? { filename: ev.filename, span: ev.evidence_span, page: ev.page, country: ev.origin_country } : null };
		})
	};
}

/** MW.lot.import */
export async function importLots(ctx: Ctx, csv: string, dryRun: boolean) {
	authorize(ctx, 'MW.lot.import');
	const parsed = parseLots(csv);
	if (parsed.errors.length) fail(400, `${parsed.errors.length} row(s) need fixing`, { errors: parsed.errors, ok: parsed.ok.length });
	if (dryRun) return { dry_run: true, rows: parsed.ok.length, lots: parsed.ok };
	const w = await loadWorkspace(ctx);
	const newSuppliers = [...new Set(parsed.ok.map((r) => r.supplier))].filter((n) => !w.suppliers.some((s) => s.name === n));
	if (newSuppliers.length) must(await w.repo.ins('supplier', newSuppliers.map((name) => ({ name }))), 'suppliers');
	const suppliers = must(await w.repo.sel('supplier'), 'suppliers') as { id: string; name: string }[];
	const parts = [...new Set(parsed.ok.map((r) => r.part_no))].filter((p) => !w.parts.some((x) => x.part_no === p));
	if (parts.length) must(await w.repo.ins('part', parts.map((part_no) => ({ part_no, description: '' }))), 'parts');
	must(await w.repo.upsert('lot', parsed.ok.map((r) => ({
		lot_id: r.lot_id, part_no: r.part_no, supplier_id: suppliers.find((s) => s.name === r.supplier)!.id, material_class: r.material_class,
		quantity: r.quantity, po_number: r.po_number, delivered_on: r.delivered_on ?? SAMPLE_AS_OF, state: 'received'
	})), 'org_id,lot_id'), 'lots');
	await w.repo.log(`imported ${parsed.ok.length} lots`, 'lots.csv');
	return { dry_run: false, rows: parsed.ok.length };
}

/** MW.po.import — marks lines needing origin proof (R3 classes, delivered on or after 2027-01-01). */
export async function importOrders(ctx: Ctx, csv: string, dryRun: boolean) {
	authorize(ctx, 'MW.po.import');
	const parsed = importPurchaseOrders(csv);
	if (parsed.errors.length) fail(400, `${parsed.errors.length} row(s) need fixing`, { errors: parsed.errors });
	const lines = parsed.ok.map((l) => ({ ...l, lot_id: `${l.po_number}-${l.line}` }));
	if (dryRun) return { dry_run: true, lines };
	const w = await loadWorkspace(ctx);
	const names = [...new Set(lines.map((l) => l.supplier))].filter((n) => !w.suppliers.some((s) => s.name === n));
	if (names.length) must(await w.repo.ins('supplier', names.map((name) => ({ name }))), 'suppliers');
	const suppliers = must(await w.repo.sel('supplier'), 'suppliers') as { id: string; name: string }[];
	const parts = [...new Set(lines.map((l) => l.part_no))].filter((p) => !w.parts.some((x) => x.part_no === p));
	if (parts.length) must(await w.repo.ins('part', parts.map((part_no) => ({ part_no }))), 'parts');
	must(await w.repo.upsert('lot', lines.map((l) => ({ lot_id: l.lot_id, part_no: l.part_no, supplier_id: suppliers.find((s) => s.name === l.supplier)!.id, material_class: l.material_class, quantity: l.quantity, po_number: l.po_number, delivered_on: l.delivered_on, state: 'received' })), 'org_id,lot_id'), 'order lines');
	await w.repo.log(`imported ${lines.length} purchase order lines (${lines.filter((l) => l.needs_origin_proof).length} need origin proof)`, lines[0]?.po_number ?? 'orders.csv');
	return { dry_run: false, lines, needs_origin_proof: lines.filter((l) => l.needs_origin_proof).map((l) => l.lot_id) };
}

/** MW.build.import */
export async function importBuilds(ctx: Ctx, csv: string, dryRun: boolean) {
	authorize(ctx, 'MW.build.import');
	const parsed = parseBuilds(csv);
	if (parsed.errors.length) fail(400, `${parsed.errors.length} row(s) need fixing`, { errors: parsed.errors });
	if (dryRun) return { dry_run: true, rows: parsed.ok.length };
	const w = await loadWorkspace(ctx);
	const missing = parsed.ok.filter((r) => !w.lots.some((l) => l.lot_id === r.lot_id));
	if (missing.length) fail(400, `Unknown lots: ${missing.map((m) => m.lot_id).join(', ')}`);
	const nos = [...new Set(parsed.ok.map((r) => r.build_no))];
	for (const no of nos) {
		const r = parsed.ok.find((x) => x.build_no === no)!;
		if (!w.parts.some((p) => p.part_no === r.part_no)) must(await w.repo.upsert('part', [{ part_no: r.part_no, description: r.description }], 'org_id,part_no'), 'part');
		must(await w.repo.upsert('build', [{ id: no, build_no: no, part_no: r.part_no, quantity: r.quantity, customer_order: r.customer_order, delivered_on: r.delivered_on }], 'org_id,build_no'), 'build');
	}
	const builds = must(await w.repo.sel('build').in('build_no', nos), 'builds') as any[];
	must(await w.repo.upsert('build_lot', parsed.ok.map((r) => ({ build_id: builds.find((b) => b.build_no === r.build_no).id, lot_id: r.lot_id })), 'org_id,build_id,lot_id'), 'build lots');
	await w.repo.log(`imported ${nos.length} build(s)`, nos.join(', '));
	return { dry_run: false, builds: nos.length, rows: parsed.ok.length };
}

export const wordFor = (s: Outcome) => WORD[s];
