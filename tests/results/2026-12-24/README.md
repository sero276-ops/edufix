# Results of 24 December 2026

Everything here was measured on the deployed website https://d1dbgpdw78rzc7.cloudfront.net. The numbers are the same as in the report.

| File | Contents | Result |
|---|---|---|
| `load.json` | `tests/load/measure.js` in a browser in Almaty, 08:23–08:29 local time | p95: page 494 ms, API 404 ms, AI 5093 ms; 1 error in 300 requests |
| `live-tests.txt` | The **Live check** workflow in GitHub Actions | 17 API tests and 9 browser tests passed, 8 API tests need a stub and were skipped |
| `ai-eval.csv` | 30 answers of the model and the scores of two raters | Both raters gave 2 to every answer |
| `ai-check.json` | `tests/ai-eval/check_answers.py`: comparison with the reference | 29 of 30; request 8 has complex roots instead of “no real roots” |
| `ai-eval.json` | `tests/ai-eval/score.py`: summary of the human scores | All the scores are equal, so Cohen's kappa is not defined |
