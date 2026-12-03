<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Lane from '#lib/components/Lane.svelte';
	import Quote from '#lib/components/Quote.svelte';
	import Action from '#lib/components/Action.svelte';
	let { data } = $props();
	const v = $derived(data.v);
	const RULE_TITLE: Record<string, string> = { R1: 'Magnet, tantalum or tungsten origin outside covered countries (DFARS 252.225-7052)', R2: 'Signed document names this lot (Lottrace evidence standard)', R3: 'Origin stated back to the mine (DFARS 252.225-7052, from 2027-01-01)' };
	const draft = $derived(v.requests.find((r: any) => r.state === 'draft'));
	const ev = $derived(v.result.evidence.find((e: any) => e.origin_country) ?? v.result.evidence[0]);
	const reading = $derived(v.readings.find((r: any) => r.filename === ev?.filename) ?? v.readings[0]);
	const stepNames = ['mined', 'refined', 'separated', 'melted', 'produced'];
	const fmt = (s: string) => s?.replace('T', ' ').slice(5, 16);
</script>
<svelte:head><title>{v.lot.lot_id} · Lottrace</title></svelte:head>
<div class="head">
	<div class="grow">
		<a href="/lots" class="mu back">← Lots</a>
		<h1 class="h">{v.lot.lot_id} <Status state={v.lot.state} /></h1>
		<div class="m mu">{v.lot.part_no} · {v.lot.material} · {v.lot.supplier} · {v.lot.quantity.toLocaleString('en-US')} pcs · PO {v.lot.po_number}</div>
	</div>
	<a class="btn" href="/import?lot={v.lot.lot_id}">Add document</a>
	{#if draft}<a class="btn p" href="/requests#{draft.id}">Review drafted request</a>
	{:else if v.lot.state === 'needs_evidence' && data.can.draft}<Action path="/api/lots/{v.lot.lot_id}/request" label="Draft a supplier request" primary />{/if}
</div>
<div class="row">
	<div class="col half">
		<div class="c">
			<b>Rule results</b> <Lane kind="rules" /> <span class="m mu">rule set {v.ruleset}</span>
			<table class="mt"><tbody>
				{#each v.result.findings as f}
					<tr><td class="td"><Status state={f.result} /></td><td class="td"><a href="/rules#{f.rule}">{f.rule}</a> {RULE_TITLE[f.rule]}<div class="mu small">{f.detail}</div></td></tr>
				{/each}
			</tbody></table>
			<p class="small"><b>Word at the dock:</b> <Status state={v.word} /> · <b>Evidence grade {v.grade}</b> <span class="mu">— {v.gradeLine}</span></p>
		</div>
		{#if draft}
			<div class="c"><b>What the agent drafted</b> <Lane kind="agent" />
				<p>A request to {v.lot.supplier} for {draft.asks_for}.</p>
				<a class="btn p" href="/requests#{draft.id}">Review and send</a></div>
		{/if}
		<div class="c"><b>History</b>
			<table class="mt small"><tbody>
				{#each v.history as h}
					<tr><td class="td m mu">{fmt(h.at)}</td><td class="td"><Lane kind={h.actor_kind} /></td><td class="td">{h.action}{#if h.actor_id && h.actor_kind === 'person'} <span class="mu">· {h.actor_id}</span>{/if}</td></tr>
				{/each}
				{#if !v.history.length}<tr><td class="td mu">Nothing recorded yet.</td></tr>{/if}
				{#if draft}<tr><td class="td m mu">waiting</td><td class="td"><Lane kind="person" /></td><td class="td">Approve the request</td></tr>{/if}
			</tbody></table>
		</div>
	</div>
	<div class="col half">
		{#if !v.docs.length}
			<div class="c dashed"><b>No document received</b><p class="mu">The dock word is HOLD until a supplier document is read. <a href="/import?lot={v.lot.lot_id}">Upload one</a>.</p></div>
		{:else}
			{#each v.readings as r}
				<div class="c">
					<Quote text={r.evidence_span} source="{r.filename} · {r.kind ?? 'document'}" page={r.page} href="/documents/{r.doc_ref}" />
					<table class="mt"><tbody>
						<tr><td class="td mu">Origin country</td><td class="td m">{r.origin_country ?? '—'}</td></tr>
						<tr><td class="td mu">Reading</td><td class="td"><Status state={r.status} /> <span class="mu">{Math.round(Number(r.confidence) * 100)}% sure{r.scanned ? ' · scanned' : ''}</span></td></tr>
						<tr><td class="td mu">Process step certified</td><td class="td">{r.step_certified ?? '—'}</td></tr>
						<tr><td class="td mu">Scope</td><td class="td">{r.scope === 'lot_specific' ? 'Names this lot or part' : 'Blanket: names no lot or part'}</td></tr>
						{#if ['ndfeb_magnet', 'smco_magnet', 'tantalum', 'tungsten'].includes(v.lot.material_class)}
							<tr><td class="td mu">Mined, refined, separated</td><td class="td" class:a={!r.upstream_stated}>{r.upstream_stated ? 'Stated' : 'Not stated in this document'}</td></tr>
						{/if}
						<tr><td class="td mu">Signer and date</td><td class="td">{r.signed ? 'Signed' : 'Not signed'} · {r.dated ?? 'no date'}</td></tr>
						{#if r.hedge_words?.length}<tr><td class="td mu">Hedge words</td><td class="td a">{r.hedge_words.map((w: string) => `"${w}"`).join(', ')}</td></tr>{/if}
					</tbody></table>
					<p class="mt0"><a href="/documents/{r.doc_ref}">Open the document</a>{#if r.status === 'proposed'} · <a href="/review">Review this reading</a>{/if}</p>
				</div>
			{/each}
		{/if}
		{#if v.steps.length}
			<div class="c"><b>Origin steps</b> <span class="mu small">stated in documents; "?" = not stated</span>
				<table class="mt small"><tbody>
					{#each v.steps as s}<tr><td class="td">{s.step}</td><td class="td m">{s.stated ? (s.country ?? '—') : '?'}</td><td class="td mu">{s.stated ? (s.place ?? '') : 'not stated'}</td></tr>{/each}
				</tbody></table>
				<a href="/orders/{v.lot.po_number}/trace">See it on the order map</a>
			</div>
		{/if}
	</div>
</div>
<style>
	.head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.grow { flex: 1 1 320px; }
	.back { font-size: 13.5px; }
	h1 { font-size: 26px; }
	.half { flex: 1 1 440px; }
	.mt { margin-top: 6px; } .mt0 { margin: 10px 0 0; }
	.small { font-size: 14px; }
</style>
