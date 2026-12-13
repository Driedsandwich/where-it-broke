# Where It Broke

Find the first step that stops being equal.

## About

Where It Broke checks neighboring lines in a student's algebra working and highlights the first detected break. It shows one counterexample, such as two different expression values at the same input or a solution gained or lost between equations. The explanation and correction are left to the learner.

## Try it

After publishing, open [https://driedsandwich.github.io/where-it-broke/](https://driedsandwich.github.io/where-it-broke/).

Open [index.html](index.html) directly from the downloaded folder. The sign-slip sample is ready to check. Press **Check**, then **Edit line 3** to select the line that breaks. Change the line and check again. Try **Dividing by x** for an equation example. You can edit the whole working block. Put one step on each line. Your working stays in your browser.

For GitHub Pages, publish the contents of this folder from the root of your chosen branch. The included `.nojekyll` lets Pages serve the files as supplied. [GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## How it works

A step should keep the value of an expression or the same set of solutions for an equation. The checker tests expression values at sample points and looks for solutions gained or lost between equations. Checking stops at the first issue. Later steps are marked **Not checked** until you edit the line and check again. A clean check means the checker found no difference at the points it tried.

## How testing shaped it

Version 1 compared only the left sides of equations. Its false flags and missed changes led to the solution checks in version 2.

| Metric | v1 | v2 |
| --- | ---: | ---: |
| First wrong line hit rate | 29/36 (80.56%) | 36/36 (100.00%) |
| False flags on correct derivations | 18/36 (50.00%) | 0/36 (0.00%) |
| Unreadable-input rate across all cases | 6/78 (7.69%) | 6/78 (7.69%) |
| Unreadable on supported input | 0/72 (0.00%) | 0/72 (0.00%) |
| Unreadable controls flagged at expected line | 6/6 (100.00%) | 6/6 (100.00%) |

- Comparing solutions caught first breaks that a left-side comparison missed.
- Equivalent rearrangements passed when both equations kept the same solutions.
- The same parser flagged the same six intentionally unreadable cases.
- All supported cases remained readable after the equation checks changed.
- Every unreadable control was still flagged on its expected line.

These are automated tests run by the builder. No user study was part of the benchmark. [Testing log and page test instructions](TESTING.md)

## For AI agents

- [llms.txt](llms.txt) describes when to call the checker and how to present the result.
- [API JSON Schema](api/first_wrong_line.json) defines the input and the possible results.
- The [MCP folder](mcp/) contains the local stdio server. Launch it with `node mcp/server.js` from the project folder.

## Prior work

The closest earlier tool was CheckMySteps (justinmath.com, 2019). It was a tool that compared algebra steps, produced counterexamples for expressions and equations, and suggested possible rule mistakes. Where It Broke shows only one counterexample at the first break, including a gained or lost solution when it detects one. The explanation and correction are left to the learner. [CheckMySteps project page](https://www.justinmath.com/checkmysteps/)

## Credits

Built by a solo student entrant. AI coding agents (OpenAI Codex) wrote the code and screen mock-ups under the entrant's direction. Claude Code (Anthropic) coordinated the agents, re-ran and reviewed the tests and screenshots, and recorded the demo video.

The browser demo has no third-party libraries. Node.js built-ins (MIT, with separate bundled notices) power the tests and MCP server. Python’s `jsonschema` (MIT) was used for a one-off schema check. [Licence and verification notes](NOTES.md)

## License

[MIT](LICENSE). Copyright (c) 2026 Driedsandwich.
