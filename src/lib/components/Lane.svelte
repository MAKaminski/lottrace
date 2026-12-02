<script lang="ts">
	let { kind }: { kind: 'agent' | 'rules' | 'person' | 'supplier' | 'system' | string } = $props();
</script>
{#if kind === 'agent'}<span class="ag">AGENT</span>{:else if kind === 'rules'}<span class="ru">RULES</span>{:else if kind === 'person'}<span class="hu">YOU</span>{:else}<span class="hu" style="background:#3a3440;color:#ece8ef">{String(kind).toUpperCase()}</span>{/if}
