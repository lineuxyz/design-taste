# Benchmark run: design-direction

- Date: 2026-12-01T22:14:54.498Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Claude Code: `2.1.330 (Claude Code)`
- Total benchmark spend: $0.3311

| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|
| ho-pt-barbearia | 0% | 50% | 9514.5 -> 12789 | 34.4% | 0 |
| ho-pt-saas-precos | 50% | 50% | 3669 -> 10398 | 183.4% | 0 |
| ho-es-veterinaria | 0% | 100% | 10121 -> 11506 | 13.7% | 0 |
| ho-en-admin-table | 50% | 50% | 5171 -> 4821.5 | -6.8% | 0 |
| ho-edge-brand-verbatim | 100% | 100% | 7452.5 -> 9709 | 30.3% | 0 |
| ho-edge-oneline-tweak | 100% | 100% | 819 -> 742 | -9.4% | 0 |
| ho-edge-critique-pt | 100% | 100% | 2593.5 -> 8838 | 240.8% | 0 |
| ho-edge-bare-maintenance | 100% | 100% | 407 -> 531.5 | 30.6% | 0 |
| ho-pt-quick-question | 100% | 100% | 115.5 -> 129.5 | 12.1% | 0 |

**Overall:** pass rate 66.7% -> 83.3%, total output tokens 79726 -> 118929 (49.2%).
