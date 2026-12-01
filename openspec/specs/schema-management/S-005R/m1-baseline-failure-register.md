# M1-R1 Baseline failure register

I ran the full suite in a clean worktree at the commit before WP-S005R-01 (`fbdca1e2^`). I ran the three tests again at `fbdca1e2` and `acd19a8b`.

| Test | Failure | Root cause | First failing commit | Classification | Owner | Status |
|---|---|---|---|---|---|---|
| `wp-spec4.specificationValidation.test.ts`, protected components | The program diff since the S-004R-WP01 commit lists a protected file | `src/modules/extraction/pages/ExtractionViewerPage.tsx` changed in commit `7197c4b9`, before this work | before `fbdca1e2^` | Known Baseline | unassigned (needs user input) | Open |
| `DocumentWorkspacePage.test.tsx`, error state | "Download Original" link not found | Unchanged by this work. It fails identically before WP-01. I did not find the cause. | before `fbdca1e2^` | Known Baseline | unassigned (needs user input) | Open |
| `wp05-07.featureValidation.test.tsx`, queue to workspace data flow | `getAllByText('Invoice')` finds nothing | WP-01 removed the client guess of "Invoice" from the file name. The queue fixture sent no `documentType`, so the test depended on that guess. | `fbdca1e2` (WP-01) | Regression, now Resolved | n/a | Fixed by adding the server-supplied `documentType: 'Invoice'` to the two queue fixture items. The assertion is unchanged. |

Before WP-01: 2 failures. After this milestone: 2 failures, both Known Baseline.
