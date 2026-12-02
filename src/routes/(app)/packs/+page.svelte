<script lang="ts">
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const l = $derived(data.l);
	const fmt = (s: string | null) => (s ? s.replace('T', ' ').slice(0, 16) : '—');
</script>
<svelte:head><title>Evidence packs · Lottrace</title></svelte:head>
<h1 class="h head">Evidence packs</h1>
<p class="mu lead">One pack per purchase order. Only compliant lots go in.</p>
{#if !l.orders.length}
	<Empty title="No purchase orders yet">Import lots to see them here. <a href="/import">Import</a></Empty>
{:else}
	<div class="c scroll-x tbl">
		<table>
			<thead><tr><th class="th">Purchase order</th><th class="th">Lots</th><th class="th">Ready for a pack</th><th class="th">Packs built</th><th class="th">Last built</th><th class="th"><span class="visually-hidden">Open</span></th></tr></thead>
			<tbody>
				{#each l.orders as o (o.po)}
					<tr>
						<td class="td m"><a href="/packs/{o.po}">PO {o.po}</a></td>
						<td class="td m">{o.lots}</td>
						<td class="td m" class:g={o.ready === o.lots} class:a={o.ready < o.lots}>{o.ready} of {o.lots}</td>
						<td class="td m">{o.built}</td>
						<td class="td m mu">{fmt(o.last)}</td>
						<td class="td"><a href="/packs/{o.po}">Open</a></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
<p class="mu small">Not a legal determination. A grade says how strong the paper is. It does not say the paper is true.</p>
<style>
	.head { font-size: 28px; }
	.lead { margin: 0; }
	.tbl { padding: 4px 6px; }
	table { min-width: 680px; }
	.small { font-size: 13.5px; margin: 0; }
</style>
