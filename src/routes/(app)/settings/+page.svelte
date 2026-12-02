<script lang="ts">
	import Action from '#lib/components/Action.svelte';
	import Empty from '#lib/components/Empty.svelte';
	let { data } = $props();
	const ROLES: [string, string, string][] = [
		['admin', 'everything', 'everything, plus team, API keys'],
		['quality', 'everything', 'review readings, approve requests, build and share packs, builds'],
		['buyer', 'lots, orders, suppliers, requests', 'import orders and lots, approve requests'],
		['receiver', '/receive only', 'mark a lot received'],
		['viewer', 'everything', 'nothing'],
		['demo', 'the sample workspace', 'nothing']
	];
	let name = $state('');
	let made = $state<{ name: string; key: string; note: string } | null>(null);
	let copied = $state(false);
	async function copy() {
		try { await navigator.clipboard.writeText(made!.key); copied = true; } catch { copied = false; }
	}
	const fmt = (s: string | null) => (s ? s.replace('T', ' ').slice(0, 16) : 'never');
</script>
<svelte:head><title>Settings · Lottrace</title></svelte:head>
<h1 class="h head">Settings</h1>
<div class="row">
	<div class="col main">
		<div class="c">
			<b>Team</b>
			{#if !data.members.length}
				<Empty title="No members to show">Members of this workspace appear here.</Empty>
			{:else}
				<div class="scroll-x"><table class="mt">
					<thead><tr><th class="th">Member</th><th class="th">Role</th></tr></thead>
					<tbody>{#each data.members as m (m.user_id)}<tr><td class="td m">{m.user_id}{#if m.user_id === data.me} <span class="mu">(you)</span>{/if}</td><td class="td">{m.role}</td></tr>{/each}</tbody>
				</table></div>
			{/if}
			<p class="mu mt0">Invitations: public sign-ups are off. Invite people from the <a href="https://supabase.com/dashboard/project/meotcidkukfzeufoqnsz/auth/users" rel="noopener">Supabase dashboard users page</a>, then add them to this workspace with a role.</p>
		</div>
		<div class="c">
			<b>Who uses it</b>
			<div class="scroll-x"><table class="mt">
				<thead><tr><th class="th">Role</th><th class="th">Sees</th><th class="th">Can change</th></tr></thead>
				<tbody>{#each ROLES as [r, sees, can]}<tr><td class="td m">{r}</td><td class="td">{sees}</td><td class="td">{can}</td></tr>{/each}</tbody>
			</table></div>
		</div>
	</div>
	<div class="col side">
		<div class="c" id="keys">
			<b>API keys</b>
			<p class="mu mt0">Keys let a system or agent read and check lots. They cannot change anything. Only admins can create them, and a key is shown once.</p>
			{#if data.isAdmin}
				{#if made}
					<div class="c dashed mt0" role="status">
						<b>{made.name}</b> <span class="a">Shown once</span>
						<div class="q mt0 key">{made.key}</div>
						<p class="mu small">{made.note}</p>
						<button type="button" class="btn" onclick={copy}>{copied ? 'Copied' : 'Copy key'}</button>
					</div>
				{/if}
				<form class="mk" onsubmit={(e) => e.preventDefault()}>
					<label for="kn">Key name</label>
					<input id="kn" bind:value={name} placeholder="ERP sync" maxlength="80" />
					<Action path="/api/keys" body={{ name }} label="Create key" primary onDone={(d) => { made = d; copied = false; name = ''; }} />
				</form>
				{#if data.keys.length}
					<table class="mt"><thead><tr><th class="th">Name</th><th class="th">Created</th><th class="th">Last used</th></tr></thead>
						<tbody>{#each data.keys as k (k.id)}<tr><td class="td">{k.name}{#if k.revoked_at} <span class="r">revoked</span>{/if}</td><td class="td m mu">{fmt(k.created_at)}</td><td class="td m mu">{fmt(k.last_used_at)}</td></tr>{/each}</tbody></table>
				{:else}<p class="mu mt0">No keys yet.</p>{/if}
			{:else}
				<p class="mt0">You are signed in as <b>{data.members.find((m: any) => m.user_id === data.me)?.role ?? 'a reader'}</b>. Creating and listing keys is limited to admins.</p>
			{/if}
		</div>
	</div>
</div>
<style>
	.head { font-size: 28px; }
	.main { flex: 2 1 520px; }
	.side { flex: 1 1 360px; }
	.mt { margin-top: 8px; }
	.mt0 { margin: 8px 0 0; }
	.small { font-size: 13.5px; }
	.mk { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-top: 12px; }
	.mk label { flex: 1 1 100%; }
	.mk input { flex: 1 1 180px; min-width: 0; }
	.key { word-break: break-all; }
</style>
