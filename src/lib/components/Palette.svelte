<script lang="ts">
	// ⌘K: the same verbs as the CLI and the action table, from the command registry.
	import { goto } from '$app/navigation';
	import { COMMANDS } from '#lib/commands';
	let open = $state(false);
	let q = $state('');
	let i = $state(0);
	const items = COMMANDS.filter((c) => c.page);
	const shown = $derived(items.filter((c) => (c.title + ' ' + (c.cli ?? '') + ' ' + c.process).toLowerCase().includes(q.toLowerCase())));
	function key(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open = !open; q = ''; i = 0; }
		else if (open && e.key === 'Escape') open = false;
	}
	function pick(n: number) { const c = shown[n]; if (c?.page) { open = false; goto(c.page); } }
	function nav(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') { i = Math.min(i + 1, shown.length - 1); e.preventDefault(); }
		if (e.key === 'ArrowUp') { i = Math.max(i - 1, 0); e.preventDefault(); }
		if (e.key === 'Enter') pick(i);
	}
</script>
<svelte:window onkeydown={key} />
{#if open}
	<div class="scrim" role="presentation" onclick={() => (open = false)}></div>
	<div class="pal c" role="dialog" aria-modal="true" aria-label="Command palette">
		<input aria-label="Search commands" placeholder="Type a command…" bind:value={q} onkeydown={nav} autofocus />
		<ul role="listbox">
			{#each shown as c, n}
				<li role="option" aria-selected={n === i}><button type="button" class:on={n === i} onclick={() => pick(n)}><span>{c.title}</span><span class="m mu">{c.cli ?? c.process}</span></button></li>
			{/each}
			{#if !shown.length}<li class="mu" style="padding:10px">No command matches.</li>{/if}
		</ul>
	</div>
{/if}
<style>
	.scrim { position: fixed; inset: 0; background: #0009; z-index: 40; }
	.pal { position: fixed; top: 12vh; left: 50%; transform: translateX(-50%); width: min(640px, calc(100vw - 32px)); z-index: 41; padding: 10px; }
	input { width: 100%; }
	ul { list-style: none; margin: 8px 0 0; padding: 0; max-height: 50vh; overflow: auto; }
	button { width: 100%; display: flex; justify-content: space-between; gap: 12px; padding: 10px; background: none; border: 0; color: var(--ink); font: inherit; text-align: left; border-radius: 6px; cursor: pointer; }
	button.on, button:hover { background: #40202f; }
	.m { font-size: 12px; }
</style>
