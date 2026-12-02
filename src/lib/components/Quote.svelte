<script lang="ts">
	// The signature element: quoted evidence, accent rule on the left, mono text.
	let { text, source = '', page = null, href = '' }: { text: string | null; source?: string | null; page?: number | null; href?: string } = $props();
</script>
<figure class="qf">
	{#if source}<figcaption class="m mu">{#if href}<a {href}>{source}</a>{:else}{source}{/if}{#if page} · page {page}{/if}</figcaption>{/if}
	<blockquote class="q">{text ? `"${text}"` : 'No origin statement in this document.'}</blockquote>
</figure>
<style>
	.qf { margin: 0; display: flex; flex-direction: column; gap: 8px; }
	blockquote { margin: 0; }
</style>
