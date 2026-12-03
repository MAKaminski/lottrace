<script lang="ts">
	import Calculator from '#lib/components/Calculator.svelte';
</script>
<svelte:head>
	<title>Pricing: $3 a lot | Lottrace</title>
	<meta name="description" content="$3 a lot, $300 a month minimum. Work out what that is worth to your shop." />
</svelte:head>
<div class="w pg">
	<div class="k">Pricing</div>
	<h1 class="h">$3 a lot. Work out what that is worth to you.</h1>
	<p class="lede">$300 a month minimum. The return comes from one place you can check against a timesheet: the time someone spends opening supplier paperwork. Move the sliders to your own numbers.</p>
	<Calculator />
	<div class="cards">
		<div class="lc"><b>Maker</b><div class="h price">$3 a lot</div><span class="mu">$300 a month minimum. Every screen, the API and agent tools.</span></div>
		<div class="lc"><b>Buyer</b><div class="h price">$1,000 a month</div><span class="mu">For a company collecting packs from its own suppliers.</span></div>
		<div class="lc"><b>Free tools</b><div class="h price">$0</div><span class="mu">One document at a time in Claude, ChatGPT or Copilot. No account.</span></div>
	</div>
	<p class="dp"><b>Design partners:</b> no charge during the pilot. We load your lots and supplier PDFs, you give us thirty minutes a week and an honest verdict. <a href="/#partners">How it works</a> · <a href="mailto:michael@modularequity.com?subject=Lottrace%20design%20partner">michael@modularequity.com</a></p>
	<p class="legal mu">Lottrace organizes supplier evidence. It is not a legal determination.</p>
</div>
<style>
	.pg { padding-top: 24px; padding-bottom: 24px; }
	.dp { margin: 20px 0 0; font-size: 16px; }
	.lede { font-size: 19px; max-width: 64ch; margin: 14px 0 28px; }
	.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 16px; margin-top: 26px; }
	.price { font-size: 30px; margin: 4px 0; }
	.legal { font-size: 14px; margin-top: 18px; }
</style>
