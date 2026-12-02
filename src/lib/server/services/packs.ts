// MW.pack.build (by PO or by build), pack listing and share links; MW.key.create.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';
import { RULESET, DISCLAIMER } from '../../domain/rules';
import { GRADE_LINE, rollUp } from '../../domain/build';
import type { Ctx } from '../ctx';
import { authorize } from '../guard';
import { fail } from '../http';
import { must } from '../repo';
import { adminClient } from '../supabase';
import { sha256 } from '../auth';
import { loadWorkspace, type Workspace, type LotRow } from './workspace';

export const SHARE_SECONDS = 7 * 24 * 3600;

export interface PackLine {
	lot_id: string; part_no: string; supplier: string; origin_country: string | null; evidence_span: string | null;
	source_file: string | null; page: number | null; grade: string; rules: { rule: string; result: string; detail: string }[];
}
export interface PackJson {
	pack_id: string; po_number: string | null; build_no: string | null; org: string; ruleset_version: string; built_at: string;
	disclaimer: string; grade_note: string; lots: PackLine[];
}

function line(w: Workspace, l: LotRow, asOf?: string): PackLine {
	const r = w.evaluate(l, asOf);
	const ev = r.evidence.find((e) => e.origin_country);
	return {
		lot_id: l.lot_id, part_no: l.part_no, supplier: w.supplierBy.get(l.supplier_id)?.name ?? l.supplier_id, origin_country: ev?.origin_country ?? null,
		evidence_span: ev?.evidence_span ?? null, source_file: ev?.filename ?? null, page: ev?.page ?? null, grade: r.evidence_grade,
		rules: r.findings.map((f) => ({ rule: f.rule, result: f.result, detail: f.detail }))
	};
}

/** Pure: which lots a pack may hold. PO packs take the compliant lots on the PO; build packs refuse unless every lot is compliant. */
export function packScope(w: Workspace, target: { po?: string; build?: { id: string; build_no: string; delivered_on: string; lot_ids: string[] } }) {
	if (target.build) {
		const lots = target.build.lot_ids.map((id) => w.lots.find((l) => l.lot_id === id)!).filter(Boolean);
		const r = rollUp(target.build.delivered_on, lots.map((l) => ({ lot: w.facts(l), readings: w.readingsFor(l.lot_id) })));
		if (!r.packable) fail(409, `Build ${target.build.build_no} is ${r.word}: ${r.summary}. The pack is locked until every lot is compliant.`, { word: r.word, summary: r.summary });
		return { lots, asOf: target.build.delivered_on };
	}
	const lots = w.lots.filter((l) => l.po_number === target.po && (l.state === 'compliant' || l.state === 'packed') && w.evaluate(l).state === 'compliant');
	if (!lots.length) fail(409, `No compliant lots on purchase order ${target.po}.`);
	return { lots, asOf: undefined };
}

export function packJson(w: Workspace, pack_id: string, scope: { lots: LotRow[]; asOf?: string }, meta: { po: string | null; build_no: string | null; org: string; at: string }): PackJson {
	return { pack_id, po_number: meta.po, build_no: meta.build_no, org: meta.org, ruleset_version: RULESET, built_at: meta.at, disclaimer: `${DISCLAIMER}`, grade_note: GRADE_LINE, lots: scope.lots.map((l) => line(w, l, scope.asOf)) };
}

const WIN = (s: string) => s.replace(/[^\x20-\x7E]/g, (c) => ({ '·': '-', '—': '-', '–': '-', '’': "'", '“': '"', '”': '"' } as Record<string, string>)[c] ?? '?');

export async function packPdf(p: PackJson): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	const bold = await doc.embedFont(StandardFonts.HelveticaBold);
	const mono = await doc.embedFont(StandardFonts.Courier);
	let page = doc.addPage([612, 792]);
	let y = 750;
	const ink = rgb(0.11, 0.1, 0.13), accent = rgb(0.56, 0.11, 0.35), muted = rgb(0.4, 0.38, 0.42);
	const text = (s: string, x: number, size: number, f = font, color = ink) => { page.drawText(WIN(s), { x, y, size, font: f, color }); };
	const wrap = (s: string, width: number, size: number, f = font) => {
		const words = WIN(s).split(' '); const lines: string[] = []; let cur = '';
		for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (f.widthOfTextAtSize(t, size) > width && cur) { lines.push(cur); cur = w; } else cur = t; }
		if (cur) lines.push(cur); return lines;
	};
	const need = (h: number) => { if (y - h < 60) { page = doc.addPage([612, 792]); y = 750; } };
	text('Lottrace evidence pack', 50, 20, bold);
	y -= 26;
	text(`${p.org} · ${p.po_number ? `Purchase order ${p.po_number}` : `Build ${p.build_no}`} · rule set ${p.ruleset_version} · built ${p.built_at.slice(0, 10)}`, 50, 10, font, muted);
	y -= 16;
	text('Not a legal determination. ' + p.grade_note, 50, 9, font, accent);
	y -= 26;
	for (const l of p.lots) {
		const quote = wrap(l.evidence_span ? `"${l.evidence_span}"` : 'No origin statement on file.', 480, 9, mono);
		need(70 + quote.length * 12 + l.rules.length * 12);
		text(`${l.lot_id}  ·  ${l.part_no}  ·  ${l.supplier}`, 50, 11, bold);
		y -= 15;
		text(`Origin ${l.origin_country ?? '-'}   Evidence grade ${l.grade}   Source ${l.source_file ?? '-'}${l.page ? `, page ${l.page}` : ''}`, 50, 9, font, muted);
		y -= 14;
		page.drawRectangle({ x: 50, y: y - quote.length * 12 + 8, width: 3, height: quote.length * 12 + 2, color: accent });
		for (const q of quote) { text(q, 60, 9, mono); y -= 12; }
		y -= 4;
		for (const r of l.rules) { text(`${r.rule}  ${r.result.toUpperCase()}  ${r.detail}`, 60, 8.5); y -= 12; }
		y -= 12;
	}
	need(30);
	text(p.disclaimer, 50, 8, font, muted);
	return doc.save();
}

export async function packXlsx(p: PackJson): Promise<Uint8Array> {
	const wb = new ExcelJS.Workbook();
	const ws = wb.addWorksheet('Bill of materials');
	ws.columns = [
		{ header: 'Lot', key: 'lot_id', width: 16 }, { header: 'Part', key: 'part_no', width: 20 }, { header: 'Supplier', key: 'supplier', width: 24 },
		{ header: 'Origin', key: 'origin_country', width: 8 }, { header: 'Quoted evidence', key: 'evidence_span', width: 70 },
		{ header: 'Source file', key: 'source_file', width: 28 }, { header: 'Page', key: 'page', width: 6 }, { header: 'Grade', key: 'grade', width: 7 },
		{ header: 'Rules run', key: 'rules', width: 60 }
	];
	for (const l of p.lots) ws.addRow({ ...l, rules: l.rules.map((r) => `${r.rule} ${r.result}`).join('; ') });
	ws.getRow(1).font = { bold: true };
	ws.addRow({});
	ws.addRow({ lot_id: `Rule set ${p.ruleset_version}. ${p.disclaimer} ${p.grade_note}` });
	return new Uint8Array(await wb.xlsx.writeBuffer());
}

/** MW.pack.build */
export async function buildPack(ctx: Ctx, target: { po?: string; build?: string }) {
	authorize(ctx, 'MW.pack.build');
	if (!target.po === !target.build) fail(400, 'Give either po or build.');
	const w = await loadWorkspace(ctx);
	let build: { id: string; build_no: string; delivered_on: string; lot_ids: string[] } | undefined;
	if (target.build) {
		const b = (must(await w.repo.sel('build').or(`id.eq.${target.build},build_no.eq.${target.build}`), 'build') as any[])[0] ?? fail(404, `No build ${target.build}`);
		const links = must(await w.repo.sel('build_lot').eq('build_id', b.id), 'build lots') as any[];
		build = { id: b.id, build_no: b.build_no, delivered_on: b.delivered_on, lot_ids: links.map((x) => x.lot_id) };
	}
	const scope = packScope(w, { po: target.po, build });
	const id = `PACK-${Date.now().toString(36).toUpperCase()}`;
	const at = new Date().toISOString();
	const json = packJson(w, id, scope, { po: target.po ?? null, build_no: build?.build_no ?? null, org: ctx.orgName, at });
	const [pdf, xlsx] = await Promise.all([packPdf(json), packXlsx(json)]);
	const base = `${ctx.orgId}/${id}`;
	const st = adminClient().storage.from('packs');
	for (const [name, body, type] of [['pack.pdf', pdf, 'application/pdf'], ['pack.json', new TextEncoder().encode(JSON.stringify(json, null, 2)), 'application/json'], ['bom.xlsx', xlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']] as const) {
		const r = await st.upload(`${base}/${name}`, body, { contentType: type, upsert: true });
		if (r.error) fail(500, `storage: ${r.error.message}`);
	}
	must(await w.repo.ins('evidence_pack', { id, po_number: target.po ?? null, build_id: build?.id ?? null, pdf_path: `${base}/pack.pdf`, json_path: `${base}/pack.json`, xlsx_path: `${base}/bom.xlsx`, ruleset_version: RULESET, built_by: ctx.userId, built_at: at }), 'pack');
	must(await w.repo.ins('pack_lot', scope.lots.map((l) => ({ pack_id: id, lot_id: l.lot_id }))), 'pack lots');
	for (const l of scope.lots) {
		if (l.state !== 'packed') {
			must(await w.repo.upd('lot', { state: 'packed' }).eq('lot_id', l.lot_id), 'packed');
			await w.repo.log('packed', l.lot_id, { ruleset_version: RULESET, detail: id });
		}
	}
	await w.repo.log(`built evidence pack (${scope.lots.length} lots)`, id, { ruleset_version: RULESET });
	return { id, lots: scope.lots.length, json };
}

/** Pack preview for /packs/[po]: what a pack for this PO would contain right now, plus packs built. */
export async function previewPack(ctx: Ctx, po: string) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const onPo = w.lots.filter((l) => l.po_number === po);
	if (!onPo.length) fail(404, `No lots on purchase order ${po}`);
	const ready = onPo.filter((l) => w.evaluate(l).state === 'compliant');
	const json = packJson(w, 'preview', { lots: ready }, { po, build_no: null, org: ctx.orgName, at: new Date().toISOString() });
	const built = must(await w.repo.sel('evidence_pack').eq('po_number', po).order('built_at', { ascending: false }), 'packs') as any[];
	return { po, preview: json, excluded: onPo.filter((l) => !ready.includes(l)).map((l) => ({ lot_id: l.lot_id, state: w.evaluate(l).state })), built };
}

export async function listPacks(ctx: Ctx) {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const built = must(await w.repo.sel('evidence_pack').order('built_at', { ascending: false }), 'packs') as any[];
	const pos = [...new Set(w.lots.map((l) => l.po_number))].sort();
	return {
		orders: pos.map((po) => {
			const lots = w.lots.filter((l) => l.po_number === po);
			const ready = lots.filter((l) => w.evaluate(l).state === 'compliant').length;
			return { po, lots: lots.length, ready, built: built.filter((b) => b.po_number === po).length, last: built.find((b) => b.po_number === po)?.built_at ?? null };
		}),
		built
	};
}

/** Signed, expiring share link for a pack file (Supabase Storage signed URL). */
export async function shareLink(ctx: Ctx, pack_id: string, file: 'pdf' | 'json' | 'xlsx' = 'pdf') {
	authorize(ctx, 'FE.lot.list');
	const w = await loadWorkspace(ctx);
	const p = (must(await w.repo.sel('evidence_pack').eq('id', pack_id), 'pack') as any[])[0] ?? fail(404, `No pack ${pack_id}`);
	const path = file === 'pdf' ? p.pdf_path : file === 'json' ? p.json_path : p.xlsx_path;
	if (!path.startsWith(`${ctx.orgId}/`)) fail(403, 'Not your pack');
	const r = await adminClient().storage.from('packs').createSignedUrl(path, SHARE_SECONDS);
	if (r.error) fail(500, r.error.message);
	return { url: r.data!.signedUrl, expires_in: SHARE_SECONDS };
}

/** MW.key.create — show the key once; store only its hash. */
export async function createKey(ctx: Ctx, name: string) {
	authorize(ctx, 'MW.key.create');
	if (!name?.trim()) fail(400, 'Give the key a name.');
	const key = `lt_${randomBytes(24).toString('base64url')}`;
	const w = await loadWorkspace(ctx);
	must(await w.repo.ins('api_key', { name: name.trim().slice(0, 80), key_hash: await sha256(key), created_by: ctx.userId }), 'api key');
	await w.repo.log(`created API key "${name.trim()}"`, 'api_key');
	return { name, key, note: 'Shown once. Lottrace stores only its hash.' };
}

export async function listKeys(ctx: Ctx) {
	authorize(ctx, 'MW.key.create');
	const { Repo } = await import('../repo');
	return { keys: must(await new Repo(ctx).sel('api_key', 'id, name, created_at, last_used_at, revoked_at').order('created_at'), 'keys') };
}
