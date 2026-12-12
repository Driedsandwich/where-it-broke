# Benchmark results

Run from the directory containing this project's package.json.

`node bench/run.js`

Seed 20261212. The 78 hand-written cases comprise 36 wrong derivations, 36 correct derivations, and 6 intentionally unreadable controls.

| Metric | v1 | v2 |
| --- | ---: | ---: |
| First wrong line hit rate | 29/36 (80.56%) | 36/36 (100.00%) |
| False flags on correct derivations | 18/36 (50.00%) | 0/36 (0.00%) |
| Unreadable-input rate across all cases | 6/78 (7.69%) | 6/78 (7.69%) |
| Unreadable on supported input | 0/72 (0.00%) | 0/72 (0.00%) |
| Unreadable controls flagged at expected line | 6/6 (100.00%) | 6/6 (100.00%) |
