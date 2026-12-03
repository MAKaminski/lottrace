#!/usr/bin/env python3
"""Lottrace origin check: fixed rules, no model. Usage: check_lot.py input.json
Input: {"lot": {lot_id, part_no, material_class, delivered_on}, "readings": [reading, ...]}
Prints JSON. Exit 0 = checked, 1 = bad input."""
import json, sys, re

RULESET = "2026-12-03.a"
COVERED = {"CN", "RU", "KP", "IR"}                      # covered nations, 10 U.S.C. 4872(f)
UPSTREAM_CLASSES = {"ndfeb_magnet", "smco_magnet", "tantalum", "tungsten"}   # covered materials, DFARS 252.225-7052
R3_FROM = "2027-01-01"
NOT_PROOF = {"invoice", "packing_list"}
REVIEW_BELOW = 0.80
HEDGE_CAP = 0.75

def norm(s):
    return re.sub(r"\s+", " ", s or "").strip().lower()

def clean(r):
    """Apply the hard rules to one reading. Returns (reading, notes)."""
    r = dict(r); notes = []
    if r.get("kind") in NOT_PROOF:
        if r.get("origin_country"):
            notes.append("origin on an invoice or packing list ignored")
        r["origin_country"] = None; r["reason"] = "not origin proof"
    if r.get("origin_country"):
        span = r.get("evidence_span")
        if not span:
            notes.append("origin without a quote rejected"); r["origin_country"] = None
        elif "document_text" in r and norm(span).strip('"') not in norm(r["document_text"]):
            notes.append("quote not found word for word in the document; origin rejected"); r["origin_country"] = None
    if r.get("hedge_words") and r.get("confidence", 0) > HEDGE_CAP:
        r["confidence"] = HEDGE_CAP; notes.append("hedge words cap confidence at 0.75")
    if r.get("scanned") and r.get("confidence", 0) > HEDGE_CAP:
        r["confidence"] = HEDGE_CAP; notes.append("scanned page: a person must confirm the reading")
    r["usable"] = bool(r.get("origin_country")) and (r.get("confidence", 0) >= REVIEW_BELOW or r.get("confirmed_by_person") is True)
    r["needs_review"] = bool(r.get("origin_country")) and not r["usable"]
    return r, notes

def check(lot, readings):
    notes, rs = [], []
    for r in readings:
        c, n = clean(r); rs.append(c); notes += [f"{c.get('filename', 'document')}: {x}" for x in n]
    stated = [r for r in rs if r.get("origin_country")]          # R1 looks at every stated origin, sure or not
    usable = [r for r in rs if r["usable"]]
    proof = [r for r in usable if r.get("scope") == "lot_specific" and r.get("signed") and r.get("dated")]
    findings, ask = [], []
    bad = sorted({r["origin_country"] for r in stated if r["origin_country"] in COVERED})
    if lot.get("material_class") not in UPSTREAM_CLASSES:     # R1 covers magnets, tantalum and tungsten only
        findings.append({"rule": "R1", "result": "not_applicable", "detail": "applies to magnets, tantalum and tungsten"})
        if bad:
            notes.append(f"stated origin {', '.join(bad)}: not restricted by DFARS 252.225-7052 for this material; check the other clauses in your contract")
    else:
        findings.append({"rule": "R1", "result": "block" if bad else "pass",
                         "detail": f"stated origin {', '.join(bad)} is a covered country" if bad else "no stated origin is a covered country"})
    if proof:
        findings.append({"rule": "R2", "result": "pass", "detail": f"{proof[0].get('filename', 'document')} names the lot or part, signed and dated"})
    else:
        findings.append({"rule": "R2", "result": "gap", "detail": "no signed, dated document that names this lot or part states the origin"})
        ask.append("a signed, dated certificate that names this lot number or part number and states the country of origin")
    r3_on = lot.get("material_class") in UPSTREAM_CLASSES and str(lot.get("delivered_on", "")) >= R3_FROM
    if not r3_on:
        findings.append({"rule": "R3", "result": "not_applicable", "detail": "applies to magnets, tantalum and tungsten delivered on or after 2027-01-01"})
    elif any(r.get("upstream_stated") for r in proof):
        findings.append({"rule": "R3", "result": "pass", "detail": "origin stated back to the mine"})
    else:
        findings.append({"rule": "R3", "result": "gap", "detail": "mined, refined, separated, melted, produced countries not all stated"})
        ask.append("a signed statement naming the countries where the material for this lot was mined, refined, separated, melted and produced")
    grade = "D"
    if any(r.get("scope") == "blanket" for r in stated): grade = "C"
    if proof: grade = "A" if any(r.get("kind") == "mill_cert" for r in proof) else "B"
    results = {f["result"] for f in findings}
    state = "blocked" if "block" in results else "needs_evidence" if "gap" in results else "compliant"
    word = {"blocked": "REJECT", "needs_evidence": "HOLD", "compliant": "RELEASE"}[state]
    return {"lot_id": lot.get("lot_id"), "ruleset": RULESET, "word": word, "state": state, "findings": findings,
            "review": any(r["needs_review"] for r in rs), "evidence_grade": grade, "ask_supplier_for": ask if state == "needs_evidence" else [],
            "evidence": [{"filename": r.get("filename"), "origin_country": r.get("origin_country"), "evidence_span": r.get("evidence_span"), "page": r.get("page")} for r in stated],
            "notes": notes, "disclaimer": "Organizes supplier evidence. Not a legal determination."}

if __name__ == "__main__":
    try:
        data = json.load(open(sys.argv[1])); lot = data["lot"]; readings = data["readings"]
        assert isinstance(readings, list) and lot.get("lot_id")
    except Exception as e:
        print(f"bad input: {e}. Expected {{\"lot\": {{...}}, \"readings\": [...]}}", file=sys.stderr); sys.exit(1)
    print(json.dumps(check(lot, readings), indent=2))
