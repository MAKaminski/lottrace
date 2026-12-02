// MW.lot.import / MW.po.import / MW.build.import validation: rule steps, no model.
import { csvObjects } from './csv';
import { UPSTREAM_CLASSES, R3_FROM } from './rules';
import type { MaterialClass } from './types';

export const MATERIAL_CLASSES: MaterialClass[] = ['ndfeb_magnet', 'smco_magnet', 'tantalum', 'tungsten', 'copper_wire', 'aluminum', 'bearing', 'pcb', 'other'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

export interface RowError { row: number; field: string; message: string }
export interface ImportResult<T> { ok: T[]; errors: RowError[] }

export interface LotRow { lot_id: string; part_no: string; supplier: string; material_class: MaterialClass; quantity: number; po_number: string; delivered_on: string | null }
export const LOT_COLUMNS = ['lot_id', 'part_no', 'supplier', 'material_class', 'quantity', 'po_number'] as const;

function missingColumns(rows: Record<string, string>[], cols: readonly string[], text: string): RowError[] {
	const head = text.replace(/^﻿/, '').split(/\r?\n/)[0]?.split(',').map((h) => h.trim()) ?? [];
	return cols.filter((c) => !head.includes(c)).map((c) => ({ row: 1, field: c, message: `missing column ${c}` }));
}

export function importLots(text: string): ImportResult<LotRow> {
	const rows = csvObjects(text);
	const errors = missingColumns(rows, LOT_COLUMNS, text);
	if (errors.length) return { ok: [], errors };
	const ok: LotRow[] = [];
	const seen = new Set<string>();
	rows.forEach((r, i) => {
		const row = i + 2;
		const e: RowError[] = [];
		if (!r.lot_id) e.push({ row, field: 'lot_id', message: 'lot_id is required' });
		else if (seen.has(r.lot_id)) e.push({ row, field: 'lot_id', message: `duplicate lot_id ${r.lot_id}` });
		if (!r.part_no) e.push({ row, field: 'part_no', message: 'part_no is required' });
		if (!r.supplier) e.push({ row, field: 'supplier', message: 'supplier is required' });
		if (!MATERIAL_CLASSES.includes(r.material_class as MaterialClass))
			e.push({ row, field: 'material_class', message: `material_class must be one of ${MATERIAL_CLASSES.join(', ')}` });
		const qty = Number(r.quantity);
		if (!Number.isInteger(qty) || qty <= 0) e.push({ row, field: 'quantity', message: 'quantity must be a positive whole number' });
		if (!r.po_number) e.push({ row, field: 'po_number', message: 'po_number is required' });
		if (r.delivered_on && !isDate(r.delivered_on)) e.push({ row, field: 'delivered_on', message: 'delivered_on must be YYYY-MM-DD' });
		if (e.length) errors.push(...e);
		else {
			seen.add(r.lot_id);
			ok.push({ lot_id: r.lot_id, part_no: r.part_no, supplier: r.supplier, material_class: r.material_class as MaterialClass, quantity: qty, po_number: r.po_number, delivered_on: r.delivered_on || null });
		}
	});
	return { ok, errors };
}

export interface PoLine { po_number: string; line: number; part_no: string; supplier: string; material_class: MaterialClass; quantity: number; need_date: string; delivered_on: string; needs_origin_proof: boolean }
export const PO_COLUMNS = ['po_number', 'line', 'part_no', 'supplier', 'material_class', 'quantity', 'need_date', 'delivered_on'] as const;

/** Marks lines that need origin proof: R3 material classes delivered on or after 2027-01-01. */
export function importPurchaseOrders(text: string): ImportResult<PoLine> {
	const rows = csvObjects(text);
	const errors = missingColumns(rows, PO_COLUMNS, text);
	if (errors.length) return { ok: [], errors };
	const ok: PoLine[] = [];
	rows.forEach((r, i) => {
		const row = i + 2;
		const e: RowError[] = [];
		for (const f of ['po_number', 'part_no', 'supplier'] as const) if (!r[f]) e.push({ row, field: f, message: `${f} is required` });
		const line = Number(r.line), qty = Number(r.quantity);
		if (!Number.isInteger(line) || line <= 0) e.push({ row, field: 'line', message: 'line must be a positive whole number' });
		if (!Number.isInteger(qty) || qty <= 0) e.push({ row, field: 'quantity', message: 'quantity must be a positive whole number' });
		if (!MATERIAL_CLASSES.includes(r.material_class as MaterialClass)) e.push({ row, field: 'material_class', message: 'unknown material_class' });
		for (const f of ['need_date', 'delivered_on'] as const) if (!isDate(r[f] ?? '')) e.push({ row, field: f, message: `${f} must be YYYY-MM-DD` });
		if (e.length) errors.push(...e);
		else ok.push({
			po_number: r.po_number, line, part_no: r.part_no, supplier: r.supplier, material_class: r.material_class as MaterialClass,
			quantity: qty, need_date: r.need_date, delivered_on: r.delivered_on,
			needs_origin_proof: UPSTREAM_CLASSES.has(r.material_class) && r.delivered_on >= R3_FROM
		});
	});
	return { ok, errors };
}

export interface BuildRow { build_no: string; part_no: string; description: string; quantity: number; customer_order: string; delivered_on: string; lot_id: string }
export const BUILD_COLUMNS = ['build_no', 'part_no', 'description', 'quantity', 'customer_order', 'delivered_on', 'lot_id'] as const;

export function importBuilds(text: string): ImportResult<BuildRow> {
	const rows = csvObjects(text);
	const errors = missingColumns(rows, BUILD_COLUMNS, text);
	if (errors.length) return { ok: [], errors };
	const ok: BuildRow[] = [];
	rows.forEach((r, i) => {
		const row = i + 2;
		const e: RowError[] = [];
		for (const f of ['build_no', 'part_no', 'customer_order', 'lot_id'] as const) if (!r[f]) e.push({ row, field: f, message: `${f} is required` });
		const qty = Number(r.quantity);
		if (!Number.isInteger(qty) || qty <= 0) e.push({ row, field: 'quantity', message: 'quantity must be a positive whole number' });
		if (!isDate(r.delivered_on ?? '')) e.push({ row, field: 'delivered_on', message: 'delivered_on must be YYYY-MM-DD' });
		if (e.length) errors.push(...e);
		else ok.push({ build_no: r.build_no, part_no: r.part_no, description: r.description, quantity: qty, customer_order: r.customer_order, delivered_on: r.delivered_on, lot_id: r.lot_id });
	});
	return { ok, errors };
}
