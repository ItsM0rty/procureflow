# ProcureFlow Quote & PO Verifier

A supplier quotes bolts at **$48 a box (50 bolts)**, then bills **$48 for one bolt**. Both documents show 20 × $48 = $960. If you only check the math, you could pay for 1,000 bolts and get 20.

I wanted to see what happens when AI reads those documents. In **4 of 10 saved runs**, asking the model to “use standard units” made it write `BOX` where the invoice said `unit`. It still quoted the right line, so a check that only looked for the quote let the changed unit through. When I asked the model to copy what was printed and had code check the units, it caught the price mismatch in **all 10 saved runs**.

[Try the live demo](https://itsm0rty.github.io/procureflow/). Start w/ **Missing units** and switch between **copies exactly** and **tidies the units**. You can click a number to see where it came from. **Makes one up** uses a quote I added by hand so you can see what gets dropped.

## Where this would fit

ProcureFlow already checks that the purchase order, what arrived and the invoice agree. I'd put this check a step earlier, when the numbers first come off the supplier's documents. That way the buyer can see the unit the supplier actually printed before it gets carried into the rest of the workflow. This is an independent concept w/ made-up suppliers and documents. [ProcureFlow's three-way match](https://www.procureflow.ai/docs/invoices/invoice-match-approval)

## What the demo does

1. The AI copies the value, the unit as printed, and the exact words it read. It includes the line number so the buyer can find it.
2. Code checks that the quote appears on that line and, in strict mode, that it contains the reported value and unit. If the quote fails that check, the fact gets dropped.
3. Code converts units and checks prices, totals, tax and dates across the request for a quote, the supplier's offer and the invoice. If a number is missing, that check stays open as `NOT_RUN`.

The buyer can send a check back to the supplier or accept it w/ a reason. After deciding every open check, they can export the purchase order as JSON. It uses the verified quote and calculates each amount from quantity × unit price.

| Example | What to look for |
| --- | --- |
| Missing units | A box price turns into a price for one bolt. The invoice also has no delivery date. |
| Wrong total | Six items at $142 should add up to $852. The quote says $892 and uses 8% GST. |
| All good | Ten dozen pairs match 120 pairs, and 50 packets match 5,000 pieces. All 14 checks pass. |

## What I tested

The demo replays saved Claude Haiku answers and runs the checks in your browser. The price result comes from one synthetic invoice and one model. The [standard-units prompt](prompts/naive.md) saw all three documents together, and the [copy-as-printed prompt](prompts/strict.md) saw them one at a time. The verifier also checks the reported unit against the quote in the strict setup. Those differences matter when reading the 4/10 and 10/10 results.

In strict run 9, the model dropped a space from a quote. The verifier dropped that fact and the affected check came back `NOT_RUN`. The input is plain text. Scans and PDFs would need text extraction first.

## Run it locally

Use Node.js 22. You can run the demo and tests w/o an API key.

```bash
npm ci
npm run dev
npm test
npm run build
```

`npm run build` exports the site to `out/` when `PAGES_BASE_PATH` is set (the Pages workflow does this). The [saved runs](recordings/) are in the repo, and the tests check that they still match the prompts and documents. `node scripts/record.mts strict 1` records a new answer for that run through the Claude Code CLI. `node scripts/summarise.mts` updates the run counts shown in the demo.
