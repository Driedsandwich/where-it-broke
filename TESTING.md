# Testing and iteration

These are automated tests run by the builder. No human user tests were conducted.

1. **v1 and the baseline run.** Implemented the parser and deterministic substitution for expression lines. v1 applied the same value comparison only to the left sides of equations. Ran `node bench/run.js --v1-only` against hand-written cases with the expected first wrong line recorded before running the checker.
2. **What the baseline showed.** The run printed `29/36 (80.56%)` exact hits and `18/36 (50.00%)` false flags. For example, `square-after-isolating` was flagged at line 2 with the expected flag at line 3. `wrong-side-sign` received no flag. Both failures follow from comparing left sides alone.
3. **v2.** Added a proportionality check on the differences between the two sides of each equation. When the residuals diverge, v2 searches numerically for gains or losses in the solutions. It checks definedness at candidate points and looks for holes that can be hidden by proportional residuals.
4. **Rerun.** `node bench/run.js` printed `36/36 (100.00%)` exact hits and `0/36 (0.00%)` false flags for v2. Both versions printed `6/78 (7.69%)` unreadable across the full set and `0/72 (0.00%)` on supported input. The denominator for the full set includes intentionally unreadable controls.

A follow-up probe of the v2 root finder returned `"issue":null` for both `(x - 49.99)^2 = 0` and `(x + 49.99)^2 = 0` followed by `1 = 0`. The closest grid point in each case was an endpoint, so the initial local-minimum search skipped that interval. After adding one-sided search intervals at the endpoints, the same probe returned approximate lost witnesses at `49.99000000000003` and `-49.99000000000003`. The fix is covered by a regression test. The benchmark table stayed the same on the rerun.

[Benchmark table](bench/RESULTS.md) · [JSON results and case-level misses](bench/RESULTS_v1_v2.json)

## v2 page changes

Run `node --test` from the site folder. The browser tests use an installed Chrome or Chromium from your PATH. If it is installed elsewhere, set `CHROME_BIN` to its executable path. The Chromium suite reports a skip if it cannot find a browser on PATH and `CHROME_BIN` is unset. The site itself needs no install or build step.

All 28 tests passed with Node.js v26.13.0 and headless Chromium 156.0.8078.4, with zero failures or skips. This includes 19 core tests, one MCP test, five browser tests, and three static page tests. The browser tests use a local HTTP server and open the page directly from disk. The protected `core/` and `bench/` files matched the input byte for byte.

| # | Page change | Verification |
| --- | --- | --- |
| 1 | Show the short reason, red editor line and **Breaks** together on the first phone screen. | **360 × 780 shows the full third rung before Check and the red line, label and reason after** checks the element bounds at scroll position zero. |
| 2 | Keep **Edit line 3** under the reason and immediately after **Check** in keyboard order. | **Check → Tab → Edit line 3 → correct → Check clears the break** checks visible focus and selection of the flagged line. The phone layout test checks the button is on the first screen. |
| 3 | Show “Checking stopped here. Edit and check again.” next to the edit button. | **Check → Tab → Edit line 3 → correct → Check clears the break** checks the message and the following **Not checked** rung. |
| 4 | State both checking modes near **Samples** and make the equations one click away. | **Dividing by x loads in one click and names x = 0 as the lost solution** checks the one-line caption and opens the sample with one click. |
| 5 | Say that the whole working block is editable, one step per line. | **The Working label describes a fully editable, line-based text area** checks the label and replaces the whole block. |
| 6 | Let the learner repair just line 3 and get **All steps agree**, and show `x = 0` as the lost solution in **Dividing by x**. | **Check → Tab → Edit line 3 → correct → Check clears the break** runs at 1440 px over HTTP and from disk. **Dividing by x loads in one click and names x = 0 as the lost solution** checks the exact feedback and verifies that the working stays as entered. |
| 7 | Keep the third rung fully visible before Check at 360 × 780. | **360 × 780 shows the full third rung before Check and the red line, label and reason after** checks the third rung’s full rectangle. |
| 8 | Describe CheckMySteps in the past tense and credit its own expression and equation counterexamples. | **Prior work and public tool descriptions match the page** checks site and README copy and the project link. The source is quoted below. |
| 9 | Keep the cobalt and break colours, AA contrast, keyboard access, 360 px reflow, motion preferences and sample wording. | **Contrast meets WCAG 2.2 AA for the page palette** checks colour values and ratios. The Chromium focus-order and reflow tests check keyboard focus, width, local resources, and reduced motion. The prior work test checks sample wording policy. |
| 10 | Align README, MIT licence, llms.txt, API description and MCP page. | **Prior work and public tool descriptions match the page** checks the copy and MIT heading. The MCP stdio test confirms the server returns the published schema. **The offline snapshot matches the five local modules** checks browser source parity. |

### Sources for the page review

- Justin Skycak’s project page is dated “May 28, 2019”. Its abstract says “an example input is chosen to demonstrate the discrepancy” and “feedback is generated regarding common misconceptions”. Its Step Checking section describes comparing equation solution sets. The linked application returned HTTP 404 during this review. [Project page](https://www.justinmath.com/checkmysteps/) · [Original application address](https://checkmysteps.herokuapp.com/)
- WCAG 2.2 calls for “a contrast ratio of at least 4.5:1” for ordinary text and “at least 3:1 against adjacent color(s)” for the applicable visual information about controls and states. The contrast test uses those thresholds. [Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum) · [Non-text Contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast)
