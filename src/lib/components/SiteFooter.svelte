<script lang="ts">
	let { showInvestors = false }: { showInvestors?: boolean } = $props();
</script>
<footer class="sf">
	<div class="in">
		<span class="lead">© 2026 Lottrace · Atlanta, Georgia</span>
		{#if showInvestors}<a href="/investors">Investors</a>{/if}
		<a href="/tools">Free tools</a>
		<a href="mailto:michael@modularequity.com">michael@modularequity.com</a>
	</div>
</footer>
<style>
	.sf { background: #1d1a20; color: #c4bdca; font-size: 14px; margin-top: 48px; }
	.in { max-width: 1200px; margin: 0 auto; padding: 22px 32px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
	.lead { flex: 1 1 200px; }
	.sf a, .sf a:hover { color: #c4bdca; }
	@media (max-width: 600px) { .in { padding: 22px 16px; } }
</style>
