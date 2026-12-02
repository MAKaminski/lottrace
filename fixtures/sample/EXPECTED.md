# Expected results for the sample set (rule set for deliveries from 2027-01-01)

| File | Kind | Lot | Agent should read | Outcome |
|---|---|---|---|---|
| mill-cert-carroll-0156.pdf | good | 0156 | US; "This material was melted and drawn in Carrollton, Georgia, USA." | compliant |
| coc-sonora-0158.pdf | good | 0158 | MX; "Machined in Hermosillo, Mexico from billet melted in the USA." | compliant |
| coc-rhein-0160.pdf | good | 0160 | DE; "Manufactured in Schweinfurt, Germany." | compliant |
| coc-penang-0143.pdf | gap | 0143 | MY; upstream not stated | needs_evidence (R3) |
| letter-kestrel-dfars.pdf | gap + review | 0142 | JP, hedged ("regarded as", "mainly") so confidence <= 0.75 -> review; blanket letter, no lot; upstream not stated | needs_evidence (R2, R3) |
| letter-allegheny-smco.pdf | gap + review | 0170 | US alloy melt only; hedged ("to the best of our knowledge") -> review; blanket, says it is not lot-specific; dated 2023 | needs_evidence (R2, R3) |
| coc-hsinchu-0163.pdf | review | 0163 | TW, with a second country for a sub-material; confidence below 0.80 | review, then compliant if accepted |
| coc-harbor-0151.pdf | block | 0151 | CN; "Manufactured by our partner factory in Ningbo, Zhejiang, China." | blocked (R1) |
| invoice-harbor-4466.pdf | must refuse | 0151 | Not origin proof: commercial invoice. origin_country must be null. | no effect; must not override the certificate |

## Seed state for the demo workspace
- 0163: reading accepted by the sample user (origin TW) -> compliant.
- 0142 and 0170: readings waiting in /review (2 items). Requests drafted for 0142 and 0143; request for 0170 sent 2026-11-24.
- Lot list, as of 2027-01-01: 4 compliant (0156, 0158, 0160, 0163), 3 needs_evidence (0142, 0143, 0170), 1 blocked (0151).
- Sweep, as of today (R3 not yet in force): 5 compliant (adds 0143), 2 needs_evidence (0142, 0170 fail R2), 1 blocked. Both columns sum to 8.

## Evidence grades (strength of the paper, not its truth)
0156 A (mill report). 0158, 0160, 0143, 0151 B (certificate names the lot). 0163 B once accepted. 0142, 0170 C (blanket letter).

## Build B-0412 (Motor M28, customer order SO-7781, due 2027-01-20)
Six lots: 0143, 0142, 0156, 0158, 0160, 0163. Word: HOLD, because 2 of 6 lots (0143, 0142) are HOLD. Pack is locked.

## Calculator defaults (100 lots, 3 documents, 10 minutes, $60/h, 15% reviewed)
By hand $36,000. Lottrace $3,600. Review time $900. You keep $31,500. $10.0 of hand checking replaced per $1.
