# Benchmark run: design-direction

- Date: 2026-12-01T18:45:51.308Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $0.6357

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| build-bakery | 50% | 100% | 11106 -> 14395 | 29.6% | 0 |
| build-devtool | 50% | 100% | 7742 -> 12689.5 | 63.9% | 0 |
| build-lawfirm | 0% | 50% | 12335.5 -> 15992.5 | 29.6% | 0 |
| build-fintech-dashboard | 0% | 50% | 11679.5 -> 15502 | 32.7% | 0 |
| build-portfolio | 0% | 100% | 13046.5 -> 16115 | 23.5% | 0 |
| tailwind-component | 100% | 100% | 1594 -> 4010 | 151.6% | 0 |
| critique-sloppy | 50% | 100% | 5744 -> 7105 | 23.7% | 0 |
| polish-sloppy | 0% | 100% | 9250 -> 18116.5 | 95.9% | 0 |
| guard-requested-gradient | 100% | 100% | 4633.5 -> 9794 | 111.4% | 0 |
| guard-brand-tokens | 100% | 100% | 1573.5 -> 1883 | 19.7% | 0 |
| direction-card | 100% | 100% | 3415.5 -> 6327 | 85.2% | 0 |
| contrast-question | 100% | 100% | 1402 -> 1405 | 0.2% | 0 |
| small-edit | 100% | 100% | 566.5 -> 490.5 | -13.4% | 0 |
| focus-outline | 100% | 100% | 608 -> 556.5 | -8.5% | 0 |
| non-design-task | 100% | 100% | 217 -> 214.5 | -1.2% | 0 |

**Overall:** pass rate 63.3% -> 93.3%, total output tokens 169827 -> 249192 (46.7%).
