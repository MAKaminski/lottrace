<script lang="ts">
	import { page } from '$app/state';
	let { data } = $props();
	const v = $derived(data.view);
	const MAX = 10 * 1024 * 1024;
	let file = $state<File | null>(null);
	let tick = $state(false);
	let busy = $state(false);
	let err = $state('');
	let done = $state(false);

	function pick(e: Event) {
		file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		err = '';
		if (file && file.size > MAX) err = 'That file is over 10 MB. Please send a smaller PDF.';
	}
	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!file) { err = 'Choose one PDF to send.'; return; }
		if (file.size > MAX) { err = 'That file is over 10 MB. Please send a smaller PDF.'; return; }
		if (!tick) { err = 'Tick the box to confirm the document is not export-controlled or CUI.'; return; }
		busy = true; err = '';
		try {
			const body = new FormData();
			body.set('file', file);
			body.set('not_cui', 'true');
			const res = await fetch(`/api/answers/${encodeURIComponent(page.params.token ?? '')}`, { method: 'POST', body });
			const j = await res.json().catch(() => ({}));
			if (!res.ok) err = j.error ?? `Upload failed (${res.status}).`;
			else done = true;
		} catch {
			err = 'Could not reach the server. Check your connection and try again.';
		} finally {
			busy = false;
		}
	}
</script>
<svelte:head><title>Send a document | Lottrace</title><meta name="robots" content="noindex" /></svelte:head>
{#if done}
	<div class="lc box" role="status">
		<h1 class="h">Thank you</h1>
		<p>Your document was received. You do not need to do anything else, and this link no longer works.</p>
	</div>
{:else}
	<div class="k">{v.org} is asking you for a document</div>
	<h1 class="h">Send the document they asked for</h1>
	<div class="lc box">
		<div class="k">For</div>
		<p class="m">{v.lot_id}{#if v.part_no} · {v.part_no}{/if}{#if v.part} · {v.part}{/if}</p>
		<div class="k">Their request</div>
		<div class="q">{v.body}</div>
	</div>
	<form class="lc box" onsubmit={submit} novalidate>
		<div class="field">
			<label for="f"><b>One PDF</b> <span class="mu">(up to 10 MB)</span></label>
			<input id="f" type="file" accept="application/pdf" onchange={pick} required>
		</div>
		<label class="chk"><input type="checkbox" bind:checked={tick} required> <span>This document is not export-controlled or CUI</span></label>
		{#if err}<p class="err" role="alert">{err}</p>{/if}
		<button class="btn dark" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send the document'}</button>
		<p class="mu small">This link works once. Please do not send export-controlled documents or CUI.</p>
	</form>
{/if}
<style>
	h1 { font-size: 30px; margin: 6px 0 16px; line-height: 1.1; }
	.box { margin-top: 16px; display: flex; flex-direction: column; gap: 10px; padding: 20px; }
	.box p { margin: 0; }
	.field { display: flex; flex-direction: column; gap: 6px; }
	.field input { background: #fff; color: var(--w-ink); }
	.chk { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 15px; }
	.chk input { width: 22px; height: 22px; min-height: 0; accent-color: var(--w-accent); flex: none; }
	.err { color: #b3261e; font-weight: 600; }
	.small { font-size: 13.5px; }
	button.btn { align-self: flex-start; }
</style>
