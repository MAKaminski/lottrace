<script lang="ts">
	// Inline SVG world map. Lines join places named in documents; nothing here is guessed.
	import { geoNaturalEarth1, geoPath } from 'd3-geo';
	import { feature } from 'topojson-client';
	import land from 'world-atlas/land-110m.json';

	type Step = { step: string; stated: boolean; country: string | null; point: { lat: number; lon: number; label: string; precise: boolean } | null; line: 'stated_pass' | 'stated_gap' | 'unstated' };
	type Lot = { lot_id: string; steps: Step[] };
	let { lots, dock, legend, label = 'Map of supplier sites' }: { lots: Lot[]; dock: { lat: number; lon: number; label: string } | null; legend: string; label?: string } = $props();

	const W = 960, H = 500;
	const landGeo = feature(land as any, (land as any).objects.land) as any;
	// Frame the map on the places this order actually names (plus your dock), like the design.
	const pts = $derived([
		...lots.flatMap((l) => l.steps.filter((s) => s.point && s.stated).map((s) => [s.point!.lon, s.point!.lat])),
		...(dock ? [[dock.lon, dock.lat]] : [])
	]);
	const proj = $derived.by(() => {
		const p = geoNaturalEarth1();
		if (pts.length >= 2) p.fitExtent([[70, 60], [W - 70, H - 60]], { type: 'MultiPoint', coordinates: pts } as any);
		else p.fitExtent([[8, 8], [W - 8, H - 8]], { type: 'Sphere' } as any);
		return p;
	});
	const path = $derived(geoPath(proj));
	const landD = $derived(path(landGeo) ?? '');
	const seaD = $derived(path({ type: 'Sphere' } as any) ?? '');
	const COLOR = { stated_pass: '#6fcf9b', stated_gap: '#e3b04b', unstated: '#e3b04b' };
	const xy = (p: { lat: number; lon: number }) => proj([p.lon, p.lat]) as [number, number];
	const lastName = (l: string) => l.replace(/^LOT-\d+-/, '');

	const dockPt = $derived(dock ? xy(dock) : null);
	const model = $derived.by(() => {
		const lines: { d: string; color: string; key: string }[] = [];
		const dots: { x: number; y: number; color: string; text: string; key: string }[] = [];
		const stubs: { x1: number; y1: number; x2: number; y2: number; key: string }[] = [];
		lots.forEach((lot) => {
			let last: [number, number] | null = null;
			let n = 0;
			lot.steps.forEach((s, i) => {
				const key = `${lot.lot_id}-${i}`;
				if (s.point && s.stated) {
					const [x, y] = xy(s.point);
					last = [x, y];
					if (dockPt) {
						const mx = (x + dockPt[0]) / 2, my = (y + dockPt[1]) / 2 - Math.min(80, Math.hypot(x - dockPt[0], y - dockPt[1]) * 0.25);
						lines.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${dockPt[0].toFixed(1)} ${dockPt[1].toFixed(1)}`, color: COLOR[s.line], key });
					}
					dots.push({ x, y, color: COLOR[s.line], text: `${s.point.label}${s.point.precise ? '' : ' (country)'} · ${lastName(lot.lot_id)}`, key });
				} else if (!s.stated && last) {
					n++;
					const dx = dockPt ? Math.sign(last[0] - dockPt[0]) || 1 : 1;
					stubs.push({ x1: last[0], y1: last[1], x2: last[0] + dx * 28 * n, y2: last[1] + 30 * n, key });
				}
			});
		});
		return { lines, dots, stubs };
	});
</script>
<div class="c" style="padding:10px"><svg viewBox="0 0 {W} {H}" style="width:100%;height:auto;display:block" role="img" aria-label={label}>
	<path d={seaD} fill="var(--map-sea)" />
	<path d={landD} fill="var(--map-land)" stroke="#453e4c" stroke-width=".6" />
	{#each model.lines as l (l.key)}<path d={l.d} fill="none" stroke={l.color} stroke-width="2" />{/each}
	{#each model.stubs as s (s.key)}
		<line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#e3b04b" stroke-width="2" stroke-dasharray="4 4" />
		<circle cx={s.x2} cy={s.y2} r="9" fill="#17141a" stroke="#e3b04b" stroke-width="1.5" stroke-dasharray="3 3" />
		<text x={s.x2} y={s.y2 + 4} text-anchor="middle" font-size="11" fill="#e3b04b" font-weight="700">?</text>
	{/each}
	<g font-family="IBM Plex Sans, sans-serif" font-size="12" fill="#ece8ef">
		{#each model.dots as d (d.key)}
			<circle cx={d.x} cy={d.y} r="5" fill={d.color} />
			<text x={d.x + 9} y={d.y - 7} paint-order="stroke" stroke="#1b181e" stroke-width="3">{d.text}</text>
		{/each}
		{#if dockPt && dock}
			<circle cx={dockPt[0]} cy={dockPt[1]} r="7" fill="#ef7fb6" stroke="#17141a" stroke-width="2" />
			<text x={dockPt[0] + 11} y={dockPt[1] + 18} font-weight="600" paint-order="stroke" stroke="#1b181e" stroke-width="3">{dock.label} · your dock</text>
		{/if}
	</g>
</svg></div>
<div class="c leg">
	<span><span class="g">━━</span> stated in a signed document, passes</span>
	<span><span class="a">━━</span> stated, but a rule still has a gap</span>
	<span><span class="a">┅┅ ?</span> nobody has told you yet (not stated)</span>
	<span class="mu">{legend}</span>
</div>
<style>.leg { display: flex; flex-wrap: wrap; gap: 8px 26px; font-size: 14px; margin-top: 12px; }</style>
