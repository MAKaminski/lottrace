<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import TraceMap from '#lib/components/TraceMap.svelte';
	let { data } = $props();
	const t = $derived(data.trace);
	const STEP: Record<string, string> = { mined: 'Mined', refined: 'Refined', separated: 'Separated', melted: 'Melted', produced: 'Produced', shipped_from: 'Shipped from' };
	const stepName = (s: string) => STEP[s] ?? s;
</script>
<svelte:head><title>Trace PO {t.po} · Lottrace</title></svelte:head>
<div class="head">
	<h1 class="h">Trace an order</h1>
	<nav class="row" aria-label="Purchase orders">
		{#each t.orders as po}
			{#if po === t.po}<span class="btn p" aria-current="page">PO {po}</span>{:else}<a class="btn" href="/orders/{po}/trace">PO {po}</a>{/if}
		{/each}
		<a class="btn" href="/packs/{t.po}">Evidence pack</a>
	</nav>
</div>
<div class="row mtop">
	<div class="c tree">
		<b>PO {t.po}</b> <span class="mu">· {t.counts.lots} lots · {t.counts.stated} stated steps · {t.counts.unstated} not stated</span>
		<div class="lots">
			{#each t.lots as lot}
				<div class="lot">
					<div><a class="m" href="/lots/{lot.lot_id}">{lot.lot_id}</a> {lot.part_no} <Status state={lot.state} /></div>
					{#each lot.steps as s}
						<div class="step mu" class:un={!s.stated}>
							{#if s.stated}
								{stepName(s.step)} · {s.point?.label ?? s.country ?? '—'}
							{:else}
								<span class="a"><b>?</b> {stepName(s.step)} · not stated</span>
							{/if}
						</div>
					{/each}
					{#if !lot.steps.length}<div class="step mu">No steps recorded.</div>{/if}
				</div>
			{/each}
		</div>
	</div>
	<div class="map">
		<TraceMap lots={t.lots} dock={t.dock} legend={t.legend} label="Map of supplier sites for purchase order {t.po}" />
		<div class="c dashed"><span class="ag">AGENT</span> <span class="mu">pulls each place from the quoted sentence.</span> <span class="ru">RULES</span> <span class="mu">colour the line. Nothing on this map is guessed: a place appears only when a document names it.</span></div>
	</div>
</div>
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	h1 { font-size: 28px; flex: 1 1 240px; }
	.mtop { margin-top: 16px; }
	.tree { flex: 1 1 400px; min-width: 0; align-self: flex-start; }
	.map { flex: 2 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
	.lots { margin-top: 12px; }
	.lot { border-left: 2px solid var(--line); margin-left: 8px; padding: 2px 0 10px 16px; }
	.step { border-left: 2px solid var(--btn-line); margin: 4px 0 0 6px; padding-left: 12px; font-size: 14px; }
	.step.un { border-left: 2px dashed var(--warn); }
	.btn { min-height: 44px; display: inline-flex; align-items: center; }
</style>
