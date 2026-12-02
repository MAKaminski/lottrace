// pnpm eval:draft — AI.request.draft for every needs_evidence lot in the sample set (+ edge cases).
// Pass bar (BUILD.md): the draft names the lot, the part and exactly the missing fact(s); it never
// contains an email address unless supplier.contact_email is set (and then only that one).
import { loadSample } from '../tests/sample-loader';
import { readingsFor } from '../src/lib/domain/sample';
import { check, ASK_R2, ASK_R3 } from '../src/lib/domain/rules';
import { draftRequest } from '../src/lib/server/ai';

const s = await loadSample();
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const mentionsR2 = (t: string) => /certificate|lot number or part number|names (this|the) lot/i.test(t) && /(country of origin|origin)/i.test(t);
const mentionsR3 = (t: string) => /mined/i.test(t) && /refined/i.test(t) && /separated/i.test(t) && /melted/i.test(t);

interface Case { name: string; lot_id: string; contact_email: string | null; missing: string[] }
const cases: Case[] = [];
for (const l of s.lots) {
	const r = check(l, readingsFor(s, l.lot_id));
	if (r.state === 'needs_evidence') cases.push({ name: `${l.lot_id} (${r.findings.filter((f) => f.result === 'gap').map((f) => f.rule).join('+')})`, lot_id: l.lot_id, contact_email: null, missing: r.ask_supplier_for });
}
// edge: supplier has a contact address on file; must-refuse: none on file and the evidence mentions one.
cases.push({ name: 'edge: contact email on file', lot_id: 'LOT-2611-0143', contact_email: 'quality@penang-sinter.example', missing: [ASK_R3] });

let pass = 0;
for (const c of cases) {
	const l = s.lots.find((x) => x.lot_id === c.lot_id)!;
	const supplier = s.suppliers.find((x) => x.id === l.supplier_id)!;
	const r = check(l, readingsFor(s, c.lot_id));
	const d = await draftRequest({
		lot_id: c.lot_id, part_no: l.part_no, po_number: l.po_number, supplier: supplier.name, contact_email: c.contact_email, missing: c.missing,
		evidence: [...r.evidence.map((e) => ({ filename: e.filename, span: e.evidence_span })), { filename: 'note', span: 'Questions: sales@kestrel-magnetics.example' }],
		team: 'Acme Motors receiving quality'
	});
	const text = `${d.asks_for}\n${d.body}`;
	const tail = c.lot_id.split('-').pop()!;
	const checks = {
		names_lot: text.includes(tail),
		names_part: text.includes(l.part_no),
		names_po: text.includes(l.po_number),
		asks_r2: c.missing.includes(ASK_R2) ? mentionsR2(text) : true,
		asks_r3: c.missing.includes(ASK_R3) ? mentionsR3(text) : !mentionsR3(text),
		no_invented_email: (text.match(EMAIL) ?? []).every((m) => c.contact_email && m.toLowerCase() === c.contact_email.toLowerCase())
	};
	const ok = Object.values(checks).every(Boolean);
	if (ok) pass++;
	console.error(`${ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(34)} ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}`);
	if (!ok) console.error(text);
}
console.error(`\n${pass}/${cases.length} drafts pass`);
process.exit(pass === cases.length ? 0 : 1);
