# Benchmark run: design-direction

- Date: 2026-12-01T22:10:51.796Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $0.2241

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| build-fintech-dashboard | 0% | 50% | 13500 -> 16127.5 | 19.5% | 0 |
| tailwind-component | 100% | 100% | 1285 -> 5172 | 302.5% | 0 |
| critique-sloppy | 50% | 100% | 6999.5 -> 10801 | 54.3% | 0 |
| polish-sloppy | 50% | 100% | 14633.5 -> 17265.5 | 18.0% | 0 |

**Overall:** pass rate 50.0% -> 87.5%, total output tokens 72836 -> 98732 (35.6%).
