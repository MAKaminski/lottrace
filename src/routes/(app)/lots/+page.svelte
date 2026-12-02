<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const l = $derived(data.list);
	const shown = $derived(data.filter ? l.lots.filter((x) => x.state === data.filter) : l.lots);
	const chips = $derived([
		['', `All ${l.counts.all}`, ''], ['compliant', `${l.counts.compliant ?? 0} compliant`, 'g'],
		['needs_evidence', `${l.counts.needs_evidence ?? 0} need evidence`, 'a'], ['blocked', `${l.counts.blocked ?? 0} blocked`, 'r']
	]);
</script>
<svelte:head><title>Lots · Lottrace</title></svelte:head>
<div class="head">
	<h1 class="h">Lots</h1>
	<a class="btn" href="/import">Import</a>
	<a class="btn" href="/rules#sweep">Run 2027 sweep</a>
	<a class="btn p" href="/packs">Build evidence pack</a>
</div>
<div class="c strip">
	<span><span class="ag">AGENT</span> read {l.agentRead} documents and drafted {l.agentDrafted} supplier requests</span>
	<span><span class="ru">RULES</span> checked {l.counts.all} lots against {l.rulesChecked} rules</span>
	<span><span class="hu">YOU</span> <a href="/review">{l.reviews} {l.reviews === 1 ? 'reading' : 'readings'} to review</a> · <a href="/requests">{l.drafts} {l.drafts === 1 ? 'request' : 'requests'} to approve</a></span>
</div>
<div class="chips" role="group" aria-label="Filter by status">
	{#each chips as [key, label, cls]}
		<a class="st {cls}" class:on={data.filter === key} href={key ? `?state=${key}` : '?'} aria-current={data.filter === key ? 'true' : undefined}>{key ? '● ' : ''}{label}</a>
	{/each}
	<span class="mu note">{l.asOfNote}</span>
</div>
{#if !l.lots.length}
	<Empty title="No lots yet">Import a lot list to start. <a href="/import">Import</a></Empty>
{:else}
	<div class="c table scroll-x">
		<table>
			<thead><tr><th class="th">Lot</th><th class="th">Material</th><th class="th">Supplier</th><th class="th">Stated origin</th><th class="th">Status</th><th class="th">Next step</th></tr></thead>
			<tbody>
				{#each shown as lot (lot.lot_id)}
					<tr>
						<td class="td m"><a href="/lots/{lot.lot_id}">{lot.lot_id}</a></td>
						<td class="td">{lot.material}</td>
						<td class="td">{lot.supplier}</td>
						<td class="td m">{lot.origin_country ?? '—'}</td>
						<td class="td"><Status state={lot.state} /></td>
						<td class="td">{#if lot.next.href}<a href={lot.next.href}>{lot.next.label}</a>{:else}{lot.next.label}{/if}</td>
					</tr>
				{/each}
				{#if !shown.length}<tr><td class="td mu" colspan="6">No lots with this status.</td></tr>{/if}
			</tbody>
		</table>
	</div>
{/if}
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.head h1 { font-size: 28px; flex: 1 1 200px; }
	.strip { display: flex; flex-wrap: wrap; gap: 10px 28px; align-items: center; }
	.chips { display: flex; flex-wrap: wrap; gap: 8px 22px; align-items: center; }
	.chips a { text-decoration: none; padding: 4px 2px; border-bottom: 2px solid transparent; }
	.chips a.on { border-bottom-color: currentColor; }
	.chips a:not(.g):not(.a):not(.r) { color: var(--ink); }
	.note { margin-left: auto; }
	.table { padding: 4px 6px; }
	table { min-width: 860px; }
</style>
