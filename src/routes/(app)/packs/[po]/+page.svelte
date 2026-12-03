<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Quote from '#lib/components/Quote.svelte';
	import Action from '#lib/components/Action.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const p = $derived(data.p);
	const lots = $derived(p.preview.lots);
	let msg = $state('');
	const fmt = (s: string) => s.replace('T', ' ').slice(0, 16);
	async function link(id: string, file: 'pdf' | 'xlsx' | 'json') {
		msg = '';
		try {
			const res = await fetch(`/api/packs/${id}/share?file=${file}`);
			const d = await res.json();
			if (!res.ok) throw new Error(d.error ?? `${res.status}`);
			return d.url as string;
		} catch (e) {
			msg = (e as Error).message;
			return null;
		}
	}
	async function download(id: string, file: 'pdf' | 'xlsx') {
		const url = await link(id, file);
		if (url) window.open(url, '_blank', 'noopener');
	}
	async function copy(id: string) {
		const url = await link(id, 'pdf');
		if (!url) return;
		try { await navigator.clipboard.writeText(url); msg = 'Share link copied. It expires in 7 days.'; } catch { msg = url; }
	}
</script>
<svelte:head><title>Pack PO {p.po} · Lottrace</title></svelte:head>
<div class="head">
	<div class="grow"><a href="/packs" class="mu back">← Evidence packs</a><h1 class="h">Evidence pack · PO {p.po}</h1></div>
	{#if data.canBuild && lots.length}<Action path="/api/packs" body={{ po: p.po }} label="Build pack" primary />{/if}
</div>
<div class="row">
	<div class="c side">
		<b>Lots in this pack</b>
		<table class="mt"><tbody>
			{#each lots as l (l.lot_id)}<tr><td class="td m"><a href="/lots/{l.lot_id}">{l.lot_id}</a></td><td class="td">{l.part_no}</td><td class="td"><Status state="compliant" /></td></tr>{/each}
			{#each p.excluded as x (x.lot_id)}<tr><td class="td m mu"><a href="/lots/{x.lot_id}">{x.lot_id}</a></td><td class="td mu">left out</td><td class="td"><Status state={x.state} /></td></tr>{/each}
		</tbody></table>
		<p class="mu small">Only compliant lots go in. {#each p.excluded as x, i}{i ? ' ' : ''}<a href="/lots/{x.lot_id}">See why {x.lot_id} is not ready.</a>{/each}</p>
	</div>
	<div class="paper main">
		<div class="ph"><b class="t">Origin evidence pack</b><span class="s">{p.preview.org} · PO {p.po} · preview · rule set {p.preview.ruleset_version}</span></div>
		<hr />
		{#if !lots.length}
			<Empty title="No compliant lots on this order yet">Resolve the lots listed on the left, then build the pack.</Empty>
		{:else}
			<div class="scroll-x"><table class="pt">
				<thead><tr><th>Lot</th><th>Part</th><th>Supplier</th><th>Origin</th><th>Evidence, quoted</th><th>Source</th><th>Grade</th><th>Rules run</th></tr></thead>
				<tbody>
					{#each lots as l (l.lot_id)}
						<tr>
							<td>{l.lot_id}</td><td>{l.part_no}</td><td>{l.supplier}</td><td>{l.origin_country ?? '—'}</td>
							<td><Quote text={l.evidence_span} /></td>
							<td>{l.source_file ?? '—'}{l.page ? ` p.${l.page}` : ''}</td>
							<td><b>{l.grade}</b></td>
							<td>{l.rules.map((r) => r.rule).join(', ')}</td>
						</tr>
					{/each}
				</tbody>
			</table></div>
		{/if}
		<p class="foot">Built by Lottrace from supplier statements. Not a legal determination. A grade says how strong the paper is. It does not say the paper is true.</p>
	</div>
</div>
<div class="c">
	<b>Packs built for PO {p.po}</b>
	<p class="mt0 row dl"><a class="btn" href="/api/packs/preview?po={p.po}&format=pdf" target="_blank" rel="noopener">Download PDF (preview)</a><a class="btn" href="/api/packs/preview?po={p.po}&format=xlsx">Download spreadsheet (preview)</a><a class="btn" href="/api/packs/preview?po={p.po}&format=json">JSON</a></p>
	{#if !p.built.length}
		<p class="mu mt0">No pack has been built and shared for this order yet. The preview above is exactly what it would contain today.</p>
	{:else}
		<table class="mt"><tbody>
			{#each p.built as b (b.id)}
				<tr>
					<td class="td m">{b.id}</td><td class="td m mu">{fmt(b.built_at)} · rule set {b.ruleset_version}</td>
					<td class="td acts">
						<button type="button" class="btn p" onclick={() => download(b.id, 'pdf')}>Download PDF</button>
						<button type="button" class="btn" onclick={() => download(b.id, 'xlsx')}>Download spreadsheet</button>
						<button type="button" class="btn" onclick={() => copy(b.id)}>Copy share link</button>
					</td>
				</tr>
			{/each}
		</tbody></table>
	{/if}
	{#if msg}<p class="mt0" role="status">{msg}</p>{/if}
</div>
<style>
	.dl { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.grow { flex: 1 1 240px; }
	.head h1 { font-size: 28px; }
	.back { font-size: 13.5px; }
	.side { flex: 1 1 300px; min-width: 0; }
	.main { flex: 2 1 520px; min-width: 0; font-family: var(--font-text); }
	.mt { margin-top: 6px; }
	.mt0 { margin: 8px 0 0; }
	.small { font-size: 13.5px; }
	.ph { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
	.t { font-size: 18px; }
	.s { font-size: 12px; }
	hr { border: none; border-top: 1px solid #c9c4cf; margin: 10px 0; }
	.pt { font-size: 13px; min-width: 760px; }
	.pt th { text-align: left; padding: 5px 4px; }
	.pt td { padding: 6px 4px; border-top: 1px solid #dcd8e0; vertical-align: top; }
	.paper :global(.q) { background: #fff; border-left-color: var(--w-accent); font-size: 12.5px; }
	.foot { font-size: 12px; color: #655f6b; margin: 14px 0 0; }
	.acts { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
