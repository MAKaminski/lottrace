<script lang="ts">
	let { active = '', badges = {}, orgName = '', role = '' }: { active?: string; badges?: Record<string, number>; orgName?: string; role?: string } = $props();
	const items: [string, string, string][] = [
		['lots', 'Lots', '/lots'], ['builds', 'Builds', '/builds'], ['import', 'Import', '/import'], ['review', 'Review', '/review'],
		['requests', 'Supplier requests', '/requests'], ['receive', 'Receive', '/receive'], ['trace', 'Trace an order', '/orders/4471/trace'],
		['documents', 'Documents', '/documents'], ['suppliers', 'Suppliers', '/suppliers'], ['packs', 'Evidence packs', '/packs'],
		['rules', 'Rules', '/rules'], ['activity', 'Activity', '/activity'], ['integrations', 'Integrations', '/integrations'], ['settings', 'Settings', '/settings']
	];
</script>

<nav class="nav" aria-label="App">
	<a href="/" class="brand h">Lot<span>trace</span></a>
	{#each items as [key, label, href]}
		<a {href} class="item" class:on={key === active} aria-current={key === active ? 'page' : undefined}>
			<span>{label}</span>{#if badges[key]}<span class="badge">{badges[key]}</span>{/if}
		</a>
	{/each}
	<div class="foot">{orgName}{role === 'demo' ? ' (sample workspace)' : ''}{#if role && role !== 'demo'}<br /><span>{role} · <a href="/logout">Sign out</a></span>{/if}</div>
</nav>

<style>
	.nav { width: 232px; flex: 0 0 232px; background: var(--panel); border-right: 1px solid var(--line); padding: 18px 12px; display: flex; flex-direction: column; gap: 4px; min-height: 100%; }
	.brand { font-size: 22px; color: var(--ink); text-decoration: none; padding: 4px 10px 14px; }
	.brand span { color: var(--accent); }
	.item { display: flex; justify-content: space-between; align-items: center; padding: 7px 12px; border-radius: 7px; text-decoration: none; font-size: 14.5px; min-height: 36px; color: #cfc9d6; }
	.item:hover { background: #2a2530; color: #fff; }
	.item.on { background: #40202f; color: #f6a5cc; font-weight: 600; }
	.badge { font-size: 12px; opacity: 0.85; }
	.foot { margin-top: auto; font-size: 12.5px; color: var(--muted); padding: 10px; }
	@media (max-width: 820px) {
		.nav { width: 100%; flex: 1 1 100%; flex-direction: row; flex-wrap: wrap; min-height: 0; border-right: none; border-bottom: 1px solid var(--line); }
		.brand { padding: 4px 10px; } .foot { display: none; }
	}
</style>
