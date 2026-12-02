<script lang="ts">
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	let { data, children } = $props();
</script>
<div class="site-root">
	<SiteHeader showInvestors={data.showInvestors} />
	<main>{@render children()}</main>
	<SiteFooter showInvestors={data.showInvestors} />
</div>
<style>
	.site-root { font-size: 17px; }
	:global(.site-root .k) { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--w-muted); font-weight: 600; }
	:global(.site-root .w) { max-width: 1200px; margin: 0 auto; padding-left: 32px; padding-right: 32px; }
	:global(.site-root .lc) { background: #fff; border: 1px solid var(--w-line); border-radius: 10px; padding: 18px 20px; }
	:global(.site-root .t2) { padding: 10px 14px; border-bottom: 1px solid var(--w-line); font-size: 15px; vertical-align: top; text-align: left; }
	:global(.site-root .btn) { padding: 11px 20px; }
	:global(.site-root .btn.p) { background: var(--w-accent); border-color: var(--w-accent); color: #fff; }
	:global(.site-root .btn.p:hover) { background: #74174a; color: #fff; }
	:global(.site-root .yes) { color: #1f7a4d; font-weight: 600; }
	:global(.site-root .no) { color: #655f6b; }
	:global(.site-root .ask) { color: #8a5a00; }
	:global(.site-root h1.h) { font-size: clamp(34px, 4.6vw, 58px); line-height: 1.04; max-width: 22ch; margin-top: 6px; }
	@media (max-width: 600px) { :global(.site-root .w) { padding-left: 16px; padding-right: 16px; } }
</style>
