-- Rule set 2026-12-01.a. Placeholders pending legal review; the skill's check_lot.py is the reference.
insert into rule (rule_id, ruleset_version, source_clause, effective_from, applies_to, status, summary) values
	('R1', '2026-12-01.a', 'DFARS 252.225-7052 (placeholder)', null, 'all lots', 'in_force',
	 'Stated origin is not CN, RU, KP or IR. If it is: blocked.'),
	('R2', '2026-12-01.a', 'DFARS 252.225-7052 (placeholder)', null, 'all lots', 'in_force',
	 'A confirmed, signed and dated document that names this lot or part states the origin, and is not an invoice or packing list. If not: needs evidence.'),
	('R3', '2026-12-01.a', 'DFARS 252.225-7052(b), mine-to-magnet (placeholder)', '2027-01-01',
	 'ndfeb_magnet, smco_magnet, tantalum, tungsten', 'in_force',
	 'Origin stated back to the mine: mined, refined, separated, melted and produced each stated, none in a covered country. If not: needs evidence.'),
	('EO14415', '2026-12-01.a', 'Executive Order 14415 (rulemaking)', null, 'indentured bill of materials', 'pending',
	 'Tracked, not evaluated. Display only.');
