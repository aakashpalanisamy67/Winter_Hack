# Secret Santa, Sorted

For Mumbai hosting without a custom domain, see the [CloudShell deployment guide](docs/DEPLOYMENT_GUIDE.md#mumbai-without-a-custom-domain).

[Security audit](docs/SECURITY_AUDIT_REPORT.md) · [Regression results](docs/REGRESSION_TEST_REPORT.md) · [Master QA report](docs/QA_MASTER_REPORT.md) · [Defects and fixes](docs/BUG_TRACKER.md) · [20-step workflow](docs/END_TO_END_TEST_REPORT.md)

[Independent audit](docs/PROJECT_ANALYSIS.md) · [Delivery status and demo checklist](docs/PROJECT_OVERVIEW.md) · [Local setup](docs/SETUP_GUIDE.md) · [AWS staging](docs/DEPLOYMENT_GUIDE.md) · [Test record](docs/TESTING_DOCUMENTATION.md)

Start with Node 24 and Python 3.12. Follow [DynamoDB Local setup](docs/SETUP_GUIDE.md) first. Run npm --prefix frontend ci, then python local.py in the activated Python environment. In another terminal run npm --prefix frontend run dev and visit http://localhost:5173. Local authentication uses disposable accounts. AWS deployment has not been performed.

## Source map

```text
sorted/
  frontend/src/
    main.tsx                 routing, session and authentication
    Home.tsx, Present.tsx    landing and licensed photograph
    events.tsx               forms, profiles, dashboards and exchange views
    service.ts, style.css    Cognito, HTTP and presentation
  frontend/public/                    self-hosted WebP sizes and notices
  frontend/tests/            React and session tests
  backend/
    app.py                   Lambda entry and request errors
    domain.py                validation, projections and event actions
    matching.py              draw and recovery
    store.py                 DynamoDB adapter
  local.py                   loopback HTTP and DynamoDB Local development runtime
  tests/
    qa_browser.py, qa_forms.py, qa_resilience.py, qa_functions.py, test_http_qa.py
    test_service.py, test_matching_audit.py, test_infrastructure.py
    browser.py, hosting.py, verify_aws.py
  .github/workflows/checks.yml
  template.yaml, amplify.yml, customHttp.yml, amplify-rewrites.json
  frontend/scripts/validate-cloud.mjs
  frontend/                  index.html, vite.config.js, tsconfig.json
  frontend/                  package.json, package-lock.json
  pytest.ini, requirements-dev.txt
  docs/                      architecture, workflow and delivery guides
```

Read [initial findings](docs/PROJECT_ANALYSIS.md), [architecture](docs/SYSTEM_ARCHITECTURE.md), [frontend](docs/FRONTEND_DOCUMENTATION.md), [backend](docs/BACKEND_DOCUMENTATION.md), [database](docs/DATABASE_DOCUMENTATION.md), [API](docs/API_DOCUMENTATION.md), [security](docs/AUTHENTICATION_AND_SECURITY.md), [matching](docs/MATCHING_ALGORITHM.md), [dropout recovery](docs/DROPOUT_RECOVERY.md), [changes](docs/CHANGELOG.md) and [contributing](docs/CONTRIBUTING.md).
