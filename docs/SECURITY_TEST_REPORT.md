# Security results

|Boundary|Observation|Status|
|---|---|---|
|Assignment privacy|Explicit cross-user fields and arbitrary assignment routes denied. Each permitted reveal matched the caller's stored recipient. No complete mapping returned|PASS|
|Private wishlists|Member view contained own data. Reveal contained only the recipient's list. Dashboard, invite, organizer counts and unrelated views omitted private content|PASS|
|Role and identity|Forged organizer, userId, wrong event, stranger, participant removal, draw, restriction and completion attempts rejected|PASS|
|Version integrity|Forged assignmentVersion, stale and boolean revisions and extra mutation fields rejected. State unchanged|PASS|
|Local session|Real registrations, sign-in, sign-out, missing, invalid, expired and revoked bearer sessions checked. Login uses salted scrypt and sessionStorage rather than cookies|PASS|
|Markup and URL handling|Literal markup-like title produced no b element. Script and credential URLs rejected. New product tab had null opener|PASS|
|Safe errors|Injected storage error returned generic 500 and did not print its private message. Audit checks exclude content and recipient fields|PASS|
|Authorizer configuration|Transformed routes use Cognito issuer and audience. Lambda denied malformed claims, access tokens, incorrect issuer or client, expired or unverified identity and header-only identity|PASS|
|CORS, headers and IAM configuration|One allowed origin, five secured methods, preflight excluded from handlers, table-only IAM, production routing and CSP smoke checks passed offline|PASS|
|Cloud identity and services|No live email delivery, signed JWT verification, refresh, API preflight, role or table exercise|BLOCKED|

No AWS access keys were supplied to frontend code. The build used disposable public configuration strings. Application responses use no-store. Test artifacts contain normalized routes, counts, timing, screenshots and function names. Disposable account passwords, session tokens, invitation values, wishlists and complete mappings are excluded.

The audit found no critical failure in the exercised boundaries. Scope excludes independent penetration testing and live secret rotation. Browser tokens remain accessible to same-origin scripts. Small groups and restrictive pairing rules can make assignments inferable. A prior reveal cannot be withdrawn. See [authentication details](AUTHENTICATION_AND_SECURITY.md).

[Follow-up audit](SECURITY_AUDIT_REPORT.md) includes isolated browser retry, logout, no-store, HTTPS product and local session digest checks. Live identity remains unverified.
