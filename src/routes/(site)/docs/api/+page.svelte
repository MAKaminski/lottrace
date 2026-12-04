<script lang="ts">
	import { onMount } from 'svelte';
	import { DEMO_API_KEY } from '#lib/api/demo-key';
	let { data } = $props();
	const base = $derived(data.origin);
	let tab = $state<'curl' | 'js' | 'py'>('curl');
	const snippets = $derived({
		curl: `curl ${base}/api/lots \\\n  -H "Authorization: Bearer ${DEMO_API_KEY}"\n\n# Dock word for one lot as of 2027-01-01\ncurl "${base}/api/lots/LOT-2611-0143/disposition?as_of=2027-01-01" \\\n  -H "Authorization: Bearer ${DEMO_API_KEY}"`,
		js: `const key = process.env.LOTTRACE_KEY; // ${DEMO_API_KEY} for the demo\nconst r = await fetch("${base}/api/orders/4471/trace", {\n  headers: { Authorization: \`Bearer \${key}\` }\n});\nconst trace = await r.json();\nconsole.log(trace.lots.length, "lots on PO 4471");`,
		py: `import os, requests\nkey = os.environ.get("LOTTRACE_KEY", "${DEMO_API_KEY}")\nr = requests.post("${base}/api/rules/sweep",\n    json={"as_of": "2027-01-01"},\n    headers={"Authorization": f"Bearer {key}"})\nprint(r.json())`
	});
	let ref: HTMLDivElement;
	let refState = $state<'loading' | 'ready' | 'error'>('loading');
	onMount(() => {
		const s = document.createElement('script');
		s.src = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.81.0/dist/browser/standalone.js';
		s.onload = () => {
			try {
				(window as any).Scalar.createApiReference(ref, { url: '/api/openapi.json', hideClientButton: false, showToolbar: 'never', agent: { disabled: true }, authentication: { preferredSecurityScheme: 'apiKey', http: { bearer: { token: DEMO_API_KEY } } } });
				refState = 'ready';
			} catch { refState = 'error'; }
		};
		s.onerror = () => (refState = 'error');
		document.head.appendChild(s);
	});
</script>

<svelte:head><title>Lottrace API</title><meta name="description" content="REST API, OpenAPI 3.1 spec, CLI and MCP for proving magnet, tantalum and tungsten origin." /></svelte:head>

<section class="w top">
	<div class="k">Developers</div>
	<h1 class="h">The same API the app runs on.</h1>
	<p class="lede">Every button in Lottrace calls a route you can call too. The web app, the <code>lottrace</code> CLI and the MCP server share one list of routes, so what you see in the demo is what your ERP, MES or agent gets.</p>
	<div class="links"><a class="btn p" href="#reference">Full reference</a> <a class="btn" href="/api/openapi.json">OpenAPI 3.1 spec (JSON)</a> <a class="btn" href="/demo" data-sveltekit-reload>See it in the app</a></div>
</section>

<section class="w grid3">
	<div class="lc"><div class="n">1</div><h3>Get an account</h3><p>Accounts are invite-only while we run design partners. Ask at <a href="mailto:michael@modularequity.com?subject=Lottrace%20API%20access">michael@modularequity.com</a>.</p></div>
	<div class="lc"><div class="n">2</div><h3>Create a key</h3><p>An admin opens Settings → API keys and names the key. It is shown once; Lottrace stores only its hash. Revoke it there at any time.</p></div>
	<div class="lc"><div class="n">3</div><h3>Send it as a Bearer token</h3><p><code>Authorization: Bearer lt_…</code> on every request. A key sees only its own organisation's lots.</p></div>
</section>

<section class="w">
	<h2>Try it now, no account</h2>
	<p>This public key reads the demo organisation (sample data). Anything that writes returns <code>403</code>.</p>
	<p class="key"><code>{DEMO_API_KEY}</code></p>
	<div class="tabs" role="tablist">
		<button role="tab" aria-selected={tab === 'curl'} onclick={() => (tab = 'curl')}>curl</button>
		<button role="tab" aria-selected={tab === 'js'} onclick={() => (tab = 'js')}>JavaScript</button>
		<button role="tab" aria-selected={tab === 'py'} onclick={() => (tab = 'py')}>Python</button>
	</div>
	<pre class="code">{snippets[tab]}</pre>
</section>

<section class="w">
	<h2>How tracking works</h2>
	<p>A lot moves through these states. Each change is made by a named step and written to the activity log, so you can poll <code>GET /api/lots</code> or read <code>GET /api/activity</code>.</p>
	<ol class="flow">
		<li><b>received</b><span><code>POST /api/lots/import</code> or <code>/api/orders/import</code></span></li>
		<li><b>extracted</b><span><code>POST /api/docs</code>, then <code>/api/docs/{'{doc}'}/extract</code>: the reader quotes the origin line from the supplier's paper</span></li>
		<li><b>compliant · needs_evidence · blocked</b><span><code>POST /api/lots/{'{id}'}/evaluate</code>: fixed rules, no AI. Missing facts become a supplier request.</span></li>
		<li><b>packed</b><span><code>POST /api/packs</code>: PDF, JSON and spreadsheet for the buyer</span></li>
	</ol>
	<p>At the dock, <code>GET /api/lots/{'{id}'}/disposition</code> returns RELEASE, HOLD or REJECT with the reason.</p>
</section>

<section class="w">
	<h2>Other ways in</h2>
	<table class="ways"><tbody>
		<tr><td class="t2"><b>CLI</b></td><td class="t2"><code>lottrace lots list --json</code>: same routes, same JSON. Grammar: <code>lottrace &lt;noun&gt; &lt;verb&gt;</code>.</td></tr>
		<tr><td class="t2"><b>MCP</b></td><td class="t2"><code>{base}/api/mcp</code> (streamable HTTP, same Bearer key): read and check tools for Claude or any MCP client.</td></tr>
		<tr><td class="t2"><b>Code generation</b></td><td class="t2">Point any OpenAPI generator at <code>{base}/api/openapi.json</code>, for example <code>npx @hey-api/openapi-ts -i {base}/api/openapi.json -o lottrace-client</code>.</td></tr>
	</tbody></table>
</section>

<section class="w" id="reference">
	<h2>Reference</h2>
	{#if refState === 'loading'}<p class="muted">Loading the reference…</p>{/if}
	{#if refState === 'error'}<p class="muted">The interactive reference could not load. The raw spec is at <a href="/api/openapi.json">/api/openapi.json</a>.</p>{/if}
	<div bind:this={ref} class="ref"></div>
</section>

<style>
	.top { padding-top: 56px; padding-bottom: 24px; }
	.lede { max-width: 62ch; font-size: 19px; }
	.links { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
	section { margin-bottom: 40px; }
	.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
	.n { font-weight: 700; color: var(--w-accent); }
	h3 { margin: 4px 0 6px; }
	code { font-family: 'IBM Plex Mono', monospace; font-size: 0.9em; overflow-wrap: anywhere; }
	.key code { background: #fff; border: 1px solid var(--w-line); border-radius: 6px; padding: 6px 10px; display: inline-block; }
	.tabs { display: flex; gap: 6px; margin-top: 12px; }
	.tabs button { border: 1px solid var(--w-line); background: #fff; border-radius: 6px 6px 0 0; padding: 6px 12px; cursor: pointer; font: inherit; }
	.tabs button[aria-selected='true'] { background: #1d1b22; color: #fff; border-color: #1d1b22; }
	.code { background: #1d1b22; color: #f3f1f5; padding: 16px; border-radius: 0 8px 8px 8px; overflow-x: auto; font: 14px/1.5 'IBM Plex Mono', monospace; margin: 0; }
	.flow { padding-left: 20px; } .flow li { margin: 8px 0; } .flow span { display: block; color: var(--w-muted); }
	.ways { border-collapse: collapse; width: 100%; }
	.muted { color: var(--w-muted); }
	.ref { min-height: 200px; }
	@media (max-width: 800px) { .grid3 { grid-template-columns: 1fr; } }
</style>
