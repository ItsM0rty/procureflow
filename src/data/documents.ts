import type { CaseDocs } from "../lib/types.ts";

// Fictional companies and documents, written to look like the quotes and invoices
// that industrial (MRO) suppliers in Singapore send by email.

const unitTrap: CaseDocs = {
  id: "unit-trap",
  label: "Missing units",
  noun: "bolts",
  title: "Bolts quoted by the box, billed by the unit",
  supplier: "Tuasline Fasteners",
  buyer: "Kestrel Marine Engineering",
  docs: {
    rfq: `REQUEST FOR QUOTATION                      RFQ-2026-0418
Kestrel Marine Engineering Pte Ltd
Issued 02 Nov 2026. Quotes close 06 Nov 2026
Need by: 20 Nov 2026

ITEM  DESCRIPTION                          QTY     UOM
1     Hex bolt M12 x 50, SS316             1,000   PCS
2     Thread sealant, anaerobic, 250 ml    6       BTL
3     Flat washer M12, SS316               1,000   PCS

Quote in SGD. Show GST separately.
State the pack size if not sold by piece.`,
    quote: `TUASLINE FASTENERS & SUPPLY PTE LTD
QUOTATION                              TL/Q/26-1107
Date: 05 Nov 2026          Your ref: RFQ-2026-0418
Attn: Purchasing Dept

Tks for your enquiry, pls find our best price:

1) HEX BOLT M12X50 A4-70 F/T
   20 box      $48/box (50 pcs)             $960.00
2) THREAD SEALANT ANAEROBIC 250ML
   6 btl       $62.50/btl                   $375.00
3) WASHER FLAT M12 A4
   10 box      $18/box (100 pcs)            $180.00

                             Sub-total    $1,515.00
                             GST 9%         $136.35
                             TOTAL SGD    $1,651.35

Validity: till 30 Nov 2026
Delivery: ex-stock, subject to prior sale
E. & O. E.`,
    invoice: `TUASLINE FASTENERS & SUPPLY PTE LTD
TAX INVOICE                          TL-INV-26-2093
Date: 18 Nov 2026         Quote ref: TL/Q/26-1107
Bill to: Kestrel Marine Engineering Pte Ltd

No  Description          Qty        Price             Amount
1   Bolt hex M12x50 316  20 units   $48/unit          $960.00
2   Thread sealant 250   6 btl      $62.50/btl        $375.00
3   Washer flat M12 316  10 box     $18/box (100 pcs) $180.00

                             Subtotal     $1,515.00
                             GST @ 9%       $136.35
                             Total due    $1,651.35

Terms: 30 days. Goods sold are not returnable.`,
  },
};

const mathMismatch: CaseDocs = {
  id: "math-gst",
  label: "Wrong total",
  noun: "seals",
  title: "A line total that doesn't multiply, and an old GST rate",
  supplier: "Benoi Bearing & Seal",
  buyer: "Orchard Process Systems",
  docs: {
    rfq: `REQUEST FOR QUOTATION                      RFQ-2026-0423
Orchard Process Systems Pte Ltd
Issued 16 Nov 2026. Quotes close 20 Nov 2026
Need by: 08 Dec 2026

ITEM  DESCRIPTION                          QTY     UOM
1     Deep groove ball bearing 6205-2RS    24      PCS
2     V-belt SPB 2240                      8       PCS
3     Mechanical seal, 35 mm, SiC/SiC      6       PCS

Quote in SGD. Show GST separately.`,
    quote: `Benoi Bearing & Seal Trading
Quotation no: BBS-Q-5521          19/11/2026
To: Orchard Process Systems      RFQ-2026-0423

 #  item                       qty     u/price     amount
 1  Brg 6205-2RS C3            24 pcs  $11.80/pc   $283.20
 2  V belt SPB2240             8 pcs   $34.50/pc   $276.00
 3  Mech seal 35mm SIC/SIC     6 pcs   $142.00/pc  $892.00

                               sub total         $1,451.20
                               GST 8%              $116.10
                               TOTAL             $1,567.30

Can deliver by 04 Dec 2026.
Prices nett. Cash / PayNow / 30 days with approved a/c`,
    invoice: `Benoi Bearing & Seal Trading
TAX INVOICE  BBS-INV-7780          Date: 04 Dec 2026
Orchard Process Systems Pte Ltd    Our quote: BBS-Q-5521

 #  item                       qty     u/price     amount
 1  Brg 6205-2RS C3            24 pcs  $11.80/pc   $283.20
 2  V belt SPB2240             8 pcs   $34.50/pc   $276.00
 3  Mech seal 35mm SIC/SIC     6 pcs   $142.00/pc  $892.00

                               sub total         $1,451.20
                               GST 9%              $130.61
                               TOTAL DUE         $1,581.81

Goods received in good order & condition: ____________`,
  },
};

const cleanPass: CaseDocs = {
  id: "clean-pass",
  label: "All good",
  noun: "pairs of gloves",
  title: "Different units on paper, same order underneath",
  supplier: "Penjuru Safety Supplies",
  buyer: "Halyard Facilities",
  docs: {
    rfq: `REQUEST FOR QUOTATION                      RFQ-2026-0431
Halyard Facilities Pte Ltd
Issued 23 Nov 2026. Quotes close 27 Nov 2026
Need by: 14 Dec 2026

ITEM  DESCRIPTION                          QTY     UOM
1     Cut-resistant glove, level D, L      120     PAIR
2     Cable tie 300 mm, black, UV          5,000   PCS
3     LED work light 50W, IP65             8       PCS

Quote in SGD. Show GST separately.`,
    quote: `PENJURU SAFETY SUPPLIES PTE LTD
Quotation  PSS-26-0904            Date: 26 Nov 2026
Re: RFQ-2026-0431 / Halyard Facilities

 1. Glove cut-resist lvl D size L
      10 doz     @ $54.00/doz (12 pairs)      $540.00
 2. Cable tie 300mm blk UV
      50 pkt     @ $4.20/pkt (100 pcs)        $210.00
 3. LED worklight 50W IP65
      8 pcs      @ $65.00/pc                  $520.00

                              Subtotal      $1,270.00
                              GST 9%          $114.30
                              Total SGD     $1,384.30

Quote valid until 31 Dec 2026
Delivery on 10 Dec 2026 to your store`,
    invoice: `PENJURU SAFETY SUPPLIES PTE LTD
TAX INVOICE  PSS-INV-3318         Date: 10 Dec 2026
Bill to: Halyard Facilities Pte Ltd
Quote: PSS-26-0904

 1. Gloves cut D (L)   120 pairs  $4.50/pair          $540.00
 2. Cable tie 300 blk  50 pkt     $4.20/pkt (100 pcs) $210.00
 3. LED worklight 50W  8 pcs      $65.00/pc           $520.00

                              Subtotal      $1,270.00
                              GST 9%          $114.30
                              Total due     $1,384.30`,
  },
};

export const CASES: CaseDocs[] = [unitTrap, mathMismatch, cleanPass];
