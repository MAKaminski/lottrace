<script lang="ts">
	let { children } = $props();
</script>
<div class="site-root">
	<header class="rh"><span class="h logo">Lot<span>trace</span></span></header>
	<main class="rm">{@render children()}</main>
</div>
<style>
	.rh { max-width: 720px; margin: 0 auto; padding: 20px 16px 0; }
	.logo { font-size: 24px; } .logo span { color: var(--w-accent); }
	.rm { max-width: 720px; margin: 0 auto; padding: 16px 16px 48px; }
</style>
