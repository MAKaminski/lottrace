<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	let busy = $state(false);
</script>
<svelte:head><title>Sign in · Lottrace</title></svelte:head>
<div class="wrap">
	<div class="intro">
		<a href="/" class="h brand">Lot<span>trace</span></a>
		<h1 class="h">See it work before you sign up.</h1>
		<p class="mu lead">The demo opens a full sample workspace: 8 lots, 9 supplier documents, every status. Read-only, no account.</p>
		<a class="btn p big" href="/demo" data-sveltekit-reload>Open the live demo</a>
		{#if data.demoError}<p class="r" role="alert">The demo could not open: {data.demoError}</p>{/if}
	</div>
	<form class="c card" method="POST" use:enhance={() => { busy = true; return async ({ update }) => { busy = false; await update(); }; }}>
		<b class="t">Sign in</b>
		<p class="mu sub">Accounts are by invitation during the design-partner period.</p>
		<label for="em">Work email</label>
		<input id="em" name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
		<label for="pw">Password</label>
		<input id="pw" name="password" type="password" autocomplete="current-password" required />
		{#if form?.message}<p class="r" role="alert">{form.message}</p>{/if}
		<button class="btn" type="submit" aria-busy={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
		<p class="mu fine">Sample data only until your documents are cleared for upload. Want an invitation? [CONTACT EMAIL]</p>
	</form>
</div>
<style>
	.wrap { min-height: 100vh; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 32px; padding: 40px 24px; }
	.intro { flex: 0 1 420px; min-width: 0; }
	.brand { font-size: 30px; color: var(--ink); text-decoration: none; } .brand span { color: var(--accent); }
	h1 { font-size: 40px; margin: 26px 0 10px; }
	.lead { margin: 0 0 20px; font-size: 17px; }
	.big { font-size: 16px; padding: 14px 22px; }
	.card { flex: 0 1 380px; min-width: 0; padding: 26px; display: flex; flex-direction: column; }
	.t { font-size: 18px; } .sub { margin: 4px 0 16px; font-size: 14px; }
	input { margin: 4px 0 12px; width: 100%; }
	.fine { margin: 14px 0 0; font-size: 13px; }
</style>
