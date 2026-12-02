<script lang="ts">
	// Status is never color alone: dot + text label.
	let { state }: { state: string } = $props();
	const MAP: Record<string, [string, string]> = {
		compliant: ['g', 'Compliant'], needs_evidence: ['a', 'Needs evidence'], blocked: ['r', 'Blocked'], packed: ['g', 'Packed'],
		received: ['mu', 'Received'], extracted: ['mu', 'Being checked'],
		RELEASE: ['g', 'RELEASE'], HOLD: ['a', 'HOLD'], REJECT: ['r', 'REJECT'],
		pass: ['g', 'Pass'], gap: ['a', 'Gap'], block: ['r', 'Block'], not_applicable: ['mu', 'Not applicable'],
		draft: ['a', 'Draft, needs your approval'], approved: ['a', 'Approved, not yet sent'], sent: ['mu', 'Sent'], reminded: ['mu', 'Reminded'], answered: ['g', 'Answered'],
		proposed: ['a', 'Needs review'], confirmed: ['g', 'Confirmed'], not_origin: ['mu', 'Not origin proof'], failed: ['r', 'Could not read']
	};
	const v = $derived(MAP[state] ?? ['mu', state]);
</script>
<span class="st {v[0]}">● {v[1]}</span>
