---
name: lottrace-origin-check
description: Check whether a supplier document proves where a lot of parts or material came from, for US defense sourcing rules (DFARS 252.225-7052 and related). Use when someone shares a certificate of conformance, mill test report, supplier letter, declaration or invoice and asks "is this lot OK", "does this prove origin", "can I use this on a defense order", or "what do I ask the supplier for".
---

# Lottrace origin check (free)

Reads one supplier document, pulls out the origin statement with an exact quote,
and applies three fixed rules to say RELEASE, HOLD or REJECT for one lot.

You (the model) do the reading. The script does the deciding. Never decide the
outcome yourself: fill in the reading, run `check_lot.py`, report what it prints.

This is the same method the Lottrace app uses. It organizes supplier evidence.
It is not a legal determination; the rule set is a starting point that the
user's own counsel or contracts lead should confirm.

## Step 1. Get the facts about the lot

Ask for anything missing. Do not guess.

- `lot_id` and `part_no` as written on the purchase order
- `material_class`: one of `ndfeb_magnet`, `smco_magnet`, `tantalum`, `tungsten`, or `other`
- `delivered_on`: the date the finished goods are due to the customer (YYYY-MM-DD).
  This picks the rule set. If unknown, use today and say so.

## Step 2. Read the document and write a reading

Extract the text of every page (use a PDF tool; for a scan, read the image).
Then write one JSON reading per document, following `reading.schema.json`.

Rules for the reading. These matter more than anything else here:

1. **Quote or nothing.** `origin_country` may be set only if you can copy the
   sentence that states it, word for word, into `evidence_span`. If you cannot
   quote it, `origin_country` is null.
2. **Never infer.** A supplier's address, a phone prefix, a brand name or a
   "Made in" you remember from elsewhere is not an origin statement.
3. **Invoices and packing lists never count.** Set `kind` to `invoice` or
   `packing_list`, `origin_country` to null and `reason` to "not origin proof".
   Customs country of origin is not where metal was melted or mined.
4. **Scope.** `lot_specific` only if the document names this lot number or this
   part number. A letter about "our products" is `blanket`.
5. **Upstream.** `upstream_stated` is true only if the document names the
   country for each of: mined, refined, separated, melted, produced (those that
   apply to the material), in so many words. "Sintered in X" alone is false.
6. **Hedge words.** List any of: considered, regarded as, believed, to the best
   of our knowledge, mainly, typically, generally, may, should, expected,
   intended. One hedge word caps `confidence` at 0.75.
7. **Two countries in the same passage** (for example a sub-material from a
   second country) also caps `confidence` at 0.75. Say why in `reason`.
8. **Scans.** If a page has no selectable text and you read it as an image, set
   `scanned` to true. The script then requires a person to confirm.
9. **Signed and dated.** `signed` is true if a named role or person signs.
   `dated` is the document date, or null.

Include `document_text` (the full extracted text) in the reading so the script
can verify the quote really appears in the document.

## Step 3. Run the check

```
python3 check_lot.py input.json
```

`input.json` is `{"lot": {...}, "readings": [...]}`. See `examples/`.
The script exits 0 and prints JSON: a `word` (RELEASE, HOLD, REJECT), the state
(`compliant`, `needs_evidence`, `blocked`), one finding per rule, and what to
ask the supplier for, and an `evidence_grade` (A mill report tied to the lot,
B certificate naming the lot, C blanket letter, D nothing). If it prints `"review": true`, tell the user a person
must confirm the reading first, and show them the quote.

## Step 4. Tell the user

Lead with the word. Then the quote and page it rests on. Then each rule and its
result in one line. If the result is HOLD, draft a short request to the supplier
that asks only for the missing fact and names the lot and purchase order. Never
invent an email address. Do not send anything.

## The rules (rule set 2026-12-03.a)

| Rule | Applies | Check | If it fails |
|---|---|---|---|
| R1 | Magnets (NdFeB, SmCo), tantalum, tungsten | Stated origin is not CN, RU, KP or IR (DFARS 252.225-7052) | REJECT |
| R2 | Every lot (Lottrace evidence standard) | A signed, dated document that names this lot or part states the origin, and is not an invoice or packing list | HOLD |
| R3 | Magnets, tantalum, tungsten delivered on or after 2027-01-01 | Origin is stated back to the mine: mined, refined, separated, melted, produced | HOLD |

R1 and R3 are written from the text of DFARS 252.225-7052 and 10 U.S.C. 4872 and
have not yet been reviewed by counsel. R2 is Lottrace's evidence standard, not a
clause. Other materials are not restricted by this clause; check the other
clauses in your contract. Executive Order 14415 (bill of materials traced to raw
material) is tracked, not enforced.

A grade says how strong the paper is. It does not say the paper is true.

## Where this plugs into a shop

See `INTEGRATION-POINTS.md`: the seven moments in an order's life where this
check belongs, what data to send at each, and what comes back.

## What this skill does not do

It checks one lot at a time and remembers nothing. It keeps no record across
lots or suppliers, has no review queue, no audit log, no dock screen, no order
trace, no evidence pack and no re-check when a rule date arrives. If you need
those, that is the Lottrace app: [APP URL]. Lottrace is based in Atlanta, Georgia.
