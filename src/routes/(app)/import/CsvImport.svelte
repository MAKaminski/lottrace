<script lang="ts">
	// One CSV card: choose a file, dry-run it, show bad rows by number, then import.
	import { invalidateAll } from '$app/navigation';
	let { step = '', title, endpoint, hint, noun, demo, allowed, compact = false }: { step?: string; title: string; endpoint: string; hint: string; noun: string; demo: boolean; allowed: boolean; compact?: boolean } = $props();
	type Bad = { row: number; field?: string; message: string };
	let file = $state<File | null>(null);
	let phase = $state<'empty' | 'checking' | 'ready' | 'rejected' | 'importing' | 'done' | 'error'>('empty');
	let rows = $state(0);
	let bad = $state<Bad[]>([]);
	let msg = $state('');
	const off = $derived(demo || !allowed);
	const id = $props.id();

	async function send(dry: boolean) {
		const f = new FormData();
		f.set('file', file!);
		if (dry) f.set('dry_run', 'true');
		const res = await fetch(endpoint, { method: 'POST', body: f });
		return { res, data: await res.json().catch(() => ({})) };
	}
	async function pick(e: Event) {
		file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		bad = []; msg = ''; rows = 0;
		if (!file) { phase = 'empty'; return; }
		phase = 'checking';
		try {
			const { res, data } = await send(true);
			if (res.ok) { rows = data.rows ?? data.lines?.length ?? 0; phase = 'ready'; }
			else if (Array.isArray(data.errors)) { bad = data.errors; rows = data.ok ?? 0; msg = data.error ?? ''; phase = 'rejected'; }
			else { msg = data.error ?? `Could not check the file (${res.status}).`; phase = 'error'; }
		} catch (err) { msg = (err as Error).message; phase = 'error'; }
	}
	async function run() {
		if (!file || phase !== 'ready') return;
		phase = 'importing';
		try {
			const { res, data } = await send(false);
			if (res.ok) { phase = 'done'; await invalidateAll(); }
			else { bad = Array.isArray(data.errors) ? data.errors : []; msg = data.error ?? `Import failed (${res.status}).`; phase = bad.length ? 'rejected' : 'error'; }
		} catch (err) { msg = (err as Error).message; phase = 'error'; }
	}
</script>
<div class="c card">
	{#if step}<div class="mu small">{step}</div>{/if}
	<b>{title}</b>
	<label class="drop" class:disabled={off} for="csv-{id}">
		<span class="m">{file ? file.name : `Choose a ${noun} CSV`}</span>
		<span class="mu small">{hint}</span>
	</label>
	<input id="csv-{id}" class="visually-hidden" type="file" accept=".csv,text/csv" disabled={off} onchange={pick} />
	<div role="status" aria-live="polite">
		{#if phase === 'checking'}<span class="mu">Checking the file…</span>
		{:else if phase === 'ready'}<span class="st g">● {rows} valid</span> <span class="mu">· 0 rejected</span>
		{:else if phase === 'importing'}<span class="mu">Importing…</span>
		{:else if phase === 'done'}<span class="st g">● Imported {rows}</span> <span class="mu">· {noun === 'lots' ? 'see ' : ''}{#if noun === 'lots'}<a href="/lots">Lots</a>{/if}</span>
		{:else if phase === 'rejected'}
			<span class="st r">● {bad.length} {bad.length === 1 ? 'row' : 'rows'} rejected</span> <span class="mu">· nothing imported. Fix these and choose the file again.</span>
			<ul class="bad">{#each bad as b}<li><b class="m">Row {b.row}</b>{#if b.field} <span class="mu">{b.field}</span>{/if}: {b.message}</li>{/each}</ul>
		{:else if phase === 'error'}<span class="r" role="alert">{msg}</span>{/if}
	</div>
	<div class="acts">
		<button type="button" class="btn" class:p={!compact} disabled={off || phase !== 'ready'} aria-disabled={off || phase !== 'ready'} onclick={run} title={demo ? 'Demo: uploads are switched off' : !allowed ? 'Your role cannot import this.' : undefined}>
			Import {phase === 'ready' || phase === 'importing' ? rows : ''} {noun}{#if demo}<span class="tag">Demo</span>{/if}
		</button>
	</div>
</div>
<style>
	.card { flex: 1 1 380px; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
	.small { font-size: 13px; }
	.drop { display: flex; flex-direction: column; gap: 4px; border: 1.5px dashed var(--btn-line); border-radius: 8px; padding: 22px; text-align: center; margin: 4px 0; cursor: pointer; min-height: 44px; }
	.drop.disabled { opacity: 0.55; cursor: not-allowed; }
	input:focus-visible + div, .drop:has(+ input:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
	.bad { margin: 8px 0 0; padding-left: 18px; font-size: 13.5px; }
	.acts { display: flex; flex-wrap: wrap; gap: 8px; }
	.tag { margin-left: 8px; font-size: 11px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: #3a3440; color: var(--ink); }
</style>
