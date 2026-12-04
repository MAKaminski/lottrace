<script lang="ts">
	import { onMount } from 'svelte';
	let { showInvestors = false }: { showInvestors?: boolean } = $props();
	let days = $state<number | null>(null);
	onMount(() => { days = Math.max(0, Math.ceil((Date.UTC(2027, 0, 1) - Date.now()) / 864e5)); });
</script>
<div class="banner">The DFARS magnet rule reaches back to the mine on <span class="m">2027-01-01</span>{#if days !== null} · <b>{days} days</b>{/if}</div>
<header class="sh">
	<a href="/" class="h logo">Lot<span>trace</span></a>
	<nav aria-label="Site">
		<a href="/#watch">Watch the demo</a>
		<a href="/how-it-works">How it works</a>
		<a href="/#ways">Compare</a>
		<a href="/pricing">Pricing</a>
		<a href="/tools">Free tools</a>
		<a href="/docs/api">API</a>
		{#if showInvestors}<a href="/investors">Investors</a>{/if}
		<a class="btn dark" href="/demo" data-sveltekit-reload>Open the live demo</a>
	</nav>
</header>
<style>
	.banner { background: #1d1a20; color: #f3eef5; text-align: center; font-size: 14px; padding: 8px 16px; }
	.sh { max-width: 1200px; margin: 0 auto; padding: 20px 32px; display: flex; flex-wrap: wrap; gap: 12px 28px; align-items: center; }
	.logo { font-size: 26px; flex: 1 1 160px; text-decoration: none; color: var(--w-ink) !important; }
	.logo span { color: var(--w-accent); }
	nav { display: flex; flex-wrap: wrap; gap: 4px 24px; align-items: center; }
	nav a:not(.btn) { display: inline-block; padding: 10px 0; }
	@media (max-width: 600px) { .sh { padding: 16px; } }
</style>
