# Secret Santa, Sorted · Security and quality audit

**17 December 2026 · Local demonstration PASS · Production acceptance PARTIAL · Live AWS checks BLOCKED**

This review used the 71-file QA archive as the baseline. Existing React and Python boundaries, matching logic, AWS stack and transaction model were retained. The review used isolated accounts, a loopback service, disposable databases, Moto, a production bundle served through a local browser fixture, the SAM translator and dependency checks. No AWS resources were provisioned, no credentials were changed, and no third-party product site was contacted.

## Decision

No critical vulnerability, unauthorized assignment read, unauthorized wishlist read or partial transaction was observed in the exercised paths. One high-severity integrity finding concerned losing a concurrent profile edit. Six medium findings covered retry duplication, invitation exposure, outgoing links, unbounded reads, failed sign-out handling and local bearer storage. Three low findings concerned the installer, provider diagnostics and production connection policy. The [finding register](BUG_TRACKER.md) gives scopes, causes, fixes, evidence and residual risks for S01–S10. S03 is PARTIAL because historical query links and a compatibility endpoint remain. This is a scoped engineering review. No independent offensive assessment was performed.

|Area|Outcome|Report|
|---|---|---|
|Local authentication, membership, organizer controls, private reveal|PASS|[Security results](SECURITY_TEST_REPORT.md) and [testing scope](PENETRATION_TEST_REPORT.md)|
|Personal information, retention and server-side disclosure|PARTIAL|[Privacy review](DATA_PRIVACY_AUDIT.md)|
|Transactions, stale writes and lost responses|FIXED AND RETESTED locally|[Integrity and recovery](DATA_INTEGRITY_REPORT.md)|
|Invitation URLs, product navigation, redirect behavior|PARTIAL|[URL inventory](LINK_AND_REDIRECT_AUDIT.md)|
|Photo provenance, fonts and self-hosted delivery|PASS|[Asset record](IMAGE_ASSET_AUDIT.md)|
|Responsive layout and automated accessibility|PASS in Chromium. Manual assistive technology NOT TESTED|[Design review](UI_UX_AUDIT.md)|
|Package advisories and release-file scans|PASS within scan scope|[Dependency results](DEPENDENCY_SECURITY_REPORT.md)|
|Production authentication, IAM, hosting and backup restore|BLOCKED|[Infrastructure](INFRASTRUCTURE_SECURITY_REPORT.md) and [deployment](DEPLOYMENT_GUIDE.md)|
|Functional regression|PASS locally|[Execution record](REGRESSION_TEST_REPORT.md), [QA totals](QA_MASTER_REPORT.md), [feature status](PROJECT_OVERVIEW.md)|

Before using real data, complete the staging gate, approve retention periods, retire legacy invitation access when compatible, verify account recovery and token refresh, and perform a restricted restore drill. Restrictive draw rules and very small groups can make results inferable. Operators with data access can read records. Previously seen assignments cannot be retracted.
