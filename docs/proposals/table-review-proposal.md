# Table Fields: Gap Analysis and Review Experience Proposal

Scope: table-type fields from schema definition through extraction, matching, review, validation and export.
Status: proposal. No production code was changed. The static prototype is [review-page-prototype.html](review-page-prototype.html).

Code reviewed (server): `Extraction/LayoutTableReader.cs`, `Extraction/SchemaFieldMatcher.cs`, `Reviews/Workspace/ReviewFieldStructure.cs`, `Reviews/Workspace/BestValue.cs`, `SchemaPackages/ValidationRuleEngine.cs`, `Reviews/Creation/ReviewReasonEvaluator.cs`, `Exports/StructuredPayload.cs`.
Code reviewed (client): `review-workspace/components/StructuredReviewForm.tsx`, `review-workspace/services/reviewFormModel.ts`, `schema-management/workspace/components/AddFieldDialog.tsx`.

## 0. What already works

The server already places flat extracted fields on the schema. A table is a `FieldDataType.Table` whose children are columns. Placement gives each cell a `SchemaPath` and a 1-based `RowIndex`. Validation rules run per row and report the failing cell. `columnSum` compares a column total with a total field. Export builds an array of row objects. The review form model (`reviewFormModel.ts`) already groups cells into rows. The gaps below are about what is missing around that base. The main problem is that the review pane throws the row structure away at the last step.

## 1. Gap analysis: table vs flat fields

| # | Area | Existing behavior | Problem | Impact | Proposed solution |
|---|------|-------------------|---------|--------|-------------------|
| 1 | Schema configuration | A table has columns with name, type, required and hints. Column hints are used as aliases. The table itself has no settings. | No table-level settings: no minimum or maximum rows, no "table required", no unique key column, no total/footing link. Column alias entry is the same free-text hints box as flat fields. No per-column confidence threshold in the dialog (the model has `confidenceThreshold`). Header text and column order cannot be set. | Rules that finance users expect (Qty x Price = Total, no duplicate line numbers) need a separate validation rule that is hard to find. | Add a "Table settings" panel: min/max rows, required, key column, row-total formula, and per-column aliases and thresholds. Store them on `FieldDefinition` as optional table options. |
| 2 | Extraction matching | `LayoutTableReader` finds a header row only when a row has 3 or more cells and all have letters. Rows with a different cell count than the header are skipped. `SchemaFieldMatcher` matches headers to columns by name, then hints. A header that matches several columns equally is dropped. | Rows with merged or missing cells vanish silently. Two-column tables (Item, Amount) are read as key/value pairs, not as a table. Multi-line header cells are joined by space only. Subtotal, total and tax rows inside a grid become line items. Tables that continue across pages are separate grids. | Lost or wrong line items with no warning. Totals double-counted in `columnSum`. | Align rows by column position, not by count. Detect footer rows (Subtotal, Total, Tax). Merge continuation tables when headers repeat or match. Record a per-table extraction report (rows read, rows skipped and why). |
| 3 | Header and column matching | Header-to-column match is exact on a normalized key plus 12 fixed abbreviations. The best schema table is chosen by count of uniquely matched headers. | No fuzzy or token matching ("Unit Price" vs "Price"). No per-schema abbreviation list. No match score shown. Missing and extra columns are not reported. Two headers can map to one column. | Valid documents with slightly different headers produce an empty table. | Add a three-step matcher: exact, alias, fuzzy (token overlap, edit distance) with a score. Enforce one header per column. Return a column mapping result (matched, missing, extra, ambiguous). |
| 4 | Confidence scoring | Each cell has its own confidence: engine score times label match quality, times 0.7 if the value does not read as the column type. | There is no row or table confidence. Header match quality is applied to every cell the same way, so a good cell under a weak header looks weak and a bad cell under a perfect header is not penalized. The "overall confidence" is over all fields, so a 200-cell table drowns out 10 header fields. Review reasons use per-field thresholds only. | A table with one bad row looks fine overall. A large clean table hides a bad header field. Reviewers cannot sort by risk. | Calculate cell, row, column and table confidence separately (section 5). Count a table as one unit in document confidence. |
| 5 | Validation | Rules run per cell (required, regex, range, type, minimum confidence) and `columnSum`. A missing required column cell is reported only for rows that exist. A table with zero rows raises nothing. | No row-level rules (Qty x Price = Total), no row count rules, no duplicate-row rule, no empty-row check, no "required table" check. `RequiredWithoutRows` skips tables on purpose, so a required table with no rows passes. | Missing line items are the most costly extraction error and are not caught. | Add table rules (section 4): row count, required table, row formula, unique key, empty row, column completeness. Show results per cell, per row and per table. |
| 6 | Review pane UX | Table cells are shown as flat cards, one per cell, labeled "Line Items · Row 2 · Amount". There is no grid. | Row and column relations are not visible. Ten rows of four columns is 40 cards. Comparing a column (all amounts) is impossible. No keyboard grid navigation. | Reviews of tables are slow and error-prone. This is the main usability complaint. | Grid review component (section 3 and the prototype). |
| 7 | User corrections | A user can edit the value of an existing cell. Source comment in `ReviewFieldStructure` says rows cannot be added in review. | Cannot add, delete, split, merge or reorder rows. Cannot fix a shifted column. Cannot mark a row as "not a line item" (for example a subtotal). Cannot re-draw a cell region. | If extraction drops or invents a row, the user cannot fix it. The document must be rejected or exported wrong. | Row operations: add, delete, exclude, duplicate, move. Column operations: remap a column to another header. All logged in the audit trail. |
| 8 | Export mapping | `StructuredPayload` exports a JSON array of row objects, XML `Row` elements, and CSV with indexed paths in one wide row. `PayloadBuilder` maps a table whole. Every schema field is present. | No column-level mapping to a destination. CSV is one record with `LineItems[2].Amount` headers, which is wide and unusable for line-item exports. No row export option (one record per row). No flag for excluded rows. Cell values are exported as strings only. | Destination systems (ERP, spreadsheets) need one record per line. Users build custom transforms. | Add export modes: nested (today), one record per row with parent fields repeated, and a separate table file. Support column mapping and typed values. Skip excluded rows. |
| 9 | Data model | The flat field list is the only stored shape. Rows exist only as a number in the field name ("Amount (2)") that is parsed back out on every read. | Placement is recomputed from names each time. Rename or ambiguous names produce unplaced fields (shown in "other fields"). Row identity is unstable if extraction order changes. | Corrections and audit entries can attach to the wrong row after reprocessing. | Store row id and column id on each extracted field. Keep the name parser only as a fallback for old data. |

## 2. End-to-end table matching analysis

| Step | Today | Missing or inconsistent | Proposal |
|------|-------|-------------------------|----------|
| Schema definition | Table with typed columns | See gap 1. No header text, no table options | Table options and per-column aliases |
| Document extraction | Syncfusion layout tables become fields through `LayoutTableReader` | Row shape loss, footer rows, split tables, no extraction report | Position-based row alignment, footer detection, continuation merge |
| Field matching | `SchemaFieldMatcher` for labels | Tables share one pipeline with flat labels. Table choice is by count of matched headers only | Separate table matcher with a column mapping result |
| Table matching | Best schema table per grid | No score threshold. Weak match still fills columns. No handling when two schema tables fit | Minimum table match score (for example 0.5 of required columns) and a visible "table matched at 82%" |
| Header matching | Exact + 12 abbreviations | No fuzzy, no multi-line or two-level headers, no header-less tables | Fuzzy score, per-schema aliases, optional position fallback |
| Column alias matching | Hints split at commas | Hints are checked only when no name matches. Hint matches get a fixed 0.80-0.90 | Alias list per column with its own weight |
| Missing column handling | Silent. Column has no cells | Not reported. Required column missing gives no error unless rows exist | Table report "Column Tax missing (required)". Block approve until resolved or waived |
| Extra column handling | Header does not match, cells are dropped | User never sees dropped columns | Show unmapped columns in the grid as grey columns the user can map or ignore |
| Row confidence | None | See gap 4 | Row confidence = weighted minimum of cells |
| Cell confidence | Per cell | Not affected by neighbors, no type check beyond parse | Add type, format and row-formula checks to the cell score |
| Empty row detection | Rows with different cell count are skipped. Empty cells are skipped at read time | A fully empty or whitespace row is not distinguished from a missing row. A row with only one filled cell is kept | Flag rows where fewer than N columns are filled. Offer "delete empty rows" |
| Required column validation | Per existing row | Not checked when no rows exist | Check at table level and row level |
| Review pane | Flat cards | See gap 6 | Grid |
| User corrections | Cell value only | See gap 7 | Row and column operations |
| Export | Nested or flat | See gap 8 | Row-per-record mode |

## 3. Review pane UX proposal

Pattern taken from ABBYY Vantage (table in the data form with a click-to-highlight link to the page), Rossum (grid with a per-cell confidence tint and keyboard navigation), UiPath Document Understanding (validation station table with row operations) and Azure Document Intelligence Studio (table overlay on the page).

Existing:

```text
Invoice Items · Row 1 · Item Name   [ Laptop ]
Invoice Items · Row 1 · Qty         [ 2 ]
Invoice Items · Row 1 · Price       [ 500 ]
Invoice Items · Row 1 · Total       [ 1000 ]
Invoice Items · Row 2 · Item Name   [ Mouse ]
...
```

Proposed:

```text
Invoice Items                     3 rows · 2 need review · confidence 78%
+--------------------------------------------------------------+
| # | Item Name | Qty | Price | Total |                        |
|---+-----------+-----+-------+-------+------------------------|
| 1 | Laptop    |  2  |  500  | 1000  |  OK                    |
| 2 | Mouse     |  3  |   50  |  150  |  OK                    |
+--------------------------------------------------------------+
```

Behaviors:

1. **One grid per table field.** Header from the schema display names. Required columns marked. Sticky header and row number column.
2. **Cell state by color and icon, not color alone.** High confidence is plain. Low confidence is amber with a dot. Validation error is red with a message. Edited by user is blue. Each state has an icon and a tooltip so it is readable without color.
3. **Row status column.** Shows OK, Review (low confidence cells) or Error. Row filter: All, Needs review, Errors.
4. **Click a cell** to select it. The page viewer scrolls to and highlights the cell region. Selecting a region on the page selects the cell. Inspector shows value, confidence, source label and rule messages.
5. **Keyboard.** Arrow keys move, Enter edits, Tab moves right, Esc cancels, Ctrl+Enter accepts, N jumps to next cell that needs review.
6. **Row actions.** Add row, delete row, exclude row (for example a subtotal), duplicate. Undo for all.
7. **Column mapping strip.** Above the grid, a chip per document header showing how it was mapped ("Unit Price" to Price, 96%). Unmapped headers can be mapped or ignored.
8. **Footing.** A footer row shows the column sum and compares it with the invoice total field, with the difference.
9. **Large tables.** Row virtualization (render only visible rows), sticky header, row filter defaults to "Needs review" above 50 rows, column pinning, and a "Expand" full-screen mode. Bulk actions: accept all high-confidence rows.
10. **Accessibility.** ARIA `grid` role, `aria-invalid` and `aria-describedby` on cells with errors, visible focus, no color-only state.
11. **Flat field list stays** for non-table fields. Tables appear as one collapsible section each.

Implementation outline (client): replace the table branch in `StructuredReviewForm.tsx` with a `TableReviewGrid` component fed by the existing `FormNode` of kind `table` (rows and columns are already built in `reviewFormModel.ts`). Use the Syncfusion Grid already in the app (`syncfusion.tsx`) with a custom cell template, or a light virtualized table if row editing needs finer control. No API change is needed for the first release.

## 4. Table validation design

Three levels. Each issue keeps the existing shape (`SchemaPath`, `RowIndex`) and adds `ColumnPath` and a `Scope` of `cell`, `row` or `table`.

| Level | Rule | Parameters | Example message |
|-------|------|------------|-----------------|
| Cell | required, type, regex, range, minimumConfidence (exist today) | existing | "Qty must be a number" |
| Row | `rowFormula` | expression over columns, tolerance | "Row 2: Qty x Price = 150 but Total is 140" |
| Row | `emptyRow` | minimum filled cells (default 2) | "Row 4 has only 1 value; delete it?" |
| Row | `requiredColumns` | columns that must be filled together | "Row 3 has Qty but no Item Name" |
| Table | `minRows`, `maxRows` | numbers | "Invoice Items needs at least 1 row" |
| Table | `requiredTable` | none | "Invoice Items was not found" |
| Table | `uniqueKey` | column list | "Item No 1001 appears on rows 2 and 5" |
| Table | `columnSum` (exists) | column, total field, tolerance | "Total column adds up to 1150, invoice total is 1160" |
| Table | `columnMapping` | required columns | "Required column Tax was not found in the document" |

Rules:

1. Excluded rows are skipped by every rule and by export.
2. Row rules run after cell rules. A row formula is skipped when an input cell already has a type error, so one mistake gives one message.
3. Table-level rules appear in the table header and in the global error list. Row and cell rules appear in the grid. All are clickable and select the cell.
4. Severity is Error (blocks approve) or Warning (needs acknowledgment), configured per rule in the schema package, as today.
5. Server remains the authority. The client runs the same rule set on edit for instant feedback, using the existing client validation contract (`ClientValidationContract.cs`).
6. `RequiredWithoutRows` is changed so a required table with zero rows is reported (gap 5).

## 5. Confidence calculation design

Current cell formula (kept): `cell = engine x matchQuality x (0.7 if value does not read as column type)`, rounded to 2 places.

Proposed additions:

1. **Cell.** Use the cell's own extraction confidence. Replace the header match quality multiplier with a column-level factor (below) so the header is penalized once, not in every cell. Keep the 0.7 type penalty. Add 0.85 when a row formula fails and the cell is one of its inputs.
2. **Column.** `columnConfidence = headerMatchQuality x mappingFactor`. `mappingFactor` is 1.0 for exact, 0.95 for alias, 0.85 for fuzzy.
3. **Row.** `row = min(cell) x 0.6 + mean(cell) x 0.4`, then multiplied by 0.8 if fewer cells are filled than required columns, and by 0.9 if the row is flagged as probably a footer. Using the minimum keeps one bad cell visible. The 0.6/0.4 weights are a starting point to tune on real documents.
4. **Table.** `table = mean(row) x tableMatchScore`, where `tableMatchScore` is the share of required columns found (and 0 when none). Pages merged from a continuation use the lowest page score.
5. **Document.** Count each table as one field with the table confidence, not as N cells. Header fields keep their own weight. This stops large tables from hiding weak header fields and the reverse.
6. **Thresholds.** Today each field has a threshold, falling back to a global one. Add: row threshold and table threshold with the same fallback. A row below its threshold raises `LowConfidence` for the row, not for every cell.
7. **Review reasons.** Keep `LowConfidence` and `Missing`. Add `TableStructure` (missing required column, row count outside limits) so a queue can filter for it.
8. **Display.** Show the number and a band (High 0.90 and above, Medium 0.70 to 0.89, Low below 0.70) as text plus color. Bands use the existing field thresholds when set.
9. **Audit.** When a user edits a cell, the cell confidence is set to 1.0 with source "user", and row and table values are recalculated. The old value and score stay in the audit trail.

Worked example (prototype data): Row 2 cells 0.97, 0.99, 0.62, 0.88. Min 0.62, mean 0.865. Row = 0.62 x 0.6 + 0.865 x 0.4 = 0.72 (Medium, shown as needs review).

## 6. Suggested delivery order

1. Review grid in the client using existing data (no server change). Biggest benefit, lowest risk.
2. Row operations (add, delete, exclude) with a stored row id on extracted fields.
3. Row and table confidence, and table validation rules.
4. Matching improvements (fuzzy headers, footer detection, extraction report).
5. Schema table settings and export modes.

Each step is a separate task under the repository's task rules. Steps 2 to 5 change contracts (API, persistence, export) and need review before work starts.

## 7. Open questions

1. Should excluded rows be exported with a flag or removed?
2. Is one-record-per-row CSV the first export mode destinations need?
3. Are the proposed row confidence weights acceptable, or is there a customer-specific target?
4. Should reviewers be allowed to add rows when the document has no detected table?

## Addendum: table inside the Extraction Fields pane

[review-page-prototype.html](review-page-prototype.html) reuses the real review workspace (shell, header, Review Progress, field cards, filters, Rule errors). The table is **one card in the Extraction Fields list**, not a separate area.

- The card shows a compact grid: `#`, Item Name, Qty, Price, Total, and two row buttons (validate, delete).
- The pane keeps its width. A table with many columns scrolls sideways inside its own box. The row number and row status columns stay pinned while the other columns scroll.
- Options kept simple: edit a cell, validate a row, delete a row, add a row, Validate all, and an "All rows / Needs review" filter.
- A colour stripe on each row shows its state (green valid, orange needs review, red error). Low-confidence cells are tinted. Hover shows the confidence.
- Clicking a cell highlights it on the document.
- Rules shown: required Item Name, numeric Quantity, Qty x Price = Total per row, and the table total = Subtotal field. Errors appear in the existing Rule errors list and block Approve.
- Table confidence is the lowest row confidence (row = 0.6 x lowest cell + 0.4 x average).
- Clean, high-confidence rows are treated as validated automatically; the rest need a click on the tick.

## Gap status (after the first implementation)

| # | Gap | Status |
|---|-----|--------|
| 6 | Review pane shows one card per cell | Done in the client: `TableReviewGrid` renders one grid per table, with sideways scroll, pinned row number and row status, row filter, per-row Validate, cell tint by state |
| - | Document view | Done: cells of one table share an annotation colour; selecting a cell selects its box on the page; the grid row is highlighted |
| 4 | Row and table confidence | Row state (OK, Review, Error) is shown in the grid from cell status and rule errors. Row and table confidence numbers are not stored: server work |
| 5 | Table rules (required table with zero rows, row formula, row count, unique key) | Not started: server work in `ValidationRuleEngine` and `ReviewFieldStructure.RequiredWithoutRows` |
| 7 | Add, delete, exclude row | Not started: needs a save-draft contract for rows (server and client) |
| 2, 3 | Footer rows, skipped rows, fuzzy headers, continued tables | Not started: server work in `LayoutTableReader` and `SchemaFieldMatcher` |
| 1, 8, 9 | Table settings, row-per-record export, row ids | Not started: schema model, export and storage changes |

The server work was not started because the server cannot be built or tested in this environment (no .NET SDK).
