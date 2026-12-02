<script lang="ts">
	import { page } from '$app/state';
	import Nav from '#lib/components/Nav.svelte';
	import DemoBar from '#lib/components/DemoBar.svelte';
	import Palette from '#lib/components/Palette.svelte';
	let { data, children } = $props();
	const active = $derived.by(() => {
		const p = page.url.pathname;
		if (p.startsWith('/orders')) return 'trace';
		return p.split('/')[1] ?? '';
	});
</script>
<svelte:head><meta name="robots" content="noindex" /></svelte:head>
{#if data.isDemo}<DemoBar />{/if}
<div class="shell">
	<Nav {active} badges={data.badges} orgName={data.orgName} role={data.role} />
	<main class="main">{@render children()}</main>
</div>
<Palette />
<style>
	.shell { display: flex; flex-wrap: wrap; min-height: calc(100vh - 38px); }
	.main { flex: 999 1 560px; min-width: 0; padding: 22px 28px; display: flex; flex-direction: column; gap: 16px; }
	@media (max-width: 600px) { .main { padding: 16px; } }
</style>
