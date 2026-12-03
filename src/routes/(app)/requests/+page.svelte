<script lang="ts">
	// Short label for the table; the full ask is in the drafted message.
	const shortAsk = (a: string) => {
		const parts: string[] = [];
		if (/names this lot number or part number/i.test(a)) parts.push('Lot-specific certificate');
		if (/mined, refined, separated/i.test(a)) parts.push('Mined, refined, separated origin');
		return parts.length ? parts.join(' + ') : a;
	};
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Status from '#lib/components/Status.svelte';
	import Lane from '#lib/components/Lane.svelte';
	import Empty from '#lib/components/Empty.svelte';
	import Action from '#lib/components/Action.svelte';
	let { data } = $props();
	let hashId = $state('');
	onMount(() => { hashId = decodeURIComponent(location.hash.slice(1)); });
	const rows = $derived(data.r.requests);
	const sel = $derived((hashId && rows.find((x) => x.id === hashId)) || data.r.selected);
	// What the approve call returned (the text with the answer link, the mailto link), kept per request.
	let sent = $state<Record<string, { text: string; mailto: string }>>({});
	let copied = $state('');
	async function copy(id: string, text: string) {
		try { await navigator.clipboard.writeText(text); copied = id; } catch { copied = ''; }
	}
	const day = (s: string | null) => (s ?? '').slice(0, 10);
	const detail = (r: { state: string; sent_at: string | null; approved_at: string | null }) =>
		r.state === 'sent' || r.state === 'reminded' ? ` ${day(r.sent_at)}` : r.state === 'approved' ? ` ${day(r.approved_at)}` : '';
	const reason = $derived(data.can ? '' : 'Your role cannot approve requests.');
</script>
<svelte:head><title>Supplier requests · Lottrace</title></svelte:head>
<h1 class="h title">Supplier requests</h1>
{#if !rows.length}
	<Empty title="No requests yet">When a lot needs evidence, the agent drafts a request here for you to approve. <a href="/lots">Back to lots</a></Empty>
{:else}
	<div class="row">
		<div class="c table scroll-x">
			<table>
				<thead><tr><th class="th">Supplier</th><th class="th">Lot</th><th class="th">Asking for</th><th class="th">Status</th></tr></thead>
				<tbody>
					{#each rows as r (r.id)}
						<tr id={r.id} class:on={sel?.id === r.id}>
							<td class="td"><a href="?id={r.id}" aria-current={sel?.id === r.id ? 'true' : undefined}><b>{r.supplier}</b></a></td>
							<td class="td m"><a href="/lots/{r.lot_id}">{r.lot_id.split('-').pop()}</a></td>
							<td class="td">{shortAsk(r.asks_for)}</td>
							<td class="td"><Status state={r.state} />{detail(r)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if sel}
			<div class="c side">
				<Lane kind="agent" /> <b>drafted this</b>
				<div class="paper mail">
					{#if sel.contact_email}<b>To:</b> {sel.contact_email}<br />{/if}
					<b>Subject:</b> {sel.subject}<br /><br />
					<div class="body">{sel.body}</div>
				</div>
				{#if !sel.contact_email}<p class="mu small">No email address on file for {sel.supplier}. Add the address when you send it from your own mail.</p>{/if}
				{#if sel.state === 'draft' && !sent[sel.id]}
					<div class="acts">
						<Lane kind="person" />
						<Action path="/api/requests/{sel.id}/approve" body={{ yes: true }} label="Approve and send" primary disabled={!data.can} disabledReason={reason} onDone={(d) => { sent[sel.id] = { text: d.text, mailto: d.mailto }; }} />
					</div>
				{:else if sent[sel.id]}
					<div class="c inner">
						<p class="small"><b>Approved.</b> Send this from your own mail. The text includes the single-use link where the supplier uploads the PDF.</p>
						<pre class="m text">{sent[sel.id].text}</pre>
						<div class="acts">
							<button type="button" class="btn p" onclick={() => copy(sel.id, sent[sel.id].text)}>{copied === sel.id ? 'Copied' : 'Copy text'}</button>
							<a class="btn" href={sent[sel.id].mailto}>Open in my mail</a>
						</div>
					</div>
					<div class="acts"><Lane kind="person" /><Action path="/api/requests/{sel.id}/approve" body={{ yes: true, mark_sent: true }} label="I sent it" disabled={!data.can} disabledReason={reason} /></div>
				{:else if sel.state === 'approved'}
					<div class="acts"><Lane kind="person" /><Action path="/api/requests/{sel.id}/approve" body={{ yes: true, mark_sent: true }} label="I sent it" primary disabled={!data.can} disabledReason={reason} /></div>
					<p class="mu small">The answer link is shown once, right after approval.</p>
				{:else}
					<p class="mu small"><Status state={sel.state} />{detail(sel)}</p>
				{/if}
				{#if page.data.isDemo}<p class="mu small">Demo: nothing is sent.</p>{/if}
			</div>
		{/if}
	</div>
{/if}
<div class="c dashed"><b>How a request moves</b> <span class="mu">draft → approved → sent → reminded → answered. A reply PDF is read by the agent and the lot is re-checked.</span></div>
<style>
	.title { font-size: 28px; }
	.table { flex: 2 1 520px; min-width: 0; padding: 4px 6px; align-self: flex-start; }
	table { min-width: 560px; }
	tr.on td { background: #2b2630; }
	.side { flex: 1 1 380px; min-width: 0; }
	.mail { margin: 10px 0; font-family: var(--font-text); padding: 18px 20px; }
	.body { white-space: pre-wrap; }
	.acts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }
	.inner { background: var(--ground); margin-top: 8px; }
	.text { white-space: pre-wrap; overflow-wrap: anywhere; margin: 8px 0; }
	.small { font-size: 13.5px; margin: 8px 0 0; }
</style>
