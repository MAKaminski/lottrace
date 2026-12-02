<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const builds = $derived(data.l.builds);
</script>
<svelte:head><title>Builds · Lottrace</title></svelte:head>
<div class="head"><h1 class="h">Builds</h1><a class="btn" href="/import">Import builds</a></div>
<p class="mu lead">A build takes the worst word of the lots in it.</p>
{#if !builds.length}
	<Empty title="No builds yet">Import a CSV of build and lot numbers. <a href="/import">Import</a></Empty>
{:else}
	<div class="c scroll-x tbl">
		<table>
			<thead><tr><th class="th">Build</th><th class="th">Part</th><th class="th">Customer order</th><th class="th">Delivered on</th><th class="th">Lots</th><th class="th">Word</th><th class="th">Summary</th></tr></thead>
			<tbody>
				{#each builds as b (b.id)}
					<tr>
						<td class="td m"><a href="/builds/{b.build_no}">{b.build_no}</a></td>
						<td class="td">{b.description} <span class="m mu">{b.part_no}</span></td>
						<td class="td m">{b.customer_order}</td>
						<td class="td m">{b.delivered_on}</td>
						<td class="td m">{b.lots}</td>
						<td class="td"><Status state={b.word} /></td>
						<td class="td">{b.summary}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.head h1 { font-size: 28px; flex: 1 1 200px; }
	.lead { margin: 0; }
	.tbl { padding: 4px 6px; }
	table { min-width: 800px; }
</style>
