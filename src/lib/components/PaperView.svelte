<script lang="ts">
	// The document as paper, with the quoted evidence marked. Segments come from the server (case and whitespace-insensitive match).
	let { paper, title = '', pdfHref = '' }: {
		paper: { page: number | null; total: number; segments: { text: string; hl: boolean }[]; found: boolean; source: 'ok' | 'quote_only'; scanned: boolean; error: string | null };
		title?: string; pdfHref?: string;
	} = $props();
</script>
<div class="paper wrap">
	{#if title || pdfHref}
		<div class="bar">
			<span class="meta">{title}{#if paper.page && paper.total} · page {paper.page} of {paper.total}{/if}</span>
			{#if pdfHref}<a class="open" href={pdfHref} target="_blank" rel="noopener">Open PDF</a>{/if}
		</div>
	{/if}
	{#if paper.error}<p class="note" role="status">{paper.error} Showing the quoted sentence only.</p>{/if}
	{#if paper.source === 'ok' && !paper.found}<p class="note" role="status">The quote was not found on this page of the file. Check the PDF.</p>{/if}
	<div class="text">{#each paper.segments as s}{#if s.hl}<span class="hl">{s.text}</span>{:else}{s.text}{/if}{/each}{#if !paper.segments.length}No text to show.{/if}</div>
</div>
<style>
	.wrap { min-width: 0; }
	.bar { display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: space-between; align-items: center; font-family: var(--font-text); font-size: 12px; color: #655f6b; border-bottom: 1px solid #c9c4cf; padding-bottom: 8px; margin-bottom: 12px; }
	.open { color: #8f1d59; font-weight: 600; min-height: 44px; display: inline-flex; align-items: center; }
	.note { font-family: var(--font-text); font-size: 12.5px; color: #8a4b00; margin: 0 0 10px; }
	.text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
