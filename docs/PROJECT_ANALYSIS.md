# Independent audit and remediation · 2026-12-17

## Current assessment

The security review started with the 71-file QA delivery. [Current findings](SECURITY_AUDIT_REPORT.md), [corrective work](BUG_TRACKER.md) and [current test record](REGRESSION_TEST_REPORT.md) supersede historical test counts. Application changes cover backend/domain.py, backend/store.py, local.py, the six src modules, public assets, vite.config.js, customHttp.yml and the CI workflow. Matching, SAM, the Lambda handler and npm manifests were preserved.

## Earlier independent audit baseline

The existing repository matched the previously delivered 43-file source archive byte for byte. There was no committed Git baseline. The original empty-workspace assessment was historical and no longer described the product. This review covered the React pages and controls, auth client, local transport, API handlers, data store, solver, deployment files, workflow, dependencies, tests and all 15 guides. The original 24 Python and four frontend tests passed. The React application, storage model and matching algorithm were retained.

## IAM finding

The proposed missing permission was a false positive. In the [AWS service reference](https://servicereference.us-east-1.amazonaws.com/v1/dynamodb/dynamodb.json), TransactWriteItems is an operation. The [DynamoDB IAM guide](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis-iam.html) specifies authorization of individual actions. The old policy covered the SDK calls but allowed direct writes. The updated role restricts writes to transaction members. See DATABASE_DOCUMENTATION.md for the mapping. An offline transform checks the generated policy against AWS metadata. AWS enforcement remains a staging check.

## Findings and fixes

|Finding|Resolution|Verification|
|---|---|---|
|Direct PutItem and DeleteItem were permitted outside the transaction path|Separate statements restrict writes using dynamodb:EnclosingOperation on Records.Arn|Template test and offline SAM transform|
|ANY routing left preflight behavior implicit and allowed unused methods|Five explicit authenticated integrations leave OPTIONS to HTTP API|Generated OpenAPI security and CORS checks|
|An organizer could remove someone who could then reuse the shared code|Rotate the invite and both lookup keys in the removal transaction. Warn before confirming and invalidate the clipboard success message|Both stores, old invite rejected in Chromium|
|Extra segments in a deletion URL could select the final segment as a target|Match the entire suffix. Reject GET bodies and check organizer permissions before revision details|Malformed removal and role matrix|
|Closing registration could strand a group below two people|Allow organizer reopening before draw while the deadline is valid. Explain expired deadlines and hide closed invitations|API, expiry and browser tests|
|A transaction conflict without a structured reason list became an internal error|Recognize conditional and conflict codes in the cancellation message and keep other failures generic|Simulated SDK errors and rollback tests|
|Changed givers retained the old gift timestamp and the audit lacked impact counts|Timestamp the reset and record only the number of changed givers, alongside standard audit metadata|Atomic recovery tests|
|A delayed reveal could display a former recipient after a newer draw was loaded|Compare assignment versions on reveal and reload. Hide the match on stale or denied writes|Vitest race simulation and three-person browser exchange|
|Shared cloud token storage could switch a tab's account under an existing view. Missing tokens could produce a null bearer header|Use tab-scoped Amplify storage, fail closed on partial configuration, expire invalid sessions, reject malformed authorizer context and binary requests|Session tests, mock Amplify tests and production login smoke checks|
|Local HTTP accepted unprefixed tokens and poorly shaped signup data. Product links allowed malformed ports or empty user information|Require the Bearer scheme and validate local input and product link fields|Source review and validation suite|
|A generic Saved message appeared even for clipboard actions and could persist after removing an idea|Action-specific feedback, manual clipboard fallback, pending form lock and clearer verification guidance|Browser workflow and form tests|
|Mobile navigation disappeared, unbroken titles could overflow and pairing selectors initially chose the same person|Restore section links, wrap long headings and choose distinct initial options. Remove the unsupported free-use claim|Chromium at three sizes, long title and both-way exclusion|
|Hosting relied on manual rewrite instructions and accepted arbitrary nonempty deployment settings|Provide importable rewrite rules, check regional configuration, add HSTS and move inline SVG style to a class for stricter CSP|Offline production bundle and configuration tests|
|Previous tests did not cover competing draws, first disclosure races, per-user privacy across projections or full small-graph feasibility|Add independent solver oracles, concurrent transactions, role and response checks, expanded browser coverage and CI steps|TESTING_DOCUMENTATION.md|

No solver defect or endpoint returning the complete mapping was observed. An organizer can still infer assignments in constrained groups. A private view already read cannot be withdrawn. Controls operate at the service boundary. Authorized infrastructure operators can read raw records.

## File inventory

- Backend changes are in backend/app.py, backend/domain.py, backend/store.py and local.py. backend/matching.py is unchanged.
- Client changes are in src/Home.tsx, src/Present.tsx, src/events.tsx, src/main.tsx, src/service.ts, src/style.css and vite.config.js.
- Infrastructure and automation changes are in template.yaml, amplify.yml, customHttp.yml, amplify-rewrites.json, scripts/validate-cloud.mjs and .github/workflows/checks.yml.
- Test changes are in tests/auth.test.ts, tests/frontend.test.tsx, tests/browser.py, tests/hosting.py, tests/test_service.py, tests/test_matching_audit.py, tests/test_infrastructure.py and tests/verify_aws.py.
- README.md and the 14 guides in docs other than CONTRIBUTING.md were revised. These were the original 15 guides. Subsequent QA and security reports share the same directory.

## Remaining work

Use PROJECT_OVERVIEW.md for local versus live feature status, TESTING_DOCUMENTATION.md for reproducible commands and DEPLOYMENT_GUIDE.md for staging acceptance. No cloud provisioning, credential changes, repository push or deployment was performed. Hosting rules require installation. Live Cognito delivery and signatures, CORS, IAM enforcement, DynamoDB conflicts and GitHub Actions are unverified.
