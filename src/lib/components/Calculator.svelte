<script lang="ts">
	import { calc, usd, CALC_DEFAULTS } from '#lib/domain/calc';
	let lots = $state(CALC_DEFAULTS.lots);
	let docs = $state(CALC_DEFAULTS.docs);
	let minutes = $state(CALC_DEFAULTS.minutes);
	let rate = $state(CALC_DEFAULTS.rate);
	let sharePct = $state(Math.round(CALC_DEFAULTS.share * 100));
	const r = $derived(calc({ lots, docs, minutes, rate, share: sharePct / 100 }));
	const money = (n: number) => (n < 0 ? '− ' : '') + usd(Math.abs(n));
	const handMath = $derived(`${lots} × 12 × ${docs} × ${minutes} min ÷ 60 × $${rate}`);
	const priceMath = $derived(`${lots * 3 < 300 ? '$300 minimum' : `${lots} × $3`} × 12`);
	const revMath = $derived(`${lots} × 12 × ${sharePct}% × 5 min ÷ 60 × $${rate}`);
	const bar = $derived(r.hand > 0 ? Math.min(100, Math.max(1, ((r.price + r.review) / r.hand) * 100)) : 100);
</script>
<div class="calc">
	<div class="lc inputs">
		<b class="ttl">Your shop</b>
		<div class="f"><div class="top"><label for="c-lots">Lots received a month</label><span class="m val">{lots} lots</span></div><input id="c-lots" type="range" min="10" max="1000" step="10" bind:value={lots}><div class="hint">A lot is one delivery of one part from one supplier.</div></div>
		<div class="f"><div class="top"><label for="c-docs">Documents per lot</label><span class="m val">{docs}</span></div><input id="c-docs" type="range" min="1" max="8" step="1" bind:value={docs}><div class="hint">Certificate, mill report, letter, invoice.</div></div>
		<div class="f"><div class="top"><label for="c-min">Minutes to check one document by hand</label><span class="m val">{minutes} min</span></div><input id="c-min" type="range" min="2" max="30" step="1" bind:value={minutes}><div class="hint">Find it, open it, read it, log it. Starting figure: {CALC_DEFAULTS.minutes} minutes.</div></div>
		<div class="f"><div class="top"><label for="c-rate">Loaded cost of that person, per hour</label><span class="m val">${rate}</span></div><input id="c-rate" type="range" min="30" max="150" step="5" bind:value={rate}><div class="hint">Wages plus benefits and overhead. Starting figure: ${CALC_DEFAULTS.rate} an hour.</div></div>
		<div class="f"><div class="top"><label for="c-share">Share of lots that still need your review</label><span class="m val">{sharePct}%</span></div><input id="c-share" type="range" min="0" max="50" step="5" bind:value={sharePct}><div class="hint">Five minutes each on the readings the agent was unsure of. Starting figure: {Math.round(CALC_DEFAULTS.share * 100)}%.</div></div>
	</div>
	<div class="out">
		<div class="lc" aria-live="polite"><div class="k">You keep, per year</div><div class="h keep">{money(r.keep)}</div><div class="mult">Every $1 spent on Lottrace replaces <b>${r.multiple.toFixed(1)}</b> of checking by hand.</div></div>
		<div class="lc scroll-x"><table>
			<thead><tr><th class="t2">Line</th><th class="t2">Math</th><th class="t2 right">Per year</th></tr></thead>
			<tbody>
				<tr><td class="t2">Checking by hand</td><td class="t2 m math">{handMath}</td><td class="t2 right b">{usd(r.hand)}</td></tr>
				<tr><td class="t2">Lottrace</td><td class="t2 m math">{priceMath}</td><td class="t2 right b">− {usd(r.price)}</td></tr>
				<tr><td class="t2">Review time you still spend</td><td class="t2 m math">{revMath}</td><td class="t2 right b">− {usd(r.review)}</td></tr>
				<tr><td class="t2 last"><b>You keep</b></td><td class="t2 last"></td><td class="t2 right last total">{money(r.keep)}</td></tr>
			</tbody>
		</table>
		<div class="bars"><span>By hand</span><div class="track"><div class="fill hand"></div></div><span>With Lottrace</span><div class="track"><div class="fill us" style="width:{bar.toFixed(1)}%"></div></div></div></div>
		<div class="lc dashed"><b>Not counted above</b><p>One order held because a supplier letter was missing; a customer who drops you for a shop that can show its paperwork; an audit finding. These are real and larger, but we cannot price them for you, so they are left out of the number. If an order has been held before, its value is the figure to bring to the call.</p></div>
		<div class="row"><a class="btn p" href="/demo" data-sveltekit-reload>Open the live demo</a><a class="btn" href="/tools">Or start with the free tools</a></div>
	</div>
</div>
<style>
	.calc { display: flex; flex-wrap: wrap; gap: 20px; }
	.inputs { flex: 1 1 380px; min-width: 0; display: flex; flex-direction: column; gap: 18px; }
	.ttl { font-size: 18px; }
	.top { display: flex; justify-content: space-between; gap: 12px; }
	.top label { font-weight: 600; font-size: 15px; }
	.val { font-size: 16px; }
	.hint { font-size: 13.5px; color: var(--w-muted); }
	input[type='range'] { width: 100%; accent-color: var(--w-accent); height: 44px; padding: 0; border: 0; background: transparent; }
	.out { flex: 1.3 1 460px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
	.keep { font-size: clamp(48px, 7vw, 84px); line-height: 1; color: #1f7a4d; margin: 6px 0 4px; }
	.mult { font-size: 17px; }
	.right { text-align: right; }
	.b { font-weight: 600; white-space: nowrap; }
	.math { font-size: 13.5px; }
	.last { border-bottom: none; }
	.total { font-weight: 700; color: #1f7a4d; white-space: nowrap; }
	.bars { margin-top: 14px; display: grid; grid-template-columns: auto 1fr; gap: 8px 12px; align-items: center; font-size: 14px; }
	.track { background: var(--w-line); border-radius: 4px; height: 18px; }
	.fill { border-radius: 4px; height: 18px; }
	.fill.hand { background: #655f6b; width: 100%; }
	.fill.us { background: var(--w-accent); }
	.lc.dashed { border-style: dashed; }
	.lc.dashed p { margin: 6px 0 0; }
</style>
