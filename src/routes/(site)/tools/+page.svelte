<svelte:head>
	<title>Free tools: the origin-check method | Lottrace</title>
	<meta name="description" content="Our reading method and the same three checks, free, in Claude, ChatGPT or Microsoft 365 Copilot. No account." />
</svelte:head>
<div class="w pg">
	<div class="k">Free tools</div>
	<h1 class="h">Our method, free, in the assistant you already use.</h1>
	<p class="lede">The same reading rules and the same three checks the app runs. One supplier document at a time, on your side, no account. We would rather you solve this than not.</p>
	<div class="grid">
		<div class="lc"><div class="k">For Claude</div><h2 class="h h2">Origin-check skill</h2><p>A skill folder. Claude reads the document; a small script applies the rules, so the answer is the same every time.</p><p class="how">Add the folder as a skill, then say: "Check this certificate for lot 0143."</p><a class="btn p" href="/downloads/lottrace-origin-check.zip" download>Download for Claude</a></div>
		<div class="lc"><div class="k">For ChatGPT</div><h2 class="h h2">Origin-check project pack</h2><p>Instructions and the same script, to drop into a ChatGPT project. Upload a document and it runs the script on its reading.</p><p class="how">Paste the instructions into a project, add the three files.</p><a class="btn p" href="/downloads/lottrace-chatgpt.zip" download>Download for ChatGPT</a></div>
		<div class="lc"><div class="k">For Microsoft 365 Copilot</div><h2 class="h h2">Origin-check agent</h2><p>Instructions and a rules table for an agent you create in Copilot. It follows the table by itself; there is no script, so read its result with more care.</p><p class="how">Create an agent, paste the instructions, attach the rules file.</p><a class="btn p" href="/downloads/lottrace-copilot.zip" download>Download for Copilot</a></div>
		<div class="lc dashed"><div class="k">Anything else</div><h2 class="h h2">The plain prompt</h2><p>One page you can paste into any assistant, and the rules as a table you can print for the receiving desk.</p><a class="btn" href="/downloads/lottrace-toolpack-all.zip" download>Download everything</a></div>
	</div>
	<div class="lc scroll-x tblwrap"><table style="min-width:820px">
		<thead><tr><th class="t2"><span class="visually-hidden">Capability</span></th><th class="t2">Claude skill</th><th class="t2">ChatGPT pack</th><th class="t2">Copilot agent</th><th class="t2 acc">Lottrace app</th></tr></thead>
		<tbody>
			<tr><td class="t2">Reads the document and quotes the origin sentence</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Rules applied by a script, not by the model</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Checks that the quote really is in the document</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Drafts the request to the supplier</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Remembers lots, suppliers and what was asked</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2">Dock word, order trace, evidence pack, rule-date sweep</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 no">No</td><td class="t2 yes">Yes</td></tr>
			<tr><td class="t2 last">Cost</td><td class="t2 last strong">Free</td><td class="t2 last strong">Free</td><td class="t2 last strong">Free</td><td class="t2 last strong">$3 a lot</td></tr>
		</tbody>
	</table></div>
	<div class="grid3">
		<div class="lc"><b>Also in the pack: where to plug it in</b><p>The seven moments in an order where this check belongs, what to send at each and what comes back. Use it with our tools or build your own.</p></div>
		<div class="lc"><b>What the free tools will not do</b><p>They check one lot and forget it. No record, no team, no audit trail. When you are doing this for every delivery, that is what the app is for. <a href="/pricing">Work out the cost.</a></p></div>
		<div class="lc"><b>Do not paste controlled documents</b><p>These tools run in your own assistant account under its terms. If a document is export-controlled or marked CUI, check your own policy first.</p></div>
	</div>
	<p class="legal mu">Lottrace organizes supplier evidence. It is not a legal determination.</p>
</div>
<style>
	.pg { padding-top: 24px; padding-bottom: 24px; }
	.lede { font-size: 19px; max-width: 66ch; margin: 14px 0 28px; }
	.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr)); gap: 18px; }
	.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; margin-top: 22px; }
	.grid p, .grid3 p { margin: 6px 0 12px; }
	.h2 { font-size: 26px; margin: 6px 0; }
	.how { font-size: 14.5px; color: var(--w-muted); margin: 0 0 14px !important; }
	.lc.dashed { border-style: dashed; }
	.tblwrap { margin-top: 22px; padding: 6px 8px; }
	th.acc { color: var(--w-accent); }
	.last { border-bottom: none; }
	.strong { font-weight: 600; }
	.legal { font-size: 14px; margin-top: 18px; }
</style>
