# Where It Broke v2

| # | Status | Change and files |
| --- | --- | --- |
| 1 | Done | The counterexample sentence, red line and **Breaks** fit on the 360 × 780 first screen after Check. [app.js](app.js), [styles.css](styles.css) |
| 2 | Done | **Edit line N** sits under the reason and takes the next Tab after **Check**. [index.html](index.html), [app.js](app.js), [styles.css](styles.css) |
| 3 | Done | The first break says “Checking stopped here. Edit and check again.” before later **Not checked** rungs. [app.js](app.js) |
| 4 | Done | Samples names both checking modes and loads each equation sample in one click. [index.html](index.html), [app.js](app.js), [styles.css](styles.css) |
| 5 | Done | Working says the whole block is editable, one step per line. [index.html](index.html) |
| 6 | Done | Repairing only line 3 clears the sign-slip break. **Dividing by x** shows the lost solution `x = 0` and leaves the rewrite to the learner. [index.html](index.html), [app.js](app.js), [test/page.test.js](test/page.test.js) |
| 7 | Done | The full third rung fits before Check at 360 × 780. [index.html](index.html), [styles.css](styles.css) |
| 8 | Done | The closest earlier tool, CheckMySteps (justinmath.com, 2019), is described in the past tense with both tools’ feedback described. [index.html](index.html), [README.md](README.md), [CheckMySteps project page](https://www.justinmath.com/checkmysteps/) |
| 9 | Done | Verified cobalt and break colours, AA contrast ratios, keyboard use, 360 px reflow and reduced motion. [styles.css](styles.css), [test/page.test.js](test/page.test.js) |
| 10 | Done | Updated the public descriptions and testing log, synced the offline app and verified the existing MIT licence. [README.md](README.md), [LICENSE](LICENSE), [llms.txt](llms.txt), [API schema](api/first_wrong_line.json), [MCP page](mcp/index.html), [offline.js](offline.js), [TESTING.md](TESTING.md) |

`node --test` reported **28 passed, 0 failed, 0 skipped**, with Chromium enabled. See the [testing log](TESTING.md#v2-page-changes) for the test for each change.
