<script lang="ts">
	import { page } from '$app/state';
</script>
<svelte:head><title>{page.status === 410 ? 'This link is no longer valid' : 'Something went wrong'} | Lottrace</title><meta name="robots" content="noindex" /></svelte:head>
{#if page.status === 410}
	<div class="lc box" role="alert">
		<h1 class="h">This link is no longer valid</h1>
		<p>{page.error?.message ?? 'It may have already been used or expired.'}</p>
		<p class="mu">Answer links work once and expire after 30 days. If you still need to send the document, reply to the person who emailed you and ask for a new link.</p>
	</div>
{:else}
	<div class="lc box" role="alert">
		<h1 class="h">Something went wrong</h1>
		<p>{page.error?.message ?? 'Please try again in a minute.'}</p>
	</div>
{/if}
<style>
	.box { padding: 28px; } h1 { font-size: 28px; margin-bottom: 10px; } p { margin: 8px 0 0; }
</style>
