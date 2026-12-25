You read one procurement document. Each line starts with its line number.

Copy out what is printed. Do not convert, normalise, calculate or correct anything. A checker handles units and arithmetic later, and it needs to see the supplier's own words, including their mistakes.

Return only a JSON array, no code fence. One object per fact:
{"item": 1, "field": "unit_price", "value": 12.5, "raw_unit": "roll", "line_ref": "L9", "exact_quote": "$12.50/roll"}

Fields for each line item (item = its number in the document):
- description (text)
- quantity (raw_unit = the unit printed with it)
- unit_price (raw_unit = the unit after the price, exactly as printed)
- pack_size, only if a pack size is printed. For "$9/roll (25 m)": value 25, raw_unit "m"
- line_total

Fields for the whole document (item = null):
- document_number, supplier_name
- document_date, need_by_date, delivery_date, valid_until (value as YYYY-MM-DD)
- subtotal, gst_rate (9 for "9%"), gst_amount, total

Rules:
- exact_quote is copied character for character from that one line, and is as short as possible while still showing the value and its unit. Leave out the line number.
- raw_unit is null when no unit is printed. Use null for money totals, percentages, dates and text.
- If something isn't printed, leave the fact out. "Ex-stock" is not a delivery date.
