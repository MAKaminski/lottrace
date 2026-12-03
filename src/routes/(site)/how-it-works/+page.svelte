<svelte:head>
	<title>How it works: one order, from placing it to shipping it | Lottrace</title>
	<meta name="description" content="Seven moments in one order. At each one, something specific happens, and you can see who did it." />
</svelte:head>
<div class="w pg">
	<h1 class="h">One order, from the day you place it to the day it ships.</h1>
	<p class="lede">Seven moments. At each one, something specific happens, and you can see who did it.</p>
	<video class="hiw-v" controls preload="metadata" playsinline poster="/videos/walkthrough.jpg"><source src="/videos/walkthrough.mp4" type="video/mp4" /><track kind="captions" src="/videos/walkthrough.vtt" srclang="en" label="English" default /></video>
	<ol class="steps">
		<li class="step"><div class="n h" aria-hidden="true">1</div><div class="when"><div class="lbl">When</div><h2 class="h t">You release a purchase order</h2></div><p class="what">Lottrace reads the lines and flags the ones that need origin proof. The request for that proof goes out with the order, not three weeks later.</p><div class="who m">RULES flag · AGENT drafts · YOU send</div></li>
		<li class="step"><div class="n h" aria-hidden="true">2</div><div class="when"><div class="lbl">When</div><h2 class="h t">Supplier paperwork arrives</h2></div><p class="what">Certificates, mill reports and letters are read the day they come in. Each origin is quoted with its page number.</p><div class="who m">AGENT reads</div></li>
		<li class="step"><div class="n h" aria-hidden="true">3</div><div class="when"><div class="lbl">When</div><h2 class="h t">The truck reaches your dock</h2></div><p class="what">The receiver scans the lot and sees one word: Release, Hold or Reject. Held lots go to the quarantine shelf.</p><div class="who m">RULES decide</div></li>
		<li class="step"><div class="n h" aria-hidden="true">4</div><div class="when"><div class="lbl">When</div><h2 class="h t">Stock is pulled for a job</h2></div><p class="what">The lot is checked again under the rules for that job’s delivery date. A held lot does not get kitted into a defense order.</p><div class="who m">RULES decide</div></li>
		<li class="step"><div class="n h" aria-hidden="true">5</div><div class="when"><div class="lbl">When</div><h2 class="h t">The supplier answers</h2></div><p class="what">The reply is read, the rules run again, and the lot moves from Hold to Release.</p><div class="who m">AGENT reads · RULES decide</div></li>
		<li class="step"><div class="n h" aria-hidden="true">6</div><div class="when"><div class="lbl">When</div><h2 class="h t">You ship</h2></div><p class="what">The order leaves with an evidence pack: every lot, its origin, the quoted sentence and the source page.</p><div class="who m">YOU approve</div></li>
		<li class="step"><div class="n h" aria-hidden="true">7</div><div class="when"><div class="lbl">When</div><h2 class="h t">A rule date arrives</h2></div><p class="what">On 2027-01-01 every lot on the shelf and on order is checked again that morning. You see what flipped and what is already being chased.</p><div class="who m">RULES decide</div></li>
	</ol>
	<div class="row links">
		<a class="lc lk" href="/demo" data-sveltekit-reload><b>Open the live demo</b><br><span class="mu">The dock screen, the order trace and the evidence pack, on sample data.</span></a>
		<a class="lc lk" href="/tools"><b>Try the free tools</b><br><span class="mu">The same reading rules, one document at a time, in the assistant you already use.</span></a>
	</div>
</div>
<style>
	.hiw-v { width: 100%; max-width: 960px; display: block; border-radius: 12px; background: #17141a; margin: 6px 0 30px; aspect-ratio: 16 / 10; }
	.pg { padding-top: 24px; padding-bottom: 24px; }
	.lede { font-size: 19px; max-width: 62ch; margin: 14px 0 30px; }
	.steps { list-style: none; margin: 0; padding: 0; }
	.step { display: flex; flex-wrap: wrap; gap: 8px 24px; padding: 18px 0; border-top: 1px solid var(--w-line); }
	.n { flex: 0 0 44px; font-size: 30px; color: var(--w-accent); }
	.when { flex: 1 1 240px; min-width: 0; }
	.lbl { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--w-muted); }
	.t { font-size: 24px; }
	.what { flex: 2 1 380px; min-width: 0; font-size: 17px; margin: 0; }
	.who { flex: 0 1 240px; font-size: 13px; color: var(--w-muted); align-self: center; }
	.links { margin-top: 26px; }
	.lk { flex: 1 1 280px; text-decoration: none; color: inherit !important; padding: 18px 20px; }
	.lk .mu { font-size: 15px; }
</style>
