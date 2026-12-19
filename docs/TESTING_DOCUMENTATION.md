Current tests require DynamoDB Local. Follow [setup](SETUP_GUIDE.md). Counts below predate the storage migration.

# Session regression run, 2026-12-18

Windows, Python 3.13 and Node 22. Install requirements-dev.txt in an isolated environment and run from the repository root. These results supersede earlier authentication test counts.

|Command|Local observation|
|---|---|
|python -m pytest -q|73 passed, including SQLite, mocked DynamoDB, HTTP, signed JWT fixtures, CSRF, expiration, rotation and a pending activity write racing logout|
|npm --prefix frontend test|13 passed, including the 25-minute warning, countdown, Continue, expiry and cross-tab signals|
|npm --prefix frontend run build and python tests/hosting.py|Production bundle, simulated hosting rules, CSP and routes passed|
|cfn-lint template.yaml|Passed|
|python tests/session_browser.py|Passed in two Chromium tabs with real loopback cookies and controlled clocks. Confirmed logout, reopen, warning, Continue, simultaneous deadline checks returning 401, both expiry messages and cookie removal.|
|python tests/qa_resilience.py|Passed lost-response recovery, stale profile, pagination, logout and Back navigation.|
|python tests/browser.py, tests/qa_forms.py and tests/qa_browser.py|Passed with disposable local accounts, including 10 private reveals and 45 audit rows|

Use SITE matching the exact loopback Vite origin, CHROMIUM pointing to a local browser executable and SORTED_PORT matching the Vite proxy. Start Vite and wait for readiness. Run python tests/session_browser.py before starting local.py because this test starts its own temporary API. For the other browser scripts start local.py with a disposable TABLE starting with qa_ and set QA_OUTPUT to a scratch directory.

Cold Vite startup exceeded the original browser navigation timeout on Windows. The initial navigation now allows 150 seconds. The two-tab test caught inconsistent expiry messages during simultaneous checks. The final run passed after handling delayed verification and using the deadline context on 401.

The server clock test checks minutes 10, 24 and 25 without renewal, then 1,799,999 ms and exactly 1,800,000 ms after Continue. The browser tests use Playwright clock control. No live Cognito, AWS gateway, TLS domain, Lambda package or deployed DynamoDB was tested. Perform those staging checks before rollout.

# Master QA execution · 2026-12-17

Linux, Python 3.12.14, Node 24.22.3, Chromium, cfn-lint 1.63.0 and SAM CLI 1.175.0. The security run counted 69 pytest cases and 11 Vitest cases. Filtered reruns and smoke scripts are reported separately. All commands ran from the project root. The Python development tools were in .venv, the final browser run used Playwright 1.66.0 from .venv and SAM had a separate environment.

|Command|Observed result|
|---|---|
|python -m compileall -q backend local.py tests|Passed|
|.venv/bin/ruff check backend|Passed|
|QA_OUTPUT=../security/evidence .venv/bin/python tests/qa_functions.py|69 passed via pytest, 35/35 function entries|
|.venv/bin/python -m pytest -q tests/test_matching_audit.py|15 passed|
|npm --prefix frontend test|11 passed across two files|
|frontend/node_modules/.bin/tsc --noEmit|Passed|
|node frontend/scripts/validate-cloud.mjs and npm --prefix frontend run build|Passed with example public settings. Vite warned about ignored use client directives in React Router and icon modules|
|python tests/hosting.py|Production bundle, CSP, six direct routes and missing asset handling passed locally|
|SITE=http://localhost:5222 python tests/browser.py|Chromium passed at 1440×950, 820×980 and 390×844|
|npm audit --omit=dev|Zero reported vulnerabilities at check time|
|.venv/bin/cfn-lint template.yaml|Passed|
|sam validate --template-file template.yaml|Passed|
|sam validate --lint --template-file template.yaml|Passed|
|sam build --no-cached --template-file template.yaml|Passed. Local Lambda package built|
|SAM environment Python running tests/verify_aws.py against AWS DynamoDB catalog v1.5|Generated role, HTTP methods, authorizer and CORS origin checks passed|
|python tests/qa_browser.py|PASS, 11 accounts, 16 states × nine sizes, axe and audit checks|
|python tests/qa_resilience.py|PASS lost create acknowledgement, stale profile, paging, logout and Back|
|python tests/qa_forms.py|PASS, validation, loading, duplicate submission, modal and session expiry|
|QA_OUTPUT=../security/evidence .venv/bin/python -m pytest -q tests/test_http_qa.py|PASS, 182 loopback requests|

## Reproducing the demo

Follow SETUP_GUIDE.md for dependencies. For this audit the API used SORTED_PORT=8822 and an isolated TABLE, with Vite started using the same backend port and --port 5222. The app also supports the default ports in the setup guide. Leave all cloud variables unset for development and Vitest. Start both services before tests/browser.py.

For a fresh test environment use npm --prefix frontend ci and the dependencies from requirements-dev.txt, then run the following with the same environment in the server, frontend and test terminals. The database must be a new disposable file outside the project. Replace the path if it exists. On a machine with an existing Vite server use a separate checkout or stop the development process before launching another.

```sh
export SITE=http://localhost:5222 SORTED_PORT=8822
export TABLE="qa_workflow" QA_OUTPUT="$PWD/../qa-evidence"
# Terminal 1
python local.py
# Terminal 2
npm --prefix frontend run dev -- --port 5222 --strictPort
# Terminal 3, after starting both
curl -s "$SITE/api/me"  # Expected 401, initializes the test DB
python tests/qa_functions.py
python tests/qa_browser.py
python tests/qa_forms.py
python tests/qa_resilience.py
python tests/browser.py
```

The entry inventory uses Python 3.12 sys.monitoring including local server threads. It records function execution, not branch coverage. qa_browser.py uses a read-only connection to check the event created during that run. It requires frontend/node_modules/axe-core installed via npm --prefix frontend ci. The production bundle check below exercises cloud-only screens without calling Cognito. qa_forms.py and qa_browser.py capture masked failure screenshots.

tests/browser.py uses three independent accounts. It checks all three navigation anchors at each size, guards, registration, login, invitations by link and code, invalid code handling, editing, closure and reopening, copying, confirmation and cancellation, both-way restrictions, an impossible draw, rule deletion, removal and old-link invalidation. It exercises wishlist saving, reveal, tracking, completion, profile edits and post-disclosure recovery. It asserts exactly one private change notice in the three-member example. The script uses reduced motion to avoid clicking through unfinished scroll animations. The current workflow uses reduced motion for repeatable checks.

## Production bundle and AWS checks

Run this in a subshell using disposable public identifiers. The hosting test intercepts browser requests and serves local dist files according to amplify-rewrites.json and customHttp.yml. It does not send traffic to a real pool or API.

```sh
(
  export VITE_API=https://example.execute-api.us-east-1.amazonaws.com
  export VITE_POOL=us-east-1_Example VITE_CLIENT=example
  node frontend/scripts/validate-cloud.mjs && npm --prefix frontend run build && python tests/hosting.py
)
```

Use a separate SAM CLI Python environment with samtranslator for the optional generated-policy check. Download the public service reference to a temporary path. The translator substitutes an inert S3 URI in memory for the package location. It sends no artifacts to AWS.

```sh
export SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true AWS_DEFAULT_REGION=us-east-1
curl -fsSL https://servicereference.us-east-1.amazonaws.com/v1/dynamodb/dynamodb.json -o ../dynamodb-reference.json
python tests/verify_aws.py ../dynamodb-reference.json
```

## Coverage boundaries

The solver oracle enumerates all 4164 directed graphs for 2–4 people. Recovery enumeration checks three five-person arrangements against all compatible remaining graphs. Larger witness tests cover every size to 50. SQLite barriers race competing draws, departures and first disclosure. SQLite and Moto verify rollback, private role projections, notices, stale revisions and invitation rotation. Mocked Cognito tests exercise step transitions. Simulated trusted context exercises Lambda checks.

No real Cognito signature or email delivery, AWS IAM enforcement, live DynamoDB, API preflight, remote Amplify behavior, billing, GitHub Actions or load testing was performed. Chromium checks do not establish Safari compatibility or comprehensive accessibility. See DEPLOYMENT_GUIDE.md for acceptance steps.

See [dependency and secret checks](DEPENDENCY_SECURITY_REPORT.md), [failure history](REGRESSION_TEST_REPORT.md) and [the URL fixture](LINK_AND_REDIRECT_AUDIT.md). The example API and pool variables in the hosting command are required by its allowlist assertion.
