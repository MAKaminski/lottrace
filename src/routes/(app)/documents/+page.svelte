<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const KIND: Record<string, string> = { coc: 'Certificate of Conformance', mill_cert: 'Mill certificate', letter: 'Letter', declaration: 'Declaration', invoice: 'Invoice', packing_list: 'Packing list', other: 'Other' };
</script>
<svelte:head><title>Documents · Lottrace</title></svelte:head>
<div class="head">
	<h1 class="h">Documents</h1>
	<a class="btn p" href="/import">Upload documents</a>
</div>
{#if !data.documents.length}
	<Empty title="No documents yet">Upload supplier certificates, mill reports and letters. <a href="/import">Import</a></Empty>
{:else}
	<div class="c table scroll-x">
		<table>
			<thead><tr><th class="th">File</th><th class="th">Kind</th><th class="th">Lot</th><th class="th">Origin</th><th class="th">Reading</th><th class="th">Uploaded</th></tr></thead>
			<tbody>
				{#each data.documents as d (d.doc_ref)}
					<tr>
						<td class="td m"><a href="/documents/{d.doc_ref}">{d.filename}</a></td>
						<td class="td">{d.kind ? (KIND[d.kind] ?? d.kind) : '—'}</td>
						<td class="td m">{#if d.lot_id}<a href="/lots/{d.lot_id}">{d.lot_id}</a>{:else}<span class="mu">Not matched</span>{/if}</td>
						<td class="td m">{d.origin_country ?? '—'}</td>
						<td class="td">{#if d.reading}<Status state={d.reading} />{:else}<span class="mu">Not read yet</span>{/if}</td>
						<td class="td m mu">{d.uploaded_at?.slice(0, 10)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.head h1 { font-size: 28px; flex: 1 1 200px; }
	.table { padding: 4px 6px; }
	table { min-width: 760px; }
</style>
