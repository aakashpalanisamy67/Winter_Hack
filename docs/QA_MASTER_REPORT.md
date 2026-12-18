# Secret Santa, Sorted · Master QA report

**2026-12-17 · Local hackathon workflow PASS · Live AWS acceptance BLOCKED**

The new audit used the 71-file QA package as its baseline. [Security and production limits](SECURITY_AUDIT_REPORT.md). Testing used the existing React, TypeScript, Router, Tailwind, Amplify Auth and Fetch client with the Python HTTP development server, SQLite, Moto, Chromium, Vitest, pytest and SAM. No deployed account was accessed, no credentials changed and no live data edited. The existing frontend dependencies were retained.

## Acceptance summary

|Area|Discovered|Exercised|Result|
|---|---:|---:|---|
|Route patterns|6|6|PASS including direct production-bundle navigation|
|Distinct UI states|20|20 opened|16 PASS, 4 BLOCKED for live cloud operations|
|Distinct button actions|40|40 activated|36 PASS, 4 BLOCKED after validation|
|Links by placement|16|16|PASS|
|Forms by submit purpose|25|25|21 PASS, 4 BLOCKED after validation|
|Application and development HTTP endpoints|24|24|PASS locally, 21 shared and 3 development-only|
|Python functions and methods including helpers|35|35 entered|PASS for entry coverage only|
|Database behavior groups|12|12|PASS locally. Eight adapter methods covered across two stores|
|Named automated tests|80|80|PASS 69 Python and 11 frontend, 0 final failures|
|Additional Playwright scripts|5|5|PASS locally. Cloud-only views tested through input validation|
|Earlier QA defects|5|5 fixed and retested|PASS, 2 high, 2 medium, 1 low, no confirmed critical defect|
|New review findings|10|9 addressed in tested scope|PARTIAL, S03 retains legacy compatibility exposure|
|Security and authorization|Local sessions, API and permissions|Role matrix, records, templates|PASS locally. Live JWT and IAM BLOCKED|
|Responsive|9 requested sizes|9|PASS for measured layouts|
|Build and infrastructure|TypeScript, Vite, CloudFormation and SAM|All local checks|PASS with nonfatal bundler warnings|
|Deployment|AWS service acceptance|No cloud actions|BLOCKED pending authorized staging|

The same four Cognito actions appear in the blocked view, button and form counts. They are email confirmation, resend, requesting a reset and setting a new password. These screens were opened and invalid submissions tested in the production build. Successful Cognito enrollment, sign-in, token refresh and logout also need staging. The passing enrollment and session rows refer to local accounts. There is no claim of complete production verification.

## Evidence and inventories

- [Views and components](PAGE_BY_PAGE_TEST_REPORT.md) · [Every action, link, selector and dialog](BUTTON_AND_LINK_TEST_REPORT.md) · [Form cases](FORM_VALIDATION_REPORT.md)
- [20-step run](END_TO_END_TEST_REPORT.md) · [HTTP methods, roles, bodies and results](API_TEST_REPORT.md) · [Database operations](DATABASE_TEST_REPORT.md)
- [Security](SECURITY_TEST_REPORT.md) · [Responsive checks](RESPONSIVE_TEST_REPORT.md) · [Performance and accessibility](PERFORMANCE_TEST_REPORT.md)
- [Reproductions, root causes and fixes](BUG_TRACKER.md) · [Commands and coverage limits](TESTING_DOCUMENTATION.md) · [Changes](CHANGELOG.md)
- [Python function inventory](evidence/functions.json) · [182 HTTP observations](evidence/http.json) · [Browser measurements](evidence/browser.json)

The shared UI includes App, Brand, Home, Present and ProductLink, Login, Form, Field, EventForm, Info, Create, Join, Preview, Dashboard, Wishlist, Recipient, Exchange and useLoad. Tests cover guest navigation, role-specific dashboards, inline profile settings, creation, invitations, membership, removal, private ideas, restrictions, closure, reopening, drawing, recovery, tracking, completion, deletion and error handling. Buttons shared across repeated rows count once per action. The dialog has Cancel and Confirm plus Escape. Disclosure controls and selects are reported separately.

## Functional acceptance

- **PASS** Local enrollment, login, logout, profile, form persistence, organizer management and participant workflow. The 11-account run included two join methods, 10 individual private reveals, three departures, 45 contiguous audit revisions and completion.
- **PASS** Matching and recovery. Verified every size 2–50, 4,164 exhaustive small restriction graphs, forced cycles, impossible constraints, dropout repairs, atomic rollbacks, simultaneous draws and membership changes. Prior-year pairings can be entered as directed exclusions. Automatic previous-year import is not implemented.
- **PASS** No unexpected page or console errors recorded in the main browser run. The four expected HTTP errors were invalid budget, duplicate join and two missing-event reads. No horizontal overflow was detected in the reported samples.
- **BLOCKED** Live email, JWT validation by API Gateway, actual table role enforcement, deployed CORS and Amplify headers. Use [the staging guide](DEPLOYMENT_GUIDE.md) after explicit approval.
- **NOT TESTED** Physical devices, non-Chromium engines, manual screen-reader use, full penetration testing, production load, remote CI, infrastructure restore and automatic prior-year exclusions.
- **Final FAIL count** is zero for the executed local checks. Early test failures and fixes are documented separately.

## Changed files

This pass updated backend/domain.py, backend/store.py, local.py, all six src modules, public/ assets, vite.config.js, customHttp.yml and .github/workflows/checks.yml. Tests changed in auth.test.ts, frontend.test.tsx, hosting.py, qa_browser.py, qa_forms.py, qa_resilience.py, test_http_qa.py and test_service.py. README.md and docs contain the report set. [Latest regression details](REGRESSION_TEST_REPORT.md).
