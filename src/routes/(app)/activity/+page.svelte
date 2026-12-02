<script lang="ts">
	import Lane from '#lib/components/Lane.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const kinds: [string, string][] = [['', 'All'], ['agent', 'AGENT'], ['rules', 'RULES'], ['person', 'YOU'], ['supplier', 'SUPPLIER'], ['system', 'SYSTEM']];
	const fmt = (s: string) => s.replace('T', ' ').slice(0, 16);
	const href = (ref: string) => (/^LOT-/.test(ref) ? `/lots/${ref}` : /^DOC-/.test(ref) ? `/documents/${ref}` : '');
</script>
<svelte:head><title>Activity · Lottrace</title></svelte:head>
<div class="head">
	<h1 class="h">Activity <span class="mu sub">every step, who took it, under which rule set</span></h1>
	<a class="btn" href="/api/activity?format=csv" download>Export CSV</a>
</div>
<div class="chips" role="group" aria-label="Filter by who acted">
	{#each kinds as [k, label]}
		<a class="chip" class:on={data.actor === k} href={k ? `?actor=${k}` : '?'} aria-current={data.actor === k ? 'true' : undefined}>{label}</a>
	{/each}
</div>
{#if !data.all}
	<Empty title="Nothing recorded yet">Steps appear here as lots are imported, read, checked and packed.</Empty>
{:else}
	<div class="c scroll-x tbl">
		<table>
			<thead><tr><th class="th">When</th><th class="th">Who</th><th class="th">What</th><th class="th">On</th><th class="th">Rule set</th></tr></thead>
			<tbody>
				{#each data.rows as a (a.id)}
					<tr>
						<td class="td m mu">{fmt(a.at)}</td>
						<td class="td"><Lane kind={a.actor_kind} />{#if a.actor_id && a.actor_kind === 'person'} <span class="mu">{a.actor_id}</span>{/if}</td>
						<td class="td">{a.action}</td>
						<td class="td m">{#if href(a.object_ref)}<a href={href(a.object_ref)}>{a.object_ref}</a>{:else}{a.object_ref}{/if}</td>
						<td class="td m mu">{a.ruleset_version ?? ''}</td>
					</tr>
				{/each}
				{#if !data.rows.length}<tr><td class="td mu" colspan="5">No steps by this actor.</td></tr>{/if}
			</tbody>
		</table>
	</div>
{/if}
<div class="c dashed"><span class="mu">Nothing here can be edited or deleted. Export as CSV for an auditor.</span></div>
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.head h1 { font-size: 28px; flex: 1 1 280px; }
	.sub { font-size: 16px; font-weight: 500; }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.chip { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--btn-line); color: var(--ink); text-decoration: none; font-weight: 600; font-size: 13.5px; }
	.chip.on { background: #40202f; color: #f6a5cc; border-color: #f6a5cc; }
	.tbl { padding: 4px 6px; }
	table { min-width: 760px; }
</style>
