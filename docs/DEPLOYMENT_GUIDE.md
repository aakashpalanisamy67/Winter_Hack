# AWS staging guide

Status is BLOCKED for live deployment. Rebuild and validate the new Lambda package before any live rollout. No cloud application or service configuration was changed. These steps can create billable resources. Obtain authorization for the account, region, budget, repository connection and change set before proceeding.

1. Prepare AWS CLI and SAM CLI with an authorized short-lived deployment role. Check aws sts get-caller-identity and the selected region. Use a dedicated staging account. Review Cognito email quotas, Lambda logging, API throttles, DynamoDB on-demand and recovery charges, Amplify builds, retained resources and budget alerts.
2. Reserve the HTTPS origin for the Amplify branch or custom domain. In Amplify Hosting connect the approved repository branch with this directory as project root. Keep automatic builds off until outputs are available. Use an Amazon Linux build image with nvm available to install Node 24. No SSR role is required.
3. From a clean source tree run the following. Supply the exact HTTPS frontend origin without trailing slash for FrontendOrigin. Inspect IAM and the generated change set. Do not approve unexpected replacements.

```sh
sam validate --lint
sam build --use-container
sam deploy --guided --stack-name sorted-staging --capabilities CAPABILITY_IAM --confirm-changeset
```

4. Read CloudFormation outputs. Set these public Amplify branch variables before building.

|Build variable|Stack output|
|---|---|
|VITE_API|Same-site API custom domain origin without trailing slash|
|VITE_POOL|VitePool|
|VITE_CLIENT|ViteClient|

Map an HTTPS API Gateway custom domain such as https://api.example.org to the default HTTP API stage at the root. Host the app on https://app.example.org and set FrontendOrigin to that exact app origin. Configure certificates and DNS before rollout. The raw ViteApi stack URL and an unrelated Amplify hostname are cross-site and will break Lax cookies. Build the Python dependencies from backend/requirements.txt for Lambda Linux. Deploy both halves together and require fresh sign-in.

SAM injects FRONTEND_ORIGIN, TABLE, ISSUER and CLIENT into Lambda. The Python runtime supplies boto3. Do not package local.py or distribute AWS keys.

5. Use amplify.yml for npm --prefix frontend ci and the frontend/dist artifact. In Hosting → Rewrites and redirects, review existing rules and merge the five 200 rewrites in amplify-rewrites.json above any catch-all redirect. These rules require explicit installation. Preserve unrelated rules and legacy invitation query strings. New invites use /join#code=… and the code stays in the browser until the authenticated preview POST. Static assets must still return 404 when missing. Apply customHttp.yml and check actual response headers. Trigger the approved build.
6. Open the deployed landing page and a direct invitation URL. Check cross-origin preflights and rejected untrusted origins. Verify registration, email confirmation, resend, reset, sign-in, refresh and logout. Repeat the demo checklist. Verify 401 for malformed, expired and wrong-pool tokens and 403 for nonmembers. Confirm no payloads appear in logs. Exercise parallel draws and dropouts against staging. Review metrics, alarms, latency and spend before production approval.

For rollback redeploy an approved previous frontend build and compatible stack template. Preserve existing data, inspect change sets, test restore in isolation and coordinate schema changes first. Table and pool have retention policies. Deleting the stack may still leave paid resources. No rollback or deletion is automated here.

## Scope of local validation

frontend/scripts/validate-cloud.mjs checks the public regional API origin, pool region and client identifier format before the Amplify build. Custom domains require manual site and region verification. Only live checks can establish that all three outputs belong to the same stack. customHttp.yml supplies HSTS, no-referrer, nosniff and CSP. Check deployed responses including the root page, rewritten routes and static assets. Test the local bundle using tests/hosting.py as described in TESTING_DOCUMENTATION.md.

The SAM CLI should use its own environment because its dependency constraints can differ from requirements-dev.txt. Check that the Lambda artifact contains PyJWT and cryptography. The audit verified generated gateway security and transaction-only write IAM against AWS's service catalog. Before signoff, verify unauthenticated OPTIONS, valid cross-origin requests, rejection of invalid JWTs, transactional event creation and removal, and denial of direct writes with approved staging tooling.

## Security release checks

Deploy the updated API and frontend in a coordinated window. PATCH /me now requires the profile revision. Older clients also lack paging and request IDs. Verify the built index.html connection allowlist matches the exact configured API and regional Cognito identity provider. Confirm Permissions-Policy, frame denial and CSP on direct deep links. Inspect retention and logging for the legacy invite route. Run the [recovery drill](DATA_INTEGRITY_REPORT.md) and [AWS acceptance gate](INFRASTRUCTURE_SECURITY_REPORT.md) before production.
