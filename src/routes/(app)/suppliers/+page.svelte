<script lang="ts">
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
</script>
<svelte:head><title>Suppliers · Lottrace</title></svelte:head>
<div class="head">
	<h1 class="h">Suppliers</h1>
	<a class="btn" href="/requests">Supplier requests</a>
</div>
{#if !data.suppliers.length}
	<Empty title="No suppliers yet">Suppliers appear when you import a lot list. <a href="/import">Import</a></Empty>
{:else}
	<div class="c table scroll-x">
		<table>
			<thead><tr><th class="th">Supplier</th><th class="th">Lots</th><th class="th">Open gaps</th><th class="th">Requests</th><th class="th">Contact</th></tr></thead>
			<tbody>
				{#each data.suppliers as s (s.id)}
					<tr>
						<td class="td"><b>{s.name}</b></td>
						<td class="td m">{#each s.lots as l, i}{#if i}, {/if}<a href="/lots/{l}">{l.split('-').pop()}</a>{:else}<span class="mu">none</span>{/each}</td>
						<td class="td">{#if s.gaps.length}<span class="st {s.gaps.some((g) => g.state === 'blocked') ? 'r' : 'a'}">● {plural(s.gaps.length, 'lot')}</span> <span class="mu m">{s.gaps.map((g) => g.lot_id.split('-').pop()).join(', ')}</span>{:else}<span class="st g">● None</span>{/if}</td>
						<td class="td">{#if s.requests.total}{s.requests.draft} draft · {s.requests.open} open · {s.requests.answered} answered{:else}<span class="mu">None</span>{/if}</td>
						<td class="td m">{#if s.contact_email}{s.contact_email}{:else}<span class="mu">none on file</span>{/if}</td>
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
