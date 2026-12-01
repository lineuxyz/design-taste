# Benchmark run: design-direction

- Date: 2026-12-01T21:56:42.300Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $0.3318

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| ho-pt-barbearia | 0% | 100% | 10004.5 -> 11479.5 | 14.7% | 0 |
| ho-pt-saas-precos | 100% | 100% | 3636.5 -> 10282 | 182.7% | 0 |
| ho-es-veterinaria | 0% | 100% | 11176 -> 12920 | 15.6% | 0 |
| ho-en-admin-table | 50% | 100% | 4158 -> 4551 | 9.5% | 0 |
| ho-edge-brand-verbatim | 50% | 0% | 8128.5 -> 12320.5 | 51.6% | 0 |
| ho-edge-oneline-tweak | 100% | 100% | 567.5 -> 676.5 | 19.2% | 0 |
| ho-edge-critique-pt | 100% | 100% | 3186 -> 3479 | 9.2% | 0 |
| ho-edge-bare-maintenance | 100% | 100% | 415 -> 681.5 | 64.2% | 0 |
| ho-pt-quick-question | 100% | 100% | 154.5 -> 108 | -30.1% | 0 |

**Overall:** pass rate 66.7% -> 88.9%, total output tokens 82853 -> 112996 (36.4%).
