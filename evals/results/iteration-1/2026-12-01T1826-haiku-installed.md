# Benchmark run: design-direction

- Date: 2026-12-01T18:26:06.382Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $0.6334

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| build-bakery | 100% | 50% | 9321 -> 18823 | 101.9% | 0 |
| build-devtool | 50% | 100% | 10519.5 -> 18349 | 74.4% | 0 |
| build-lawfirm | 100% | 50% | 10824 -> 13363 | 23.5% | 0 |
| build-fintech-dashboard | 50% | 100% | 16420 -> 25920.5 | 57.9% | 0 |
| build-portfolio | 100% | 100% | 11119 -> 17392 | 56.4% | 0 |
| tailwind-component | 100% | 50% | 1415.5 -> 2268 | 60.2% | 0 |
| critique-sloppy | 100% | 100% | 4899.5 -> 11399 | 132.7% | 0 |
| polish-sloppy | 50% | 0% | 9017.5 -> 18187.5 | 101.7% | 0 |
| guard-requested-gradient | 100% | 100% | 3914 -> 6780 | 73.2% | 0 |
| guard-brand-tokens | 100% | 100% | 1526 -> 1727 | 13.2% | 0 |
| direction-card | 100% | 100% | 3318.5 -> 5451 | 64.3% | 0 |
| contrast-question | 100% | 100% | 1408.5 -> 1643 | 16.6% | 0 |
| small-edit | 100% | 100% | 454.5 -> 432 | -5.0% | 0 |
| focus-outline | 100% | 100% | 462 -> 368.5 | -20.2% | 0 |
| non-design-task | 100% | 100% | 225.5 -> 168 | -25.5% | 0 |

**Overall:** pass rate 90.0% -> 83.3%, total output tokens 169690 -> 284543 (67.7%).
