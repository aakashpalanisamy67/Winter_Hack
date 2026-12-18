# Defensive security testing scope

**Independent penetration test NOT TESTED. Local access-control and input regression PASS. Live AWS enforcement BLOCKED.** No public site, external product domain, real account or production service was targeted. No intrusive scanning, credential attack, load flood or exploit development was conducted.

|OWASP-related area|Evidence and result|Limit|
|---|---|---|
|Broken access control and object-level authorization|tests/test_service.py and test_http_qa.py use disposable members, nonmembers and organizers. Wrong event, caller-supplied identity, role actions, assignment selection and wishlist writes are checked. PASS|No real Gateway identity used|
|Identification and authentication|Missing, revoked, expired and malformed local sessions and simulated authorizer claims denied. Login and logout in fresh contexts. PASS|Actual JWT crypto, email, refresh and provider revocation BLOCKED|
|Input handling and browser rendering|Strict field sets, types, body cap, text bounds, escaped markup-like event title and product URL tests. PASS|No exhaustive injection or browser engine assessment|
|Request forgery and external content|API fetch omits cookies and rejects redirects. No cookie-authenticated state changes, product fetcher, upload endpoint, iframe or OAuth redirect in reviewed routes.|Design review. Third-party destinations UNVERIFIED|
|Data access and serialization|Parameterized SQLite, SDK keys, conditional transactions and JSON objects. No request-driven shell command or file read in application handlers.|Source review and functional tests. No offensive probes|
|Resource and operational limits|20,000-byte body cap, bounded dashboard, 50-member aggregate, six-item wishes, bounded roster retry and Gateway limits|Throttling enforcement and capacity under load NOT TESTED|
|Logging and dependencies|Generic service failures, no-store, private projection tests, package audits and redacted secret scan|No historical Git commits or deployed telemetry to review|

See the [register](BUG_TRACKER.md) for findings, the [wire contract](API_TEST_REPORT.md) for observed status codes and [regression results](REGRESSION_TEST_REPORT.md) for exact scope.
