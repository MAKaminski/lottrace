<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, children }: { title: string; children?: Snippet } = $props();
</script>
<div class="c dashed empty"><b>{title}</b>{#if children}<div class="mu">{@render children()}</div>{/if}</div>
<style>.empty { display: flex; flex-direction: column; gap: 6px; padding: 28px; text-align: center; }</style>
