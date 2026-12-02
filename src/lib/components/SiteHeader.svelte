<script lang="ts">
	let { showInvestors = false }: { showInvestors?: boolean } = $props();
</script>
<header class="sh">
	<a href="/" class="h logo">Lot<span>trace</span></a>
	<nav aria-label="Site">
		<a href="/how-it-works">How it works</a>
		<a href="/pricing">Pricing</a>
		<a href="/tools">Free tools</a>
		{#if showInvestors}<a href="/investors">Investors</a>{/if}
		<a class="btn dark" href="/demo" data-sveltekit-reload>Open the live demo</a>
	</nav>
</header>
<style>
	.sh { max-width: 1200px; margin: 0 auto; padding: 20px 32px; display: flex; flex-wrap: wrap; gap: 12px 28px; align-items: center; }
	.logo { font-size: 26px; flex: 1 1 160px; text-decoration: none; color: var(--w-ink) !important; }
	.logo span { color: var(--w-accent); }
	nav { display: flex; flex-wrap: wrap; gap: 4px 24px; align-items: center; }
	nav a:not(.btn) { display: inline-block; padding: 10px 0; }
	@media (max-width: 600px) { .sh { padding: 16px; } }
</style>
