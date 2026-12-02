<script lang="ts">
	// Every mutating control: calls its registry endpoint; in the demo it shows a "Demo" tooltip instead.
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	let { method = 'POST', path, body = undefined, label, primary = false, confirm = '', onDone = undefined, disabled = false, disabledReason = '' }:
		{ method?: string; path: string; body?: unknown; label: string; primary?: boolean; confirm?: string; onDone?: (data: any) => void; disabled?: boolean; disabledReason?: string } = $props();
	let busy = $state(false);
	let error = $state('');
	const demo = $derived(!!page.data?.isDemo);
	async function run() {
		if (demo || disabled || busy) return;
		if (confirm && !window.confirm(confirm)) return;
		busy = true; error = '';
		try {
			const res = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.error ?? `${res.status}`);
			onDone?.(data);
			await invalidateAll();
		} catch (e) {
			error = (e as Error).message;
		} finally {
			busy = false;
		}
	}
</script>
<span class="act">
	<button type="button" class="btn" class:p={primary} onclick={run} aria-disabled={demo || disabled} title={demo ? 'Demo: read-only, nothing is saved' : disabled ? disabledReason : undefined} aria-busy={busy}>
		{busy ? 'Working…' : label}{#if demo}<span class="tag">Demo</span>{/if}
	</button>
	{#if error}<span class="r err" role="alert">{error}</span>{/if}
</span>
<style>
	.act { display: inline-flex; flex-direction: column; gap: 4px; }
	.tag { margin-left: 8px; font-size: 11px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: #3a3440; color: var(--ink); }
	.err { font-size: 13px; max-width: 36ch; }
</style>
