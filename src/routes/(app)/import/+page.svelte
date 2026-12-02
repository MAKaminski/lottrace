<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Lane from '#lib/components/Lane.svelte';
	import CsvImport from './CsvImport.svelte';
	let { data } = $props();
	const SAMPLES = 'https://github.com/MAKaminski/lottrace/tree/claude/stoic-curie-wdyjnx/fixtures/sample';
	const demo = $derived(!!page.data?.isDemo);

	type Phase = 'queued' | 'uploading' | 'reading' | 'done' | 'review' | 'paused' | 'error';
	interface Item { name: string; file: File; phase: Phase; note: string; doc_ref?: string; lot_id?: string | null }
	let items = $state<Item[]>([]);
	let tick = $state(false);
	// svelte-ignore state_referenced_locally
	let lot = $state(data.lot); // ?lot= preselect
	let running = $state(false);
	const docsOff = $derived(demo || !data.can.docs);
	const canRun = $derived(!docsOff && tick && items.length > 0 && !running && items.some((i) => i.phase === 'queued'));
	const LABEL: Record<Phase, string> = { queued: 'Queued', uploading: 'Uploading…', reading: 'Agent is reading…', done: 'Read', review: 'Needs your review', paused: 'Agent paused', error: 'Failed' };

	function choose(e: Event) {
		const fs = Array.from((e.currentTarget as HTMLInputElement).files ?? []);
		items = fs.map((file) => ({ name: file.name, file, phase: 'queued' as Phase, note: '' }));
	}
	async function runOne(it: Item) {
		it.phase = 'uploading';
		try {
			const f = new FormData();
			f.set('file', it.file);
			f.set('not_cui', 'true');
			if (lot) f.set('lot_id', lot);
			const up = await fetch('/api/docs', { method: 'POST', body: f });
			const d = await up.json().catch(() => ({}));
			if (!up.ok) throw new Error(d.error ?? `Upload failed (${up.status})`);
			it.doc_ref = d.doc_ref;
			it.phase = 'reading';
			const ex = await fetch(`/api/docs/${encodeURIComponent(d.doc_ref)}/extract`, { method: 'POST' });
			const r = await ex.json().catch(() => ({}));
			if (!ex.ok) {
				if (r.paused) { it.phase = 'paused'; it.note = 'The model did not answer. The document is saved; enter the reading by hand later.'; return; }
				throw new Error(r.error ?? `Reading failed (${ex.status})`);
			}
			it.lot_id = r.lot_id ?? null;
			if (r.status === 'proposed') { it.phase = 'review'; it.note = 'The agent was unsure of this one.'; }
			else { it.phase = 'done'; it.note = [r.cached ? 'Already read' : '', r.state ? `lot is ${String(r.state).replace('_', ' ')}` : '', d.duplicate ? 'duplicate upload' : ''].filter(Boolean).join(' · '); }
		} catch (e) {
			it.phase = 'error';
			it.note = (e as Error).message;
		}
	}
	async function run() {
		if (!canRun) return;
		running = true;
		for (const it of items) if (it.phase === 'queued') await runOne(it); // one at a time
		running = false;
		await invalidateAll();
	}
	const finished = $derived(items.filter((i) => !['queued', 'uploading', 'reading'].includes(i.phase)).length);
</script>
<svelte:head><title>Import · Lottrace</title></svelte:head>
<h1 class="h title">Import</h1>
{#if demo}
	<div class="c banner" role="status"><b>Demo: uploads are switched off.</b> <span class="mu"><a href={SAMPLES}>Download the sample files</a> to see what goes in.</span></div>
{/if}
<div class="row">
	<CsvImport step="STEP 1" title="Lot list" endpoint="/api/lots/import" hint="lot_id, part_no, supplier, material_class, quantity, po_number" noun="lots" {demo} allowed={data.can.lots} />
	<div class="c card">
		<div class="mu small">STEP 2</div><b>Supplier documents</b>
		<label class="drop" class:disabled={docsOff} for="pdfs">
			<span class="m">{items.length ? `${items.length} ${items.length === 1 ? 'PDF' : 'PDFs'}` : 'Choose PDFs'}</span>
			<span class="mu small">certificates, mill reports, letters, invoices</span>
		</label>
		<input id="pdfs" class="visually-hidden" type="file" accept="application/pdf,.pdf" multiple disabled={docsOff || running} onchange={choose} />
		<span class="mu">Drop everything. The agent sorts out which document belongs to which lot.</span>
		<label class="field">Lot (optional)
			<select bind:value={lot} disabled={docsOff || running}>
				<option value="">Let the agent match each document</option>
				{#each data.lotIds as id}<option value={id}>{id}</option>{/each}
			</select>
		</label>
		<label class="check"><input type="checkbox" bind:checked={tick} disabled={docsOff || running} /> <span>{data.cuiTick}</span></label>
		<span class="mu small">The hosted app cannot take export-controlled or CUI documents.</span>
		{#if items.length}
			<ul class="files" aria-live="polite">
				{#each items as it}
					<li>
						<span class="m name">{it.name}</span>
						<span class="st {it.phase === 'done' ? 'g' : it.phase === 'error' ? 'r' : it.phase === 'review' || it.phase === 'paused' ? 'a' : 'mu'}">● {LABEL[it.phase]}</span>
						{#if it.note}<span class="mu small">{it.note}</span>{/if}
						{#if it.phase === 'review'}<a href="/review">Review</a>{:else if it.doc_ref && (it.phase === 'done' || it.phase === 'paused')}<a href="/documents/{it.doc_ref}">Open</a>{/if}
					</li>
				{/each}
			</ul>
			{#if running || finished}<span class="mu small">{finished} of {items.length} done</span>{/if}
		{/if}
		<div class="acts">
			<button type="button" class="btn p" disabled={!canRun} aria-disabled={!canRun} onclick={run} title={demo ? 'Demo: uploads are switched off' : !data.can.docs ? 'Your role cannot upload documents.' : !tick ? 'Tick the box first.' : undefined}>
				{running ? 'Working…' : `Upload and read ${items.length || ''} ${items.length === 1 ? 'document' : 'documents'}`}{#if demo}<span class="tag">Demo</span>{/if}
			</button>
		</div>
	</div>
</div>
<div class="c"><b>What happens after you press Import</b>
	<div class="grid">
		<div><Lane kind="agent" /><p>Reads each PDF, quotes the origin sentence, matches it to a lot.</p></div>
		<div><Lane kind="rules" /><p>Mark every lot compliant, needs evidence or blocked.</p></div>
		<div><Lane kind="person" /><p>Review anything the agent was unsure of, then approve drafted requests.</p></div>
	</div>
</div>
<div class="row">
	<CsvImport title="Purchase orders" endpoint="/api/orders/import" hint="Marks lines that need origin proof" noun="purchase order lines" {demo} allowed={data.can.orders} compact />
	<CsvImport title="Builds" endpoint="/api/builds/import" hint="Builds and the lots that went into them" noun="builds" {demo} allowed={data.can.builds} compact />
</div>
<div class="acts"><a class="btn" href="/lots">Cancel</a>
	{#if demo}<span class="mu">Demo: uploads are switched off. <a href={SAMPLES}>Download the sample files</a> to see what goes in.</span>{/if}
</div>
<style>
	.title { font-size: 28px; }
	.banner { border-color: var(--accent); }
	.card { flex: 1 1 380px; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
	.small { font-size: 13px; }
	.drop { display: flex; flex-direction: column; gap: 4px; border: 1.5px dashed var(--btn-line); border-radius: 8px; padding: 22px; text-align: center; margin: 4px 0; cursor: pointer; min-height: 44px; }
	.drop.disabled { opacity: 0.55; cursor: not-allowed; }
	.field { display: flex; flex-direction: column; gap: 4px; }
	.check { display: flex; gap: 10px; align-items: center; min-height: 44px; }
	.check input { min-height: 0; width: 20px; height: 20px; }
	.files { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
	.files li { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; border-bottom: 1px solid var(--line); padding-bottom: 8px; }
	.name { overflow-wrap: anywhere; }
	.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-top: 10px; }
	.grid p { margin: 6px 0 0; }
	.acts { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
	.tag { margin-left: 8px; font-size: 11px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: #3a3440; color: var(--ink); }
</style>
