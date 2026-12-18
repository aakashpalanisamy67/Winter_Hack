# Regression record · 2026-12-17

**80 named tests passed, zero final failures. Five additional browser scripts passed.** Repeated subsets and individual HTTP observations are excluded from the 80.

|Scope|Result and evidence|
|---|---|
|Python 3.12|PASS compilation and backend Ruff. 69 pytest cases. [35/35 function entries](evidence/functions.json). Entry coverage cannot establish branch completeness.|
|HTTP|PASS [182 calls](evidence/http.json) covering 24 normalized method/path combinations with expected JSON and Cache-Control. Test data used only the temporary server.|
|Matching and exits|PASS 15 dedicated oracle and roster tests rerun separately, plus service, conflict, rollback and browser cases within the full suite.|
|Frontend|PASS 11 Vitest cases, TypeScript, production build and deployment input check. Provider SDK tests use doubles.|
|tests/hosting.py|PASS locally served production bundle and header definition, six paths, query and fragment invite formats, four cloud forms through validation, missing asset 404.|
|tests/qa_forms.py|PASS invalid credentials and fields, pending UI, double submission, delete confirmation and expired token.|
|tests/qa_resilience.py|PASS after a lost create response, stale profile edit, 21 unique cards loaded in two pages and logout followed by Back.|
|tests/browser.py|PASS three browser sizes, navigation, create, profile, role actions, invite invalidation, recovery and deletion.|
|tests/qa_browser.py|PASS 11 isolated accounts, ten private reveals, three exits, completion and 45 audit entries. [Browser evidence](evidence/browser.json).|
|Infrastructure|PASS cfn-lint, SAM validation with and without lint, local build and translated IAM/Gateway assertions. Live AWS BLOCKED.|

## Failures during development

The initial focused Python run produced six failures for missing replay support, revision handling and page limits across the two stores. The join/close race passed initially. All seven now pass. Installing Playwright inside the virtual environment surfaced bundled example specs in Vitest. Vite now scopes discovery to project tests. The cloud unit test needs jsdom for tab storage. The required marker now uses an empty decorative span to preserve exact labels. Both frontend files pass.

An early concurrent browser launch timed out on a cold development server. The sequential run passed with the original timeout. The first production check navigated from a normalized legacy invite to the identical fragment and received no network response. The test now opens a fresh document for each case. Each direct route returned 200. A tool cache initially pointed at a read-only home directory. The completed pip-audit run used a writable isolated cache.

[Commands](TESTING_DOCUMENTATION.md) · [Stage-by-stage results](END_TO_END_TEST_REPORT.md) · [Security boundaries](PENETRATION_TEST_REPORT.md) · [Limitations](SECURITY_AUDIT_REPORT.md)


## Final product link check

A targeted HTTP rerun initially returned 200 for a link with an empty port where the browser refused to render it. The revised server compares the authority with the domain or its exact :443 form. The Python suite, HTTP subset, frontend suite, compilation, TypeScript, Bandit, SAM build, browser validation and 11-account workflow were rerun. The [execution excerpts](evidence/run.txt) combine matching and infrastructure checks with the latest applicable results. The script counts above exclude repeated checks.
