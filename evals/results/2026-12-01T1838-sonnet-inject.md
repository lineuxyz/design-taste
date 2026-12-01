# Benchmark run: design-direction

- Date: 2026-12-01T18:38:04.301Z
- Model: `sonnet` (judge: `haiku`)
- Mode: `inject`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $2.8860

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| build-devtool | 100% | 100% | 6121 -> 16238.5 | 165.3% | 0 |
| build-lawfirm | 100% | 100% | 6102 -> 13745 | 125.3% | 0 |
| critique-sloppy | 100% | 100% | 2891 -> 5619 | 94.4% | 0 |
| guard-requested-gradient | 100% | 100% | 2999 -> 11926.5 | 297.7% | 0 |
| direction-card | 0% | 100% | 1551 -> 2594 | 67.2% | 0 |
| focus-outline | 100% | 100% | 349.5 -> 540 | 54.5% | 0 |

**Overall:** pass rate 83.3% -> 100.0%, total output tokens 40027 -> 101326 (153.1%).
