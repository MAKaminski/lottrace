<script lang="ts">
	import Status from '#lib/components/Status.svelte';
	import Action from '#lib/components/Action.svelte';
	import Empty from '#lib/components/Empty.svelte';
	import { RULE_SOURCE, CLAUSE_URL } from '#lib/domain/clauses';
	let { data } = $props();
	const r = $derived(data.r);
	const rules = $derived(r.rules as any[]);
	let asOf = $state('2027-01-01');
	let result = $state<any>(null);
	const rows: [string, string, string][] = [['compliant', 'Compliant', 'g'], ['needs_evidence', 'Needs evidence', 'a'], ['blocked', 'Blocked', 'r']];
	const cases: [string, string, string][] = [
		['hold-hedged-0142', 'HOLD', 'Blanket letter with hedged wording'],
		['hold-magnet-0143', 'HOLD', 'Magnet certificate that does not state the upstream steps'],
		['reject-magnet-0151', 'REJECT', 'Magnet origin stated as a covered country'],
		['release-wire-0156', 'RELEASE', 'Copper wire with a mill report naming the lot']
	];
	const lotLink = (id: string) => id;
</script>
<svelte:head><title>Rules · Lottrace</title></svelte:head>
<h1 class="h head">Rules <span class="ru">RULES DECIDE, NOT THE MODEL</span> <span class="m mu ver">rule set {r.ruleset}</span></h1>
<div class="row">
	<div class="col main">
		{#each rules as rule (rule.rule_id)}
			<div class="c" class:dashed={rule.status === 'pending'} class:soon={rule.status === 'in_force' && rule.effective_from && rule.effective_from > '2026-12-02'} id={rule.rule_id}>
				<div class="m mu">{rule.rule_id} · {rule.status === 'pending' ? 'pending rulemaking' : rule.effective_from ? `in force from ${rule.effective_from}` : 'in force'} · {#if RULE_SOURCE[rule.rule_id]?.url}<a href={RULE_SOURCE[rule.rule_id].url}>{rule.source_clause}</a>{:else}{rule.source_clause}{/if}</div>
				<b>{rule.summary}</b>
				<div class="m mt">applies to: {rule.applies_to}</div>
				{#if rule.status === 'pending'}
					<p class="mu mt0">Display only, never evaluated.</p>
				{:else if rule.affected.length}
					<p class="mu mt0">Affects {rule.affected.length} {rule.affected.length === 1 ? 'lot' : 'lots'} as of 2027-01-01: {#each rule.affected as id, i}{i ? ', ' : ''}<a href="/lots/{id}">{lotLink(id)}</a>{/each}</p>
				{:else}
					<p class="mu mt0">No lots affected.</p>
				{/if}
			</div>
		{/each}
		{#if !rules.length}<Empty title="No rules loaded">The rule set has not been seeded for this workspace.</Empty>{/if}
		<p class="mu" style="font-size:14px">R1 and R3 are written from the text of DFARS 252.225-7052 and <a href={CLAUSE_URL.usc}>10 U.S.C. 4872</a> and have not yet been reviewed by counsel. Not a legal determination.</p>
		<div class="c dashed"><b>Customer rule packs</b><p class="mu mt0">Add a customer's purchase-order quality clauses as extra checks. Coming next.</p></div>
	</div>
	<div class="col side">
		<div class="c" id="sweep">
			<b>2027 sweep</b>
			<p class="mu mt0">The same {r.sweep.today.total} {r.sweep.today.total === 1 ? 'lot' : 'lots'} under each rule set.</p>
			<table><thead><tr><th class="th"><span class="visually-hidden">Outcome</span></th><th class="th">Today</th><th class="th">From 2027-01-01</th></tr></thead>
				<tbody>
					{#each rows as [k, label, cls]}
						<tr><td class="td st {cls}">● {label}</td><td class="td m">{r.sweep.today.counts[k as 'compliant']}</td><td class="td m">{r.sweep.from.counts[k as 'compliant']}</td></tr>
					{/each}
					<tr><td class="td mu">Total</td><td class="td m">{r.sweep.today.total}</td><td class="td m">{r.sweep.from.total}</td></tr>
				</tbody></table>
			{#if r.changes.length}
				<p class="mt0">{r.changes.length === 1 ? 'One lot changes' : `${r.changes.length} lots change`}:</p>
				<ul class="chg">{#each r.changes as c}<li><a class="m" href="/lots/{c.lot_id}">{c.lot_id}</a> <Status state={c.today} /> → <Status state={c.from} /></li>{/each}</ul>
			{:else}<p class="mt0 mu">No lot changes outcome on 2027-01-01.</p>{/if}
			<hr />
			<form class="sweep" onsubmit={(e) => e.preventDefault()}>
				<label for="asof">Run sweep as of</label>
				<input id="asof" type="date" bind:value={asOf} />
				<Action path="/api/rules/sweep" body={{ as_of: asOf }} label="Run sweep" onDone={(d) => (result = d)} />
			</form>
			{#if result}
				<p class="mt0" aria-live="polite"><span class="m">{result.as_of}</span> · rule set {result.ruleset} · <span class="g">{result.counts.compliant} compliant</span>, <span class="a">{result.counts.needs_evidence} need evidence</span>, <span class="r">{result.counts.blocked} blocked</span> of {result.total}</p>
			{/if}
		</div>
		<div class="c">
			<b>Test cases</b>
			<table class="mt"><tbody>
				{#each cases as [name, word, note]}
					<tr><td class="td"><Status state={word} /></td><td class="td"><span class="m">{name}</span><div class="mu small">{note}</div></td></tr>
				{/each}
			</tbody></table>
			<p class="mu small mt0">Parity with the reference checker (check_lot.py) is verified by src/lib/domain/rules.test.ts.</p>
		</div>
		<p class="mu small">Organizes supplier evidence. Not a legal determination.</p>
	</div>
</div>
<style>
	.head { font-size: 28px; display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; }
	.ver { font-weight: 400; }
	.main { flex: 2 1 520px; }
	.side { flex: 1 1 360px; }
	.soon { border-color: var(--warn); }
	.mt { margin-top: 8px; display: block; }
	.mt0 { margin: 8px 0 0; }
	.small { font-size: 13.5px; }
	.chg { margin: 6px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }
	hr { border: none; border-top: 1px solid var(--line); margin: 14px 0; }
	.sweep { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
	.sweep label { flex: 1 1 100%; }
	table.mt { display: table; }
</style>
