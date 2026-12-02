// FE.order.trace: lots on one PO and their stated / unstated steps. No guessed places:
// a step is drawn at its site when the seed or a document names one, at the country centroid
// when only the country is stated, and not drawn at all when not stated.
import { BY_ISO } from './countries';
import type { Finding } from './types';

export interface TraceLot { lot_id: string; part_no: string; supplier: string; material_class: string; state: string; findings: Finding[] }
export interface TraceStep { lot_id: string; seq: number; step: string; site_id: string | null; country: string | null; stated: boolean }
export interface TraceSite { id: string; name: string; city: string; country: string; lat: number; lon: number; is_own: boolean }

export type LineKind = 'stated_pass' | 'stated_gap' | 'unstated';

export function buildTrace(po: string, lots: TraceLot[], steps: TraceStep[], sites: TraceSite[]) {
	const siteById = new Map(sites.map((s) => [s.id, s]));
	const dock = sites.find((s) => s.is_own) ?? null;
	const tree = lots.map((l) => {
		const gap = l.findings.some((f) => f.result === 'gap' || f.result === 'block');
		const ls = steps.filter((s) => s.lot_id === l.lot_id).sort((a, b) => a.seq - b.seq).map((s) => {
			const site = s.site_id ? siteById.get(s.site_id) ?? null : null;
			const c = s.country ? BY_ISO.get(s.country) : undefined;
			const point = !s.stated ? null : site ? { lat: site.lat, lon: site.lon, label: `${site.city}, ${site.country}`, precise: true } : c ? { lat: c.lat, lon: c.lon, label: c.name, precise: false } : null;
			const line: LineKind = !s.stated ? 'unstated' : gap ? 'stated_gap' : 'stated_pass';
			return { ...s, point, line };
		});
		return { ...l, steps: ls };
	});
	const all = tree.flatMap((t) => t.steps);
	return {
		po,
		dock: dock ? { lat: dock.lat, lon: dock.lon, label: `${dock.name}, ${dock.city}` } : null,
		lots: tree,
		counts: { lots: tree.length, stated: all.filter((s) => s.stated).length, unstated: all.filter((s) => !s.stated).length },
		legend: 'Lines join places named in documents. They are not shipping routes.'
	};
}
