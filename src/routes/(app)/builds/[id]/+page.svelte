<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Lane from '#lib/components/Lane.svelte';
	import Quote from '#lib/components/Quote.svelte';
	import Action from '#lib/components/Action.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const v = $derived(data.v);
	const b = $derived(v.build);
	const GRADES: [string, string][] = [['A', 'Mill or test report tied to this lot by a heat or batch number'], ['B', 'Signed certificate that names this lot or part'], ['C', 'Blanket letter about the supplier’s products'], ['D', 'Nothing on file']];
	const tone = $derived(v.word === 'RELEASE' ? 'g' : v.word === 'REJECT' ? 'r' : 'a');
	const rejected = $derived(v.lots.filter((l: any) => l.word === 'REJECT').map((l: any) => l.lot_id));
</script>
<svelte:head><title>{b.build_no} · Lottrace</title></svelte:head>
<div class="head">
	<div class="grow">
		<a href="/builds" class="mu back">← Builds</a>
		<h1 class="h">Build {b.build_no} · {b.description} <Status state={v.word} /></h1>
		<div class="m mu">{b.quantity.toLocaleString('en-US')} units · customer order {b.customer_order} · due {b.delivered_on} · checked under the rule set for that date</div>
	</div>
	<a class="btn" href="/lots">Lots</a>
	{#if v.packable}
		{#if data.canPack}<Action path="/api/packs" body={{ build: b.id }} label="Build evidence pack" primary />{/if}
	{:else}
		<button type="button" class="btn" disabled aria-disabled="true" title="Locked until every lot is compliant">Build evidence pack</button>
		<span class="mu small lock">Locked until every lot is compliant</span>
	{/if}
</div>
{#if !v.lots.length}
	<Empty title="No lots added yet">Import a CSV of build and lot numbers. <a href="/import">Import</a></Empty>
{:else}
	<div class="c banner" class:g-b={tone === 'g'} class:r-b={tone === 'r'}>
		<Lane kind="rules" />
		{#if v.word === 'RELEASE'}All lots are released. <b>{v.summary}.</b> The pack is unlocked.
		{:else if v.word === 'REJECT'}<b>REJECT: {rejected.join(', ')} {rejected.length === 1 ? 'is' : 'are'} rejected.</b> A build takes the worst word of the lots in it. {v.summary} stop this build.
		{:else}A build takes the worst word of the lots in it. <b>{v.summary} hold this build.</b> The pack unlocks when every lot is released.{/if}
	</div>
	<div class="c tbl scroll-x">
		<table>
			<thead><tr><th class="th">Lot</th><th class="th">Goes into the product as</th><th class="th">Word</th><th class="th">Evidence grade</th><th class="th">Rests on</th><th class="th">Reason</th></tr></thead>
			<tbody>
				{#each v.lots as l (l.lot_id)}
					<tr>
						<td class="td m"><a href="/lots/{l.lot_id}" title={l.lot_id}>{l.lot_id.split('-').pop()}</a></td>
						<td class="td">{l.material ?? l.part_no}<div class="m mu">{l.supplier}</div></td>
						<td class="td"><Status state={l.word} /></td>
						<td class="td"><b>{l.grade}</b></td>
						<td class="td">{#if l.restsOn}<Quote text={l.restsOn.span} source={l.restsOn.filename} page={l.restsOn.page} />{:else}<span class="mu">No origin statement on file</span>{/if}</td>
						<td class="td mu">{l.reason}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
<div class="row">
	<div class="c half">
		<b>Evidence grade</b>
		<div class="grades">{#each GRADES as [g, t]}<b>{g}</b><span>{t}</span>{/each}</div>
		<p class="mu small">{v.gradeLine}</p>
	</div>
	<div class="c half"><b>How lots get onto a build</b><p class="mu mt0">Pick them here, import a CSV of build and lot numbers, or send them from your ERP when stock is issued. One level only: a build and its lots.</p></div>
</div>
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.grow { flex: 1 1 320px; }
	.head h1 { font-size: 26px; }
	.back, .small { font-size: 13.5px; }
	.lock { flex: 1 1 100%; text-align: right; }
	.banner { border-color: var(--warn); }
	.banner.g-b { border-color: var(--ok); }
	.banner.r-b { border-color: var(--bad); }
	.tbl { padding: 4px 6px; }
	table { min-width: 900px; }
	.half { flex: 1 1 360px; min-width: 0; }
	.grades { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin-top: 8px; font-size: 14.5px; }
	.mt0 { margin: 6px 0 0; }
</style>
