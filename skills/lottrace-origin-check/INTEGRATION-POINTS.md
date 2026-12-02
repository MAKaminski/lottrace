# Where an origin check plugs into a shop

Seven moments in the life of one order. At each, something specific should
happen. Wire as many as you can; the first three do most of the work.

| # | When | Send | Get back | Where it lives in most ERPs |
|---|---|---|---|---|
| 1 | You release a purchase order | po_number, line, part_no, supplier, material_class, need_date | Which lines need origin proof, and the request text to send with the order | PO release / approval event |
| 2 | Supplier paperwork arrives | The PDF, plus PO or lot if known | Reading: origin, quoted sentence, page, confidence | Email inbox, supplier portal, receiving packet scan |
| 3 | Parts reach the dock | lot_id, quantity, received_on | RELEASE, HOLD or REJECT with the reason | Goods receipt / receiving inspection |
| 4 | Stock is issued to a job | lot_id, the job's customer delivery date | The same word under the rules for that date | Material issue / kitting |
| 5 | The supplier answers a request | The reply PDF | Lot re-checked; request closed | Email inbox |
| 6 | You ship to the customer | po_number or sales order | Evidence pack: PDF, JSON, spreadsheet | Shipment / packing list |
| 7 | A rule date arrives | Nothing | Every lot on hand and on order re-checked | Scheduled |

## What makes it work

- Ask for origin proof on the purchase order, not after the parts land. Point 1
  is where three weeks of chasing disappears.
- Decide before the truck arrives. If paperwork came by email (point 2), the
  dock word (point 3) is already known when the box is scanned.
- Hold is a place, not a note. A HOLD lot goes on a quarantine shelf or into a
  quarantine location in the ERP, so it cannot be kitted.
- Check against the delivery date, not today. A magnet lot that passes today
  can fail for a unit delivered in 2027. Point 4 uses the job's date.
- Keep the quote. Every origin on file should carry the sentence it came from
  and the page. That is what a customer or auditor asks for.
- The model reads; fixed rules decide. Nothing a model outputs should set a
  lot's status directly.

## Minimum fields

lot_id, part_no, supplier, material_class, po_number, quantity, received_on,
delivered_on. Templates: `fixtures/templates/` in the Lottrace build pack.

## Three ways to wire it

1. This free skill: one document at a time, on your own machine.
2. The Lottrace API or agent tools (MCP): the same check with a record, a
   review queue, requests, packs and the order trace.
3. Files: export a CSV from the ERP, import it, export statuses back.
