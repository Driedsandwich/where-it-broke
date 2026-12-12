# Notes

## Running the demo and agent tool

- Open `index.html` directly or publish this folder as static files. On a host, the entry point loads the adjacent ES modules. Direct file opening uses the checked-in module sources in `offline.js`, since browsers can block imports of adjacent files. Keep that snapshot in sync if the browser modules change. [MDN guidance on JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- Run `node mcp/server.js` from this folder as a stdio subprocess. It implements the MCP `2025-11-25` protocol for the single `first_wrong_line` tool. Node.js is the only runtime required for the command. The implementation follows the [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), and [tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools).

## Known limits and conventions

- A pass means the sampled checks found no issue. The tool uses real-valued floating-point arithmetic. Sampling and tolerances can miss small differences or roots, and floating-point error can affect the result.
- Expression testing compares finite values where both lines can be evaluated. Changes confined to points where either line is undefined can go unnoticed. Equation search scans from −50 through 50 with a 0.25 grid and local refinement. Equations with both variables are checked along fixed horizontal and vertical slices and at deterministic sample points. Narrow, close, off-slice, and out-of-range changes can be missed. The output gives at most one witness each for gained and lost solutions. The demo shows one witness.
- The parser accepts conventional ASCII notation for its listed operators. It treats implicit multiplication like explicit multiplication, so `x/2y` is parsed as `(x/2)y`. Use parentheses for `x/(2y)`. A power binds more tightly than unary minus, and chained powers associate to the right. The tool treats `0^0` as undefined. Scientific notation, functions, and complex values are outside the supported input. There is a 512-token limit per line.
- Blank lines are skipped and line numbers refer to the original input. The API returns a null issue for empty input or a single valid step. The demo asks for at least two steps.
- The benchmark is developer-authored and was used to tune v2. Accuracy on unseen learner work and human usability are unknown.

## Verification and licences

- The built-in Node.js test suite exercises the core and a real MCP subprocess. See [the delivery report](answer.md) for the site checks. Interoperability with third-party MCP clients remains unverified.
- Node.js built-in modules provide the CLI, test runner, and stdio transport. Node.js core is MIT-licensed, and its distribution includes bundled components covered by their own notices. [Node.js licence and notices](https://github.com/nodejs/node/blob/v26.13.0/LICENSE)
- The environment's Python `jsonschema` library was used for a one-off schema check and is MIT-licensed. It is outside the delivered project's dependencies. [jsonschema licence](https://github.com/python-jsonschema/jsonschema/blob/main/COPYING)
- The algebra examples, test cases, and project code were written for this deliverable. There are no reused visual assets or third-party runtime packages.
