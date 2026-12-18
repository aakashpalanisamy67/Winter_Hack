## 2026-12-18

Moved sign-in to Lambda with Cognito verification, immediate refresh revocation and host-only cookies. Added server idle enforcement, a five-minute warning, cross-tab logout and session replay tests. Deployment requires a same-site API domain and a Linux Lambda dependency build. Existing bearer sessions must sign in again.

# Change log

## 2026-12-17 · Security, integrity and interface review

- backend/domain.py, backend/store.py and local.py now protect profile updates, receipt-backed creation and bounded dashboard queries. New local sessions use digest keys.
- src/service.ts and src/main.tsx apply request limits, safe provider feedback, tab cleanup and legacy invitation handling. src/events.tsx uses body preview, keyed creation, profile revisions and labeled HTTPS links.
- Home.tsx, Present.tsx, style.css and public/ introduce a licensed photograph, responsive layouts, field guidance and improved focus. Vite adds a restrictive connection policy. customHttp.yml adds feature and framing headers.
- The CI workflow includes full browser regression and a patched installer range. Tests cover failure after commit, simultaneous enrollment and closure, stale writes, recovery, storage, external links and pagination. [Results and limitations](SECURITY_AUDIT_REPORT.md).

## 2026-12-17 · Full workflow QA

- Rejected duplicate roster identities before matching. Added forced-cycle cases to 50 people, overlapping draw and exit or removal tests, and a complete mutation rejection matrix.
- Locked overlapping form submissions, named confirmation dialogs, preserved email across login modes and aligned password length guidance. Added direct entry to verification and reset forms for users who already have a code.
- Added real HTTP tests, Python function-entry measurement, multi-user Playwright workflows, axe-core, responsive and negative-form tests. See [master QA report](QA_MASTER_REPORT.md) for results, limits and evidence.

## 2026-12-17 · Independent audit

- Restricted existing IAM writes to transaction members and verified the transformed policy against AWS metadata. Added explicit HTTP integrations, regional build checks, Amplify rewrite rules and stricter headers.
- Fixed invitation reuse after organizer removal, overbroad deletion paths, reopening before the draw, session isolation, authorization and error handling. Added assignment version checks and recovery audit counts.
- Corrected form feedback, pairing defaults, mobile navigation, title wrapping and invitation guidance. Preserved the solver after exhaustive small-group verification.
- Added graph, privacy, concurrency, rollback, infrastructure and browser checks. See PROJECT_ANALYSIS.md for all affected files and TESTING_DOCUMENTATION.md for results. Live deployment remains blocked.

## 2026-12-17 · Initial implementation

- Inspected the empty workspace and documented the bounded architecture in PROJECT_ANALYSIS.md and SYSTEM_ARCHITECTURE.md.
- Added src for the responsive exchange workflow, private reveal and cloud authentication. Verify with npm test and the Chromium script.
- Added backend for validated requests, constrained matching, disclosure-aware recovery and transactional DynamoDB. Added local.py to run the same domain without an AWS account. Verify with pytest.
- Added template.yaml, amplify.yml and customHttp.yml for deployment. Batch roster reads reduce database calls. Validate with cfn-lint and follow the staging guide.
- Added regression cases for unauthorized requests and concurrent departures. Corrected a recovery test expectation after checking all feasible assignments in the affected cycle. Added CI and delivery checklists.
- Moved all 15 project documents into docs/ and updated the root README links for easier navigation. Verified both ZIP archives and all 15 links.
