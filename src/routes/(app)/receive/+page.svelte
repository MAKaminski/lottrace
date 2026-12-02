<script lang="ts">
	import { page } from '$app/state';
	import Status from '#lib/components/Status.svelte';
	import Action from '#lib/components/Action.svelte';
	const AS_OF = '2027-01-01';
	const today = new Date().toISOString().slice(0, 10);
	let q = $state('');
	let asOf = $state(AS_OF);
	let loading = $state(false);
	let error = $state('');
	let result = $state<any>(null);
	let lastWord = $state<{ word: string; at: string } | null>(null);
	const canOpen = $derived(page.data?.role !== 'receiver');
	const COLOR: Record<string, string> = { RELEASE: 'g', HOLD: 'a', REJECT: 'r' };
	const HEAD: Record<string, string> = { RELEASE: 'Compliant.', HOLD: 'Needs evidence.', REJECT: 'Blocked.' };
	const ADVICE: Record<string, string> = {
		RELEASE: 'Goes to stock.',
		HOLD: 'Put it on the quarantine shelf. Quarantine until the supplier answers.',
		REJECT: 'Do not use on a defense order.'
	};
	async function lookup(e: SubmitEvent) {
		e.preventDefault();
		const id = q.trim().toUpperCase();
		if (!id) return;
		loading = true; error = '';
		try {
			const res = await fetch(`/api/lots/${encodeURIComponent(id)}/disposition?as_of=${encodeURIComponent(asOf)}`);
			const data = await res.json().catch(() => ({}));
			if (res.status === 404) { result = null; error = 'No lot with that number. Import it first.'; return; }
			if (!res.ok) throw new Error(data.error ?? `${res.status}`);
			result = data;
			lastWord = { word: data.word, at: new Date().toLocaleTimeString() };
			error = '';
		} catch (err) {
			error = `Could not check this lot: ${(err as Error).message}.`;
		} finally {
			loading = false;
		}
	}
	async function refresh() { if (result) { q = result.lot_id; await lookup(new SubmitEvent('submit')); } }
</script>
<svelte:head><title>Receive · Lottrace</title></svelte:head>
<h1 class="h">Receive <span class="mu sub">at the dock: one lot, one word</span></h1>
<div class="grid">
	<div class="col left">
		<form class="c" onsubmit={lookup}>
			<label for="scan" class="mu lab">Scan or type the lot number on the box (full number, or the last 4 digits)</label>
			<input id="scan" class="scan" bind:value={q} placeholder="LOT-2611-0156 or 0156" autocomplete="off" autocapitalize="characters" spellcheck="false" />
			<div class="row asof">
				<label for="asof" class="mu small">As of</label>
				<input id="asof" type="date" bind:value={asOf} class="date" />
				<button class="btn p" type="submit" disabled={loading || !q.trim()}>Check lot</button>
			</div>
		</form>
		{#if loading}
			<div class="c" aria-busy="true" aria-live="polite"><div class="skeleton big"></div><div class="skeleton line"></div><div class="skeleton line short"></div></div>
		{:else if error}
			<div class="c err" role="alert">
				<b class="r">{error}</b>
				{#if lastWord}<p class="mu small">Last known word: <Status state={lastWord.word} /> at {lastWord.at}.</p>{/if}
				{#if !error.startsWith('No lot')}<button type="button" class="btn" onclick={refresh}>Retry</button>{/if}
			</div>
		{:else if result}
			<div class="c word" class:wg={result.word === 'RELEASE'} class:wa={result.word === 'HOLD'} class:wr={result.word === 'REJECT'} aria-live="polite">
				<div class="h big-word {COLOR[result.word]}">{result.word}</div>
				<p class="why"><b>{HEAD[result.word]}</b> {result.reason}</p>
				<p class="mu adv">{ADVICE[result.word]}</p>
				<div class="m mu facts">{result.lot_id} · {result.part_no} · {result.supplier} · PO {result.po_number} · {Number(result.quantity).toLocaleString('en-US')} pcs · as of {result.as_of}</div>
				<div class="row acts">
					{#if result.received_on}
						<span class="st g">● Received {result.received_on}</span>
					{:else}
						<Action path="/api/lots/{result.lot_id}/receive" body={{ on: today }} label="Mark received" primary onDone={() => (result = { ...result, received_on: today, order: result.order.map((o: any) => (o.lot_id === result.lot_id ? { ...o, received_on: today } : o)) })} />
					{/if}
					{#if result.word === 'HOLD'}<button type="button" class="btn" onclick={() => window.print()}>Print hold tag</button>{/if}
					{#if canOpen}<a class="btn" href="/lots/{result.lot_id}">Open the lot</a>{#if result.word !== 'RELEASE'}<a class="btn" href="/requests">See the request</a>{/if}{/if}
				</div>
			</div>
		{:else}
			<div class="c dashed"><b>Ready to scan</b><p class="mu">Put the cursor in the box above and scan the label.</p></div>
		{/if}
		<div class="c key">
			<span class="st g">RELEASE</span><span>Compliant. Goes to stock.</span>
			<span class="st a">HOLD</span><span>Needs evidence. Quarantine until the supplier answers.</span>
			<span class="st r">REJECT</span><span>Blocked. Do not use on a defense order.</span>
		</div>
	</div>
	<div class="c right">
		{#if result}
			<div class="pad"><b>Expected on PO {result.po_number}</b> <span class="mu">· checked before the truck arrived, from the paperwork</span></div>
			<div class="scroll-x"><table class="tbl">
				<thead><tr><th class="th">Lot</th><th class="th">Part</th><th class="th">At the dock</th><th class="th">Received</th></tr></thead>
				<tbody>
					{#each result.order as o}
						<tr class:cur={o.lot_id === result.lot_id}>
							<td class="td m">{#if canOpen}<a href="/lots/{o.lot_id}">{o.lot_id}</a>{:else}{o.lot_id}{/if}</td>
							<td class="td">{o.part_no}</td>
							<td class="td"><Status state={o.word} /></td>
							<td class="td mu">{o.received_on ?? 'not yet'}</td>
						</tr>
					{/each}
				</tbody>
			</table></div>
		{:else}
			<div class="pad"><b>Expected lots</b> <span class="mu">· appear here once you check a lot</span></div>
		{/if}
		{#if canOpen}<p class="mu note">The same word is available to your ERP at goods receipt. See <a href="/integrations">Integrations</a>.</p>{/if}
	</div>
</div>
<style>
	h1 { font-size: 28px; }
	.sub { font-size: 16px; font-weight: 500; }
	.grid { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 16px; }
	.left { flex: 1 1 420px; min-width: 0; gap: 12px; }
	.right { flex: 1 1 480px; min-width: 0; padding: 4px 6px; align-self: flex-start; }
	.lab { display: block; font-size: 13.5px; }
	.scan { display: block; width: 100%; margin-top: 6px; padding: 14px; min-height: 56px; border-radius: 8px; border: 1px solid var(--btn-line); background: var(--ground); color: var(--ink); font: 500 20px var(--font-mono); }
	.asof { gap: 10px; margin-top: 10px; align-items: center; flex-wrap: wrap; }
	.date { min-height: 44px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--btn-line); background: var(--ground); color: var(--ink); font: 14px var(--font-mono); }
	.small { font-size: 13.5px; }
	.word { padding: 24px; border-width: 2px; }
	.wg { border-color: var(--ok); } .wa { border-color: var(--warn); } .wr { border-color: var(--bad); }
	.big-word { font-size: clamp(48px, 12vw, 72px); line-height: 1; }
	.why { margin: 10px 0 4px; font-size: 17px; } .adv { margin: 0 0 12px; }
	.facts { margin-bottom: 14px; overflow-wrap: anywhere; }
	.acts { flex-wrap: wrap; gap: 8px; align-items: flex-start; }
	.btn { min-height: 44px; display: inline-flex; align-items: center; }
	button.btn:disabled { opacity: .5; }
	.key { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; font-size: 14.5px; }
	.pad { padding: 10px 12px 4px; }
	.tbl { border-collapse: collapse; width: 100%; min-width: 440px; }
	.cur td { background: #2a2530; }
	.note { padding: 6px 12px; margin: 0; font-size: 13.5px; }
	.skeleton.big { height: 72px; width: 60%; margin-bottom: 14px; } .skeleton.line { height: 16px; margin-bottom: 8px; } .skeleton.short { width: 40%; }
	.err p { margin: 8px 0; }
</style>
