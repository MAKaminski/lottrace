-- Rule set 2026-12-03.a. R1 now covers only the materials DFARS 252.225-7052 restricts
-- (NdFeB and SmCo magnets, tantalum, tungsten); R2 is labelled as the Lottrace evidence standard.
-- Rule set 2026-12-01.a stays in the table: findings and activity rows already reference it.
insert into rule (rule_id, ruleset_version, source_clause, effective_from, applies_to, status, summary) values
	('R1', '2026-12-03.a', 'DFARS 252.225-7052(b); covered nations per 10 U.S.C. 4872', null,
	 'ndfeb_magnet, smco_magnet, tantalum, tungsten', 'in_force',
	 'Stated origin of a magnet, tantalum or tungsten lot is not CN, RU, KP or IR. If it is: blocked. Other materials are not restricted by this clause.'),
	('R2', '2026-12-03.a', 'Lottrace evidence standard (not a clause)', null, 'all lots', 'in_force',
	 'A confirmed, signed and dated document that names this lot or part states the origin, and is not an invoice or packing list. If not: needs evidence.'),
	('R3', '2026-12-03.a', 'DFARS 252.225-7052(b), mining, refining and separation added from 2027-01-01', '2027-01-01',
	 'ndfeb_magnet, smco_magnet, tantalum, tungsten', 'in_force',
	 'Origin stated back to the mine: mined, refined, separated, melted and produced each stated, none in a covered country. If not: needs evidence.'),
	('EO14415', '2026-12-03.a', 'Executive Order 14415 (signed 2026-07-20)', null, 'indentured bill of materials', 'pending',
	 'Contractors at every tier to submit a bill of materials traced to raw material; waivers for covered materials stop from 2027-01-01. Tracked, not evaluated.')
on conflict (rule_id, ruleset_version) do nothing;
