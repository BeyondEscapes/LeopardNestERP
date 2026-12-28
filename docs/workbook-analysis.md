# Leopard Nest – workbook structural audit

## Scope

All nine supplied Excel workbooks were scanned read-only. This is a structural audit, not a financial reconciliation. Cached values and formulas were inspected separately. Counts are heuristic; candidate rows may contain multiple account postings, and date flags may include valid cross-month entries. No historical account transaction has been posted.

## Summary

| Metric | Count |
|---|---:|
| Workbooks | 9 |
| Worksheets | 32 |
| Legacy template sheets | 4 |
| Non-empty rows | 5,049 |
| Candidate data rows (heuristic) | 3,616 |
| Date cells not matching sheet month | 248 |
| Text values in date columns | 1,579 |
| Text quantity cells on candidate rows | 1,614 |
| PO candidate items missing a cached total | 1 |
| Formula cells | 633 |

## Workbook breakdown

| Workbook | Sheets | Non-empty rows | Candidate rows | Month conflicts | Text date cells | Formula cells |
|---|---:|---:|---:|---:|---:|---:|
| Approved Beverage Purchase Order  10.04.2026_114930.xlsx | 2 | 18 | 3 | 0 | 0 | 4 |
| Approved Diesal Purchase Order 16.04.2026_070304 (1).xlsx | 2 | 16 | 3 | 0 | 0 | 4 |
| Approved Maintain Purchase oder  2026.03.27 (1).xlsx | 2 | 11 | 2 | 0 | 0 | 1 |
| Approved Purchase Order 24.04.2026 - 30.04.2026 Breakfast_084942 (1).xlsx | 2 | 73 | 57 | 0 | 0 | 40 |
| Diesel Purchase Account (1).xlsx | 5 | 197 | 58 | 24 | 128 | 3 |
| Guest meals Purchase Account (11).xlsx | 5 | 2799 | 2343 | 70 | 512 | 202 |
| Hardware and maintain item purchase account (7).xlsx | 5 | 735 | 398 | 70 | 389 | 120 |
| Master account (13).xlsx | 4 | 636 | 328 | 56 | 430 | 206 |
| Staff Meal Purchase Account (4).xlsx | 5 | 564 | 424 | 28 | 120 | 53 |

## Source-to-system mapping

| Input | Candidate target | Required controls |
|---|---|---|
| Master: receipts and payments | Cash movement ledger | Separate external receipts, opening amounts, direct expenses and inter-account transfers. |
| Guest/staff meals, diesel, hardware/maintenance | Department movements, expense records and stock candidate rows | Identify receipt source, group continued item lines, distinguish unit price from paid total. |
| Approved food, beverage, diesel and maintenance orders | Purchase order review | Map header and line data, confirm actual quantities, supplier, price interpretation and missing totals. Do not post an order as an expense. |
| Prior 2024 Fuel Purchase Order worksheets | Exclude legacy templates | Four copies have stale dates and template headers. |

## Exceptions to resolve before posting

1. **Dates:** Some Excel dates appear day/month swapped relative to their worksheet period. Preserve raw cell date and do not silently resolve. Example: January data with a February date; compare day/month and original evidence.
2. **Formula and totals:** Formulas often produce subtotal or closing balance; they must not be imported as independent expense lines. Cached values can be stale. Some order lines lack a cached price/total.
3. **Quantity:** Mixed units, e.g. 200 L, 1.2 kg, 662 g and 06 Nos. Establish a canonical unit dictionary and preserve the original text. Where the unit is not stated, require review.
4. **Transfers:** Match Master Account payments to department receipts by amount, date and remarks. November receipts can also reference the Guest Meals Account. One logical transfer must become one balanced movement; do not count either side as external income or expense.
5. **Opening/closing balances:** Reconstruct monthly cash flows from verified postings; compare to source closing amounts and explain differences. Do not import each opening balance as fresh income.
6. **Purchase order templates:** Four PO workbooks have a sheet named 09.06.2015 containing newer order information. Derive the intended order date from the actual header, not the worksheet name. Four stale Fuel Purchase Order sheets are flagged.
7. **Identity matching:** Standardise item and supplier names through an approved alias list; keep original names in raw staging.

## Migration acceptance checklist

- Stage each file and retain file hash, sheet and row; confirm the selected worksheet period.
- Review all ambiguous dates, quantities, prices and formula/subtotal flags.
- Match every inter-account transfer to its counterpart; investigate unmatched transfers.
- Reconcile one account and month at a time with receipts, payments and closing balances.
- Obtain signed-off opening balances and approve posting batches.
- Run consolidated reports and compare cash totals without double counting.

## Implementation status

The application includes source workbook metadata, file-upload staging, duplicate file detection and row-level review. The migration does **not** automatically classify, reconcile or commit historical rows. The supplied source workbooks are not included in the distributable project; retain them privately and upload them to your configured application.
