// Rule step: CSV → typed rows. RFC 4180 subset (quotes, escaped quotes, CRLF).
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [], cell = '', q = false;
	const s = text.replace(/^﻿/, '');
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (q) {
			if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
			else if (c === '"') q = false;
			else cell += c;
		} else if (c === '"') q = true;
		else if (c === ',') { row.push(cell); cell = ''; }
		else if (c === '\n' || c === '\r') {
			if (c === '\r' && s[i + 1] === '\n') i++;
			row.push(cell); cell = '';
			if (row.some((x) => x.trim() !== '')) rows.push(row);
			row = [];
		} else cell += c;
	}
	row.push(cell);
	if (row.some((x) => x.trim() !== '')) rows.push(row);
	return rows;
}

export function csvObjects(text: string): Record<string, string>[] {
	const [head, ...body] = parseCsv(text);
	if (!head) return [];
	const keys = head.map((h) => h.trim());
	return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

export function toCsv(rows: Record<string, unknown>[], cols?: string[]): string {
	const keys = cols ?? Object.keys(rows[0] ?? {});
	const esc = (v: unknown) => {
		const s = v === null || v === undefined ? '' : String(v);
		return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
	};
	return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n') + '\n';
}
