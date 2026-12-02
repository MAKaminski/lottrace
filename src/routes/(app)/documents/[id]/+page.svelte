<script lang="ts">
	import Lane from '#lib/components/Lane.svelte';
	import PaperView from '#lib/components/PaperView.svelte';
	let { data } = $props();
	const v = $derived(data.v);
	const r = $derived(v.reading);
	const KIND: Record<string, string> = { coc: 'Certificate of Conformance', mill_cert: 'Mill certificate', letter: 'Letter', declaration: 'Declaration', invoice: 'Invoice', packing_list: 'Packing list', other: 'Other' };
	const STEP: Record<string, string> = { mined: 'Mined', refined: 'Refined', separated: 'Separated', melted: 'Melted', produced: 'Produced', shipped_from: 'Shipped from' };
	const pass = $derived(v.findings.filter((f) => f.result === 'pass').map((f) => f.rule));
	const rest = $derived(v.findings.filter((f) => f.result !== 'pass' && f.result !== 'not_applicable').map((f) => f.rule));
	const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : (xs[0] ?? ''));
</script>
<svelte:head><title>{v.doc.filename} · Lottrace</title></svelte:head>
<div>
	<a href={v.doc.lot_id ? `/lots/${v.doc.lot_id}` : '/documents'} class="mu back">← {v.doc.lot_id ?? 'Documents'}</a>
	<h1 class="h">{v.doc.filename}</h1>
</div>
<div class="row">
	<div class="paperwrap"><PaperView paper={v.paper} title={v.doc.kind ? (KIND[v.doc.kind] ?? v.doc.kind) : ''} pdfHref="/api/docs/{v.doc.doc_ref}/file" /></div>
	<div class="col side">
		<div class="c"><Lane kind="agent" /> <b>what this document says</b>
			{#if r}
				<table class="mt"><tbody>
					<tr><td class="td mu">Type</td><td class="td">{v.doc.kind ? (KIND[v.doc.kind] ?? v.doc.kind) : '—'}</td></tr>
					<tr><td class="td mu">Scope</td><td class="td {r.scope === 'lot_specific' ? 'g' : 'a'}">{r.scope === 'lot_specific' ? 'Names this lot and part' : 'Blanket, no lot named'}</td></tr>
					<tr><td class="td mu">Origin</td><td class="td m">{r.origin_country ?? '—'}</td></tr>
					<tr><td class="td mu">Step certified</td><td class="td">{r.step_certified ? (STEP[r.step_certified] ?? r.step_certified) : 'None stated'}</td></tr>
					<tr><td class="td mu">Clause named</td><td class="td {r.clause_named ? 'g' : 'a'}">{r.clause_named ?? 'None'}</td></tr>
					<tr><td class="td mu">Hedge words</td><td class="td {r.hedge_words?.length ? 'a' : 'g'}">{r.hedge_words?.length ? r.hedge_words.map((h) => `"${h}"`).join(', ') : 'None found'}</td></tr>
					<tr><td class="td mu">Signed and dated</td><td class="td {r.signed && r.dated ? 'g' : 'a'}">{r.signed && r.dated ? `Yes, ${r.dated}` : r.signed ? 'Signed, not dated' : r.dated ? 'Dated, not signed' : 'No'}</td></tr>
					<tr><td class="td mu">Confidence</td><td class="td">{Math.round(Number(r.confidence) * 100)}%</td></tr>
				</tbody></table>
			{:else}
				<p class="mu">The agent has not read this document yet.</p>
			{/if}
		</div>
		<div class="c"><b>Supports</b>
			{#if v.doc.lot_id && v.findings.length}
				<p class="sup"><a href="/lots/{v.doc.lot_id}">{v.doc.lot_id}</a> · {#if pass.length}{list(pass)}.{:else}No rule yet.{/if}{#if rest.length} Does not satisfy {list(rest)}.{/if}</p>
			{:else if v.doc.lot_id}
				<p class="sup"><a href="/lots/{v.doc.lot_id}">{v.doc.lot_id}</a> · No rule results yet.</p>
			{:else}
				<p class="sup mu">Not matched to a lot yet.</p>
			{/if}
		</div>
		<div class="c dashed"><span class="mu">The quote must appear word for word in the file, or the reading is rejected.</span></div>
	</div>
</div>
<style>
	.back { font-size: 13.5px; }
	h1 { font-size: 26px; overflow-wrap: anywhere; }
	.paperwrap { flex: 2 1 480px; min-width: 0; }
	.side { flex: 1 1 340px; gap: 12px; }
	.mt { margin-top: 6px; }
	.sup { margin: 6px 0 0; }
</style>
