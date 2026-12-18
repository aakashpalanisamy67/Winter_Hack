# Secret Santa, Sorted

A private exchange for groups of 2–50. Organizers participate in their own event. Each person chooses gift ideas, sees their own recipient on demand and reports progress. The organizer manages rules and sees aggregate counts. Membership changes are checked against the draw before they commit.

## Independent audit · 2026-12-17

[Findings and file inventory](PROJECT_ANALYSIS.md) · [Test record](TESTING_DOCUMENTATION.md) · [AWS staging](DEPLOYMENT_GUIDE.md)

The [security review](SECURITY_AUDIT_REPORT.md) includes three-account and 11-account demonstrations, lost-response recovery and dashboard paging. The deployable Lambda package was built and checked locally. No resources were provisioned. Cloud acceptance requires an approved target and live checks.

## Delivery status

COMPLETE refers to the verified local scope in this table. Production readiness depends on the cloud checks below.

|Area|Status|Evidence and scope|
|---|---|---|
|Repository assessment and design|COMPLETE|Source and earlier archive compared, integration contracts reviewed|
|Landing and navigation|COMPLETE|Desktop, tablet and mobile Chromium navigation|
|Local registration, login, logout and sessions|COMPLETE|API and browser tests with disposable users|
|Cognito registration, confirmation, reset, login and refresh|PARTIAL|Amplify integrated and mocked steps tested. Live pool and mail unverified|
|Profiles and private preferences|COMPLETE|API profile test, stale edit conflict and roster projection|
|Creation, editing, budgets, dates, closure, reopening and deletion|COMPLETE|Local API and emulated DynamoDB tests|
|Invitations, confirmation, roster and pre-draw removal|COMPLETE|Browser link, code and invalidation checks plus atomic removal tests|
|Wishlists and individual reveal|COMPLETE|Browser item round trip and server privacy tests|
|Directional and mutual restrictions, constrained matching|COMPLETE|Every size 2–50 and exhaustive small graph checks|
|Recovery and private in-app notices|COMPLETE|Unit and transaction tests for both disclosure states and competing requests|
|Gift status, aggregate counts and completion|COMPLETE|Two-account Chromium exchange|
|Organizer and participant dashboards|COMPLETE|Browser checks cover 21 cards in two pages, totals, profile editing, joined event cards, tracking counts and private notices|
|Authorization and persistence on AWS|PARTIAL|Local role checks, Moto transactions and simulated authorizer claims passed. Real JWT and IAM checks outstanding|
|Hosting and infrastructure configuration|PARTIAL|SAM validation, build, policy and emulated hosting checks passed. Remote CI and actual hosting remain unverified|
|Live deployment and cloud acceptance|BLOCKED|No approved staging deployment or live service access in this audit|
|Automatic prior-year exclusions, outbound notifications, image uploads and scheduled reminders|NOT STARTED|Optional. Enter prior-year rules manually. Change notices are in-app only|

## Boundaries

One event fits in one bounded DynamoDB aggregate. Frequent concurrent edits can require refresh. Share invitation links carefully. Removing someone as organizer invalidates the shared invitation for everyone who has yet to join. Participants must reopen or refresh to see new notices. An earlier recipient may already be known or have received a gift. Late changes need human coordination. The organizer cannot leave or transfer ownership. Completed exchanges persist. See DATABASE_DOCUMENTATION.md for retention and AUTHENTICATION_AND_SECURITY.md for the threat model.

## GitHub readiness checklist

- [x] Include source, lockfile, template, deployment settings, CI workflow, documentation and regression tests.
- [x] Exclude credentials, SQLite files, virtual environments, node_modules and generated builds.
- [x] Run local checks and inspect the source archive.
- [ ] Select repository owner, visibility, license and reviewers. Review files for secrets before the initial commit.
- [ ] Push only after authorization. Confirm GitHub Actions passes and protect the main branch.

## Hackathon demo checklist

- [ ] Start both local processes or use a verified staging stack. Use separate browser contexts and disposable accounts. Avoid projecting private reveals.
- [ ] Create an event with a future deadline and a recognizable budget. Invite three more participants using the link or code. Refresh the organizer page after joins.
- [ ] Save a gift idea in each account. Add one directional exclusion and close registration. Draw and show group counts without opening a private view.
- [ ] Reveal privately, open the recipient's ideas and mark a gift Preparing. Refresh other tabs before editing.
- [ ] Have a non-owner leave. Refresh affected dashboards, check the private change notice and reveal again. If infeasible, relax an exclusion before retrying.
- [ ] Mark gifts Sent and Received, then complete. Use a separate two-person test event to show an impossible mutual restriction safely.

See the [latest QA execution](QA_MASTER_REPORT.md) for 11-account verification, measured scope and remaining cloud blockers.
