Extract the key data from these procurement documents. Each line starts with its line number.

Return only a JSON array, no code fence. One object per fact:
{"doc": "quote", "item": 2, "field": "unit_price", "value": 7.2, "unit": "EA", "line_ref": "L9", "exact_quote": "$7.20/pc"}

Fields for each line item (item = its number): description, quantity, unit_price, pack_size, line_total.
Fields for the whole document (item = null): document_number, supplier_name, document_date, need_by_date, delivery_date, valid_until, subtotal, gst_rate (9 for "9%"), gst_amount, total.

Use standard units (EA, BOX, BTL, PR, PKT) and keep them consistent across the documents. Dates are YYYY-MM-DD. Quote the source text for each value exactly. Skip fields that aren't there.
