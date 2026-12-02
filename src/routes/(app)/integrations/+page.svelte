<script lang="ts">
	import { page } from '$app/state';
	import { MCP_TOOLS } from '#lib/commands';
	const RAW = 'https://raw.githubusercontent.com/MAKaminski/lottrace/claude/stoic-curie-wdyjnx/fixtures/templates';
	const TEMPLATES = [['lots.csv', 'Lots'], ['purchase-orders.csv', 'Purchase orders'], ['receipts.csv', 'Receipts'], ['builds.csv', 'Builds']];
	const origin = $derived(page.url.origin);
	const curl = $derived(`curl ${origin}/api/lots \\\n  -H "Authorization: Bearer <key>"`);
	const mcpConfig = $derived(JSON.stringify({ mcpServers: { lottrace: { type: 'http', url: `${origin}/api/mcp`, headers: { Authorization: 'Bearer <key>' } } } }, null, 2));
	const MOMENTS: [string, string, string][] = [
		['1 · You release a purchase order', 'po_number, line, part_no, supplier, material_class, need_date', 'Which lines need origin proof; request text to send with the order'],
		['2 · Supplier paperwork arrives', 'The PDF, and the PO or lot if you know it', 'Origin, quoted sentence, page, confidence'],
		['3 · Parts reach the dock', 'lot_id, quantity, received_on', 'RELEASE, HOLD or REJECT, with the reason'],
		['4 · Stock is issued to a job', 'lot_id, job delivery date', 'The same word, under the rules for that date'],
		['5 · The supplier answers', 'The reply PDF', 'Lot re-checked; request closed'],
		['6 · You ship', 'po_number', 'Evidence pack: PDF, JSON, spreadsheet'],
		['7 · A rule date arrives', 'Nothing', 'Every lot on hand and on order, re-checked']
	];
	const SYSTEMS = ['ProShop ERP', 'JobBOSS²', 'Epicor Kinetic', 'Global Shop Solutions', 'NetSuite', 'QuickBooks', 'MRPeasy', 'Cetec ERP', 'Outlook and Gmail', 'SharePoint and Google Drive', 'Excel'];
</script>
<svelte:head><title>Integrations · Lottrace</title></svelte:head>
<h1 class="h">Integrations <span class="mu sub">start with a file, grow into your systems</span></h1>
<div class="cards">
	<div class="c">
		<span class="st g">● Ready</span><h3 class="h">Files</h3>
		<p class="mu">CSV templates for lots, purchase orders and receipts. CSV and spreadsheet out.</p>
		<ul class="list">{#each TEMPLATES as [f, n]}<li><a href="{RAW}/{f}" download>{n} template <span class="m mu">{f}</span></a></li>{/each}</ul>
	</div>
	<div class="c">
		<span class="st g">● Ready</span><h3 class="h">API</h3>
		<p class="mu">Every screen action is one endpoint. One key per system.</p>
		<pre class="m code">{curl}</pre>
		<p><a href="/settings">Create a key</a></p>
	</div>
	<div class="c">
		<span class="st g">● Ready</span><h3 class="h">Agent tools (MCP)</h3>
		<p class="mu">Connect Claude or another agent to your workspace. Same actions, same permissions.</p>
		<div class="m code wrap">{origin}/api/mcp</div>
		<p class="mu small tools">Tools: {#each MCP_TOOLS as t, i}<span class="m">{t.mcp}</span>{i < MCP_TOOLS.length - 1 ? ', ' : ''}{/each}</p>
		<details><summary>Config snippet</summary><pre class="m code">{mcpConfig}</pre></details>
	</div>
	<div class="c free">
		<span class="st free-t">● Free, no account</span><h3 class="h">Origin-check skill</h3>
		<p class="mu">Our reading method and the three rules as a Claude skill. Checks one document at a time on your own machine.</p>
		<a class="btn p" href="/downloads/lottrace-origin-check.zip" download>Download the skill (.zip)</a>
		<p class="small"><a href="/tools">Get the free tools</a></p>
	</div>
</div>
<div class="c tbl-wrap scroll-x">
	<div class="pad"><b>Seven moments where it plugs into your shop</b></div>
	<table class="tbl">
		<thead><tr><th class="th">When</th><th class="th">You send</th><th class="th">You get back</th></tr></thead>
		<tbody>{#each MOMENTS as [w, s, g]}<tr><td class="td"><b>{w}</b></td><td class="td m">{s}</td><td class="td">{g}</td></tr>{/each}</tbody>
	</table>
</div>
<div class="c">
	<b>Systems shops this size run</b> <span class="mu">· all connect today through files or the API; direct connectors are built in the order design partners ask [PLANNED]</span>
	<div class="row pills">{#each SYSTEMS as s}<span class="pill">{s}</span>{/each}</div>
</div>
<style>
	h1 { font-size: 28px; } .sub { font-size: 16px; font-weight: 500; }
	.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin: 16px 0; }
	h3 { font-size: 20px; margin: 6px 0; } p { margin: 0 0 10px; }
	.list { margin: 0; padding-left: 18px; } .list li { margin: 6px 0; }
	.code { background: var(--ground); border-radius: 6px; padding: 8px; margin: 0; overflow-x: auto; white-space: pre; font-size: 12.5px; }
	.code.wrap { white-space: normal; overflow-wrap: anywhere; font-size: 13.5px; }
	.tools { margin-top: 8px; overflow-wrap: anywhere; } .small { font-size: 13.5px; }
	summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
	.free { border-color: var(--accent); } .free-t { color: var(--accent-2); }
	.btn { min-height: 44px; display: inline-flex; align-items: center; }
	.tbl-wrap { padding: 4px 6px; margin-bottom: 16px; } .pad { padding: 10px 12px 4px; }
	.tbl { border-collapse: collapse; width: 100%; min-width: 820px; }
	.pills { gap: 8px; margin-top: 10px; }
	.pill { border: 1px solid var(--btn-line); border-radius: 999px; padding: 4px 12px; font-size: 14px; }
</style>
