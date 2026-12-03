# 0002 — R1 covers only the materials DFARS 252.225-7052 restricts (2026-12-03)

## Context
Rule set 2026-12-01.a applied R1 (stated origin not CN, RU, KP or IR → else blocked) to every lot.
DFARS 252.225-7052 restricts NdFeB and SmCo magnets, tantalum and tungsten only. A compliance lead
reviewing the demo would see a China-origin bracket marked REJECT and stop trusting every rule
(design-partner red team, objection #1).

## Decision
Rule set 2026-12-03.a (migration 20261203000005):
- R1 applies to ndfeb_magnet, smco_magnet, tantalum, tungsten. Other lots get R1 = not_applicable,
  plus a note when a covered nation is stated ("not restricted by DFARS 252.225-7052 for this material").
- R2 is labelled "Lottrace evidence standard (not a clause)"; logic unchanged.
- R3 unchanged. EO 14415 row updated to describe the signed order; still display only.
- Changed in the skill (check_lot.py, the reference) first, then rules.ts; parity examples regenerated.
- Rule set 2026-12-01.a rows stay in `rule`: findings and activity reference them. repo.rules() reads
  only the current set.
- Copy states that R1 and R3 have not yet been reviewed by counsel.

## Consequences
Sample counts unchanged (4/3/1 as of 2027-01-01): the only blocked lot (0151) is a magnet.
Counsel review of R1–R3 remains open (objection #3).
