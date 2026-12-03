<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import { CLAUSE_URL } from '#lib/domain/clauses';
	let { data } = $props();
	const CLIPS = [
		{ file: 'lot-to-word', title: 'From a supplier PDF to one word', line: 'The agent quotes the origin sentence; fixed rules decide.' },
		{ file: 'review-and-request', title: 'Review a reading, send one request', line: 'You confirm what the agent was unsure of, and approve the ask.' },
		{ file: 'dock', title: 'At the dock', line: 'Scan a lot: Release, Hold or Reject, with the reason.' },
		{ file: 'trace-and-pack', title: 'Trace an order, ship the pack', line: 'Where every lot came from, and the evidence your customer gets.' }
	];
	const DESC = 'Lottrace tells small defense suppliers, lot by lot, which parts they can prove are clear to ship.';
	const hl = $derived(data.sample?.lots.find((l) => l.lot_id === 'LOT-2611-0143')?.lot_id);
</script>
<svelte:head>
	<title>Lottrace: know which lots you can prove</title>
	<meta name="description" content={DESC} />
</svelte:head>


<div class="w hero">
	<div class="k">From January 1, 2027, magnet origin must be proven back to the mine, and routine waivers end.</div>
	<h1 class="h big">Know which lots you can prove.</h1>
	<p class="lede">Lottrace reads the origin documents your suppliers already sent, keeps the exact sentence that proves each lot, and shows the gaps before your customer finds them.</p>
	<div class="row">
		<a class="btn p" href="/demo" data-sveltekit-reload>Open the live demo, no account</a>
		<a class="btn" href="#watch">Watch the 2-minute walkthrough</a>
	</div>
</div>

<section id="watch" class="w watch" aria-labelledby="watch-h">
	<div class="k">See it work</div>
	<h2 id="watch-h" class="h h2">Two minutes, one order, start to finish.</h2>
	<video class="main-v" controls preload="metadata" playsinline poster="/videos/walkthrough.jpg">
		<source src="/videos/walkthrough.mp4" type="video/mp4" />
		<track kind="captions" src="/videos/walkthrough.vtt" srclang="en" label="English" default />
	</video>
	<div class="clips">
		{#each CLIPS as c}
			<figure class="lc clip">
				<video controls preload="metadata" playsinline poster="/videos/{c.file}.jpg"><source src="/videos/{c.file}.mp4" type="video/mp4" /><track kind="captions" src="/videos/{c.file}.vtt" srclang="en" label="English" default /></video>
				<figcaption><b>{c.title}</b><span class="mu">{c.line}</span></figcaption>
			</figure>
		{/each}
	</div>
	<p class="row" style="margin:14px 0 0"><a class="btn p" href="/demo" data-sveltekit-reload>Try it yourself: open the live demo</a><a class="btn" href="mailto:michael@modularequity.com?subject=Lottrace">Questions? michael@modularequity.com</a></p>
</section>

<div class="w built">
	<div class="k">Built for US defense suppliers whose parts contain magnets, tantalum or tungsten</div>
	<div class="chips">
		<span class="lc chip">Drone and robot motors</span><span class="lc chip">Actuators and servos</span><span class="lc chip">Magnet assemblies and rotors</span><span class="lc chip">Tungsten and tantalum parts</span><span class="lc chip">Integrators that buy them</span>
	</div>
</div>

<section id="january" class="w sect jan" aria-labelledby="jan-h">
	<div class="k">What January changes</div>
	<h2 id="jan-h" class="h h2">The paper your customer asks for gets longer on January 1.</h2>
	<div class="grid g250">
		<div class="lc big-c"><b>Mine to magnet</b><p class="mu sm">From 2027-01-01, <a href={CLAUSE_URL.dfars}>DFARS 252.225-7052</a> adds mining, refining and separation to the steps that cannot happen in China, Russia, North Korea or Iran. The commercial-item exception stops covering items that are half or more magnet, tantalum or tungsten by weight.</p></div>
		<div class="lc big-c"><b>Routine waivers end</b><p class="mu sm"><a href={CLAUSE_URL.eo}>Executive Order 14415</a> (signed 2026-07-20) directs the Department to stop routine waivers for these materials from 2027-01-01, and to ask contractors at every tier for a bill of materials traced to raw material.</p></div>
		<div class="lc big-c"><b>Already under contract?</b><p class="mu sm">Contracts awarded before 2027 may keep the earlier clause. New awards and modifications carry the new one, and primes pass it to suppliers through purchase orders. The 2027 sweep shows your lots under both.</p></div>
		<div class="lc big-c"><b>If your supplier cannot answer</b><p class="mu sm">Lottrace cannot make a compliant magnet appear. It tells you now which lots and builds are exposed and what is missing from the paper, so you can re-source or write a mitigation plan with the evidence in hand.</p></div>
	</div>
</section>

<div class="w winwrap">
	<div class="win">
		{#if data.sample}
			<div class="winhead">
				<div class="h wt">Lots</div>
				<span class="st g">● {data.sample.counts.compliant} proven</span><span class="st a">● {data.sample.counts.needs_evidence} need evidence</span><span class="st r">● {data.sample.counts.blocked} blocked</span>
			</div>
			<div class="wincols">
				<div class="scroll-x tbl">
					<table>
						<thead class="visually-hidden"><tr><th>Lot</th><th>Material</th><th>Supplier</th><th>Origin</th><th>Status</th></tr></thead>
						<tbody>
							{#each data.sample.lots as l (l.lot_id)}
								<tr class:sel={l.lot_id === hl}>
									<td class="td m">{l.lot_id}</td><td class="td">{l.material}</td><td class="td">{l.supplier}</td><td class="td m">{l.origin_country}</td><td class="td"><Status state={l.state} /></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<div class="side">
					<div class="m mu2">coc-penang-0143.pdf · page 1 · read by the agent</div>
					<div class="q">"Country of origin: Malaysia. Magnets sintered and magnetized at our Penang facility."</div>
					<div class="between"><span class="mu2">Mined and refined in</span><span class="st a">not stated</span></div>
					<div class="drafted"><b>Drafted for you:</b> a request asking Penang Sinter Works where the neodymium was mined, refined and separated.</div>
				</div>
			</div>
		{:else}
			<div class="winerr" role="alert"><b>The sample workspace could not be loaded right now.</b><div>Try again in a minute, or open the live demo.</div></div>
		{/if}
	</div>
	<p class="note">Sample data. The same workspace opens in the live demo.</p>
</div>

<div id="how" class="band"><div class="w inner">
	<div class="k">Who does what</div>
	<h2 class="h h2">The agent does the reading. Rules make the call. You approve.</h2>
	<div class="grid g280">
		<div class="lc big-c"><div class="k acc">1 · Agent</div><h3 class="h h3">Reads and drafts</h3><p>Opens every PDF, finds the origin statement, quotes it with the page number, matches it to a lot, and drafts the request to the supplier when something is missing.</p></div>
		<div class="lc big-c"><div class="k acc">2 · Rules</div><h3 class="h h3">Decide</h3><p>Compliant, needs evidence or blocked is set by fixed checks you can read, with an effective date on each. No model decides an outcome.</p></div>
		<div class="lc big-c"><div class="k acc">3 · You</div><h3 class="h h3">Approve</h3><p>Anything the agent is unsure of waits in Review. Nothing is sent to a supplier or a customer until a person approves it. Every step is logged.</p></div>
	</div>
	<p class="note proof">Tested on 30 supplier documents (certificates, mill reports, letters, invoices, packing lists): the agent named the right origin on all 30, invented none, and sent every hedged or two-country reading to a person. A quote that is not found word for word in the PDF is thrown out in code. Run on 2026-12-03.</p>
	<h3 class="h h26">Who uses it</h3>
	<div class="grid g250">
		<div class="lc"><b>Quality or compliance lead</b><p class="sm">Owns the answer. Works the review queue, approves requests, signs off packs.</p><span class="m tag">Review · Requests · Packs</span></div>
		<div class="lc"><b>Buyer</b><p class="sm">Sends the origin request with the purchase order and chases what is missing.</p><span class="m tag">Orders · Requests · Suppliers</span></div>
		<div class="lc"><b>Receiver</b><p class="sm">Scans the box at the dock and sees one word.</p><span class="m tag">Receive</span></div>
		<div class="lc"><b>Owner or operations lead</b><p class="sm">Sees what is held, what it blocks and what the rule date will change.</p><span class="m tag">Lots · Builds · Rules</span></div>
		<div class="lc"><b>Your supplier</b><p class="sm">Answers a request from one link. No account.</p><span class="m tag">Answer link</span></div>
		<div class="lc"><b>Your customer or auditor</b><p class="sm">Opens the evidence pack you share. Read-only.</p><span class="m tag">Shared pack</span></div>
		<div class="lc"><b>Your systems and agents</b><p class="sm">ERP, scripts and AI assistants use the same checks through the API.</p><span class="m tag">API · Agent tools</span></div>
	</div>
	<h3 class="h h26">Five things you do in it</h3>
	<div class="grid g220">
		<div class="lc"><b>Import and triage</b><br><span class="mu sm">Drop a lot list and PDFs. Every lot is classified in minutes.</span></div>
		<div class="lc"><b>Close a gap</b><br><span class="mu sm">Approve the drafted supplier request. The reply updates the lot.</span></div>
		<div class="lc"><b>Review an unsure reading</b><br><span class="mu sm">See the page and the quote side by side. Accept or correct.</span></div>
		<div class="lc"><b>Answer a customer</b><br><span class="mu sm">Build the evidence pack for a purchase order.</span></div>
		<div class="lc"><b>Run the 2027 sweep</b><br><span class="mu sm">See which magnet lots flip when the rule widens.</span></div>
	</div>
</div></div>

<div id="rules" class="w sect">
	<div class="k">Rules you can read</div>
	<h2 class="h h2">Every outcome traces to a written check.</h2>
	<div class="grid g260">
		<div class="lc"><div class="m mu">R1 · in force · <a href={CLAUSE_URL.dfars}>DFARS 252.225-7052</a></div><b>Magnets, tantalum, tungsten: origin outside covered countries</b><div class="m code">origin ∉ {'{'}CN, RU, KP, IR{'}'}<br>else → blocked</div><p class="mu sm">Other materials are not restricted by this clause.</p></div>
		<div class="lc"><div class="m mu">R2 · in force · Lottrace evidence standard</div><b>A signed document names this lot or part</b><div class="m code">doc.lot = lot or doc.part = part<br>else → needs evidence</div><p class="mu sm">Our standard for what counts as proof, not a clause.</p></div>
		<div class="lc"><div class="m mu">R3 · from 2027-01-01 · <a href={CLAUSE_URL.dfars}>DFARS 252.225-7052</a></div><b>Origin stated back to the mine</b><div class="m code">mined, refined, separated,<br>melted, produced all stated<br>else → needs evidence</div></div>
		<div class="lc dashed"><div class="m mu">Tracked · <a href={CLAUSE_URL.eo}>Executive Order 14415</a></div><b>Bill of materials traced to raw material</b><p class="mu sm">The order trace is the first layer of it: every place a document names, joined to your dock. Lottrace tracks the requirement and does not enforce it yet.</p></div>
	</div>
	<p class="note">R1 and R3 are written from the text of the clause and <a href={CLAUSE_URL.usc}>10 U.S.C. 4872</a>, and have not yet been reviewed by counsel.</p>
</div>

<div id="docs" class="band"><div class="w inner">
	<div class="k">What it reads</div>
	<h2 class="h h2">Three letters. Three different answers.</h2>
	<div class="grid g280">
		<div class="lc big-c"><span class="st" style="color:#1f7a4d">● Proves the lot</span><div class="q">"This material, including the billets, was melted and manufactured in the USA."</div><span class="mu sm">Mill test report with a heat number that matches the lot.</span></div>
		<div class="lc big-c"><span class="st" style="color:#8a5a00">● Needs evidence</span><div class="q">"Our products are considered to be DFARS compliant."</div><span class="mu sm">Blanket letter. No lot, no country, a hedge word.</span></div>
		<div class="lc big-c"><span class="st" style="color:#b3261e">● Not origin proof</span><div class="q">"Country of origin: USA"</div><span class="mu sm">On a commercial invoice. Customs origin is not where the metal was melted or mined.</span></div>
	</div>
</div></div>

<div id="ways" class="w sect" style="padding-bottom:24px">
	<div class="k">Four ways to solve this</div>
	<h2 class="h h2" style="margin-bottom:12px">Solve it however you like. We give the method away.</h2>
	<p class="intro">We care that the lot gets proven. Our reading method and all three rules ship as a free Claude skill you can run on your own machine. Lottrace is what you move to when one document at a time stops being enough.</p>
	<div class="scroll-x cmp"><table style="min-width:860px">
		<thead><tr><th class="t2"><span class="visually-hidden">Capability</span></th><th class="t2">By hand</th><th class="t2">A supply-chain risk platform</th><th class="t2">Our free skill</th><th class="t2 acc">Lottrace</th></tr></thead>
		<tbody>
			<tr><td class="t2">Reads the PDF and quotes the origin sentence</td><td class="t2 ask">By a person</td><td class="t2 ask">Ask them</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Fixed, readable rules with effective dates</td><td class="t2 ask">In someone’s head</td><td class="t2 ask">Ask them</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Keeps a record across every lot and supplier</td><td class="t2 ask">A spreadsheet</td><td class="t2 yes">Yes</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Review queue, supplier requests, audit log</td><td class="t2 no">No</td><td class="t2 ask">Ask them</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">One word at the dock: Release, Hold, Reject</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Order trace on a map</td><td class="t2 no">No</td><td class="t2 ask">Entity level</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Evidence pack per order</td><td class="t2 ask">Assembled by hand</td><td class="t2 ask">Ask them</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Re-checks everything when a rule date arrives</td><td class="t2 no">No</td><td class="t2 ask">Ask them</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Cost</td><td class="t2 ask">About $30 a lot in labor</td><td class="t2 ask">Quoted</td><td class="t2 strong">Free</td><td class="t2 strong">$3 a lot</td></tr>
		</tbody>
	</table></div>
	<p class="row" style="margin:18px 0 0">
		<a class="btn p" href="/tools">Get the free tools</a>
		<a class="btn" href="/downloads/lottrace-origin-check.zip" download>Download the free skill (.zip)</a>
		<a class="btn" href="/how-it-works">See one order, start to finish</a>
	</p>
</div>

<section id="partners" class="band" aria-labelledby="partners-h"><div class="w inner">
	<div class="k">Design partners</div>
	<h2 id="partners-h" class="h h2">We are taking a few design partners for January.</h2>
	<div class="row2">
		<div class="half"><b>You get</b><ul>
			<li>Your own lots and supplier PDFs loaded by us. Send a spreadsheet and a folder; we do the import.</li>
			<li>Your gap list: which lots you can prove, which you cannot, and the exact request to send each supplier.</li>
			<li>Rules shaped with you to the clauses your customers actually flow down.</li>
			<li>No charge during the pilot.</li>
		</ul></div>
		<div class="half"><b>We ask</b><ul>
			<li>Real lots and documents. Twenty lots is enough to start.</li>
			<li>Thirty minutes a week with the person who owns the answer.</li>
			<li>An honest verdict at the end, and a quote if it worked.</li>
		</ul></div>
	</div>
	<p class="row" style="margin:18px 0 0"><a class="btn p" href="mailto:michael@modularequity.com?subject=Lottrace%20design%20partner">Become a design partner</a><a class="btn" href="/demo" data-sveltekit-reload>Open the live demo first</a></p>
</div></section>

<div id="price" class="w sect row2">
	<div class="half"><div class="k">Pricing</div><h2 class="h h2" style="margin-bottom:12px">$3 a lot.</h2><p class="intro" style="max-width:46ch">$300 a month minimum. Checking a lot by hand takes about half an hour of someone's time.</p><p class="row" style="margin:18px 0 0"><a class="btn p" href="/pricing">Work out your number</a><a class="btn" href="mailto:michael@modularequity.com?subject=Lottrace">Talk to us</a></p></div>
	<div class="lc half"><b>Plainly, on security and data</b><ul><li>Your documents sit in a private store in the United States (Supabase, Vercel). Only your organization's logins can read them.</li><li>To read a document, its text is sent to Anthropic's Claude API. Anthropic does not train its models on API data by default.</li><li>No SOC 2 report yet.</li><li>The hosted app does not accept export-controlled or CUI documents. For those, the free skill runs on your own machine.</li><li>Lottrace organizes supplier evidence. It is not a legal determination.</li></ul></div>
</div>

<style>
	.watch { padding-top: 24px; padding-bottom: 40px; }
	.main-v { width: 100%; max-width: 1000px; display: block; border-radius: 12px; background: #17141a; margin-top: 14px; aspect-ratio: 16 / 10; }
	.clips { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-top: 18px; }
	.clip { margin: 0; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
	.clip video { width: 100%; border-radius: 8px; background: #17141a; aspect-ratio: 16 / 10; }
	.clip figcaption { display: flex; flex-direction: column; gap: 2px; font-size: 15px; }
	.banner { background: #1d1a20; color: #ece8ef; text-align: center; padding: 9px 16px; font-size: 14.5px; }
	.sub { display: flex; flex-wrap: wrap; gap: 4px 24px; padding-top: 4px; font-size: 15px; }
	.sub a { padding: 10px 0; display: inline-block; }
	.hero { padding-top: 40px; padding-bottom: 40px; display: flex; flex-direction: column; gap: 22px; }
	.big { font-size: clamp(40px, 6vw, 76px); line-height: 1.02; max-width: 15ch; }
	.lede { margin: 0; font-size: 21px; max-width: 60ch; color: #3b3640; }
	.built { padding-top: 8px; padding-bottom: 36px; }
	.chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
	.chip { padding: 10px 16px !important; border-radius: 12px; }
	.winwrap { padding-bottom: 72px; }
	.win { background: #211d25; border-radius: 14px; padding: 18px; color: #ece8ef; box-shadow: 0 24px 60px #1d1a2033; }
	.win :global(.q) { background: #17141a; color: #ece8ef; border-left-color: #ef7fb6; }
	.winhead { display: flex; flex-wrap: wrap; gap: 10px 24px; align-items: center; padding: 4px 6px 14px; }
	.wt { font-size: 20px; flex: 1 1 120px; }
	.win :global(.g) { color: #6fcf9b; } .win :global(.a) { color: #e3b04b; } .win :global(.r) { color: #f08a80; } .win :global(.mu) { color: #a69fad; }
	.wincols { display: flex; flex-wrap: wrap; gap: 16px; }
	.tbl { flex: 999 1 560px; min-width: 0; }
	.tbl table { min-width: 620px; }
	.win .td { font-size: 14.5px; }
	tr.sel { background: #ef7fb61a; }
	.side { flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
	.mu2 { color: #a69fad; font-size: 13px; }
	.between { font-size: 14.5px; display: flex; justify-content: space-between; gap: 12px; }
	.drafted { background: #17141a; border-radius: 8px; padding: 12px 14px; font-size: 14.5px; }
	.winerr { padding: 28px 18px; display: flex; flex-direction: column; gap: 6px; }
	.note { font-size: 14px; color: var(--w-muted); margin: 12px 4px 0; }
	.proof { font-size: 15px; max-width: 80ch; margin-top: 18px; }
	.band { background: #fff; border-top: 1px solid var(--w-line); border-bottom: 1px solid var(--w-line); }
	.inner { padding-top: 64px; padding-bottom: 64px; }
	.sect { padding-top: 64px; padding-bottom: 64px; }
	.h2 { font-size: clamp(28px, 3.4vw, 40px); margin: 8px 0 28px; }
	.h3 { font-size: 24px; margin: 6px 0 8px; }
	.h26 { font-size: 26px; margin: 44px 0 16px; }
	.grid { display: grid; gap: 14px; }
	.g280 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 20px; }
	.g250 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); }
	.g220 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }
	.g260 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 16px; }
	.big-c { padding: 24px !important; border-radius: 12px; }
	.big-c p { margin: 0; }
	.big-c .q { margin: 12px 0; }
	.acc { color: var(--w-accent) !important; }
	th.acc { color: var(--w-accent); }
	.sm { font-size: 15.5px; margin: 6px 0 8px; }
	.tag { font-size: 12.5px; color: var(--w-muted); }
	.code { font-size: 13.5px; margin-top: 10px; background: var(--w-ground); padding: 10px; border-radius: 6px; }
	.intro { max-width: 66ch; margin: 0 0 24px; }
	.cmp { background: #fff; border: 1px solid var(--w-line); border-radius: 10px; }
	.strong { font-weight: 600; }
	.row2 { display: flex; flex-wrap: wrap; gap: 24px; }
	.half { flex: 1 1 380px; min-width: 0; }
	.half ul { margin: 10px 0 0; padding-left: 18px; }
	.lc.dashed { border-style: dashed; }
	.chip.dashed { border-style: dashed; }
</style>
