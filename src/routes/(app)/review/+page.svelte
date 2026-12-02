<script lang="ts">
	import Action from '#lib/components/Action.svelte';
	import Lane from '#lib/components/Lane.svelte';
	import Empty from '#lib/components/Empty.svelte';
	import PaperView from '#lib/components/PaperView.svelte';
	let { data } = $props();
	const q = $derived(data.q);
	const sel = $derived(q.selected);
	let code = $state('');
	const codeOk = $derived(/^[A-Z]{2}$/.test(code.toUpperCase()));
	const pct = (n: number) => `${Math.round(Number(n) * 100)}%`;
	const why = (r: { hedge_words: string[]; scope: string | null; evidence_span: string | null; lot_id: string | null }) => {
		const bits: string[] = [];
		if (r.hedge_words?.length) bits.push(`Hedge words: ${r.hedge_words.map((h) => `"${h}"`).join(', ')}.`);
		if (r.scope === 'blanket') bits.push('Blanket statement, no lot named.');
		if (!r.lot_id) bits.push('Not matched to a lot yet.');
		if (!r.evidence_span) bits.push('No origin sentence found.');
		return bits.join(' ') || 'Below the confidence the agent needs to be trusted without a person.';
	};
	const short = (r: { hedge_words: string[]; scope: string | null }) => (r.hedge_words?.length ? 'Hedged wording' : 'Low confidence') + (r.scope === 'blanket' ? ', no lot named' : '');
	const reason = $derived(data.can ? '' : 'Your role cannot review readings.');
</script>
<svelte:head><title>Review · Lottrace</title></svelte:head>
<h1 class="h title">Review {#if q.reviews.length}<span class="mu sub">{q.reviews.length} {q.reviews.length === 1 ? 'reading' : 'readings'} the agent was unsure of</span>{/if}</h1>
{#if q.paused}
	<div class="c banner" role="status"><Lane kind="agent" /> <b>The agent is paused.</b> <span class="mu">The model did not answer in the last day. Every new document lands here for manual entry.</span></div>
{/if}
{#if !sel}
	<Empty title="Nothing to review">Readings the agent is unsure of show up here. <a href="/lots">Back to lots</a></Empty>
	{#if q.doneToday.length}<div class="c dashed"><span class="mu">Done today: {q.doneToday.map((d) => `${d.object_ref}, ${d.action}`).join(' · ')}</span></div>{/if}
{:else}
	<div class="row">
		<nav class="col queue" aria-label="Readings to review">
			{#each q.reviews as r (r.id)}
				<a class="c item" class:on={r.id === sel.id} href="?id={r.id}" aria-current={r.id === sel.id ? 'true' : undefined}>
					<b>{r.lot_id ?? r.doc_ref}</b>
					<div class="mu">{short(r)} · {pct(r.confidence)}</div>
				</a>
			{/each}
			{#if q.doneToday.length}<div class="c dashed"><span class="mu">Done today: {q.doneToday.map((d) => `${d.object_ref}, ${d.action}`).join(' · ')}</span></div>{/if}
		</nav>
		<div class="paperwrap"><PaperView paper={q.paper!} title={sel.filename} pdfHref="/api/docs/{sel.doc_ref}/file" /></div>
		<div class="col side">
			<div class="c"><Lane kind="agent" /> <b>reading</b>
				<table class="mt"><tbody>
					<tr><td class="td mu">Document</td><td class="td"><a href="/documents/{sel.doc_ref}">{sel.filename}</a></td></tr>
					<tr><td class="td mu">Origin</td><td class="td m">{sel.origin_country ?? '—'}</td></tr>
					<tr><td class="td mu">Confidence</td><td class="td a">{pct(sel.confidence)}</td></tr>
					<tr><td class="td mu">Why unsure</td><td class="td">{why(sel)}</td></tr>
				</tbody></table>
			</div>
			<div class="c"><Lane kind="person" /> <b>decide</b>
				<div class="decide">
					<Action path="/api/reviews/{sel.id}" body={{ action: 'accept' }} label={sel.origin_country ? `Accept: origin is ${sel.origin_country}` : 'Accept'} primary disabled={!data.can || !sel.origin_country} disabledReason={reason || 'There is no origin to accept; correct it or mark it not origin proof.'} />
					<div class="correct">
						<label class="visually-hidden" for="origin-code">Two-letter country code</label>
						<input id="origin-code" class="m" bind:value={code} maxlength="2" placeholder="XX" autocomplete="off" aria-describedby="code-help" />
						<Action path="/api/reviews/{sel.id}" body={{ action: 'correct', origin: code.toUpperCase() }} label="Correct the origin" disabled={!data.can || !codeOk} disabledReason={reason || 'Enter a two-letter country code first.'} />
					</div>
					<span id="code-help" class="mu small">Two-letter code, for example JP.</span>
					<Action path="/api/reviews/{sel.id}" body={{ action: 'not_origin' }} label="Not origin proof" disabled={!data.can} disabledReason={reason} />
				</div>
				<p class="mu small">Your choice and name go in the activity log. Rules re-run right after. Accepting the origin does not close the lot: a blanket letter still fails R2.</p>
			</div>
		</div>
	</div>
{/if}
<style>
	.title { font-size: 28px; }
	.sub { font-size: 16px; font-weight: 500; }
	.banner { border-color: var(--warn); }
	.queue { flex: 1 1 250px; gap: 10px; }
	.item { text-decoration: none; color: var(--ink); display: block; min-height: 44px; }
	.item.on { border-color: var(--accent); }
	.paperwrap { flex: 2 1 420px; min-width: 0; }
	.side { flex: 1 1 300px; gap: 12px; }
	.mt { margin-top: 6px; }
	.decide { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; align-items: flex-start; }
	.correct { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; }
	.correct input { width: 72px; text-transform: uppercase; text-align: center; }
	.small { font-size: 13.5px; }
	p.small { margin: 10px 0 0; }
</style>
