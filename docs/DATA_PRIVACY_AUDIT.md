# Privacy review · 2026-12-17

**PASS for the exercised role boundaries. PARTIAL for the production data lifecycle.** The application protects exchanges through the API and infrastructure permissions. It does not encrypt records end to end. Someone controlling the backend or an authorized backup can read them.

|Information|Who receives it|Storage, exposure and verification|
|---|---|---|
|Email and profile preferences|Account holder through /me, Cognito for identity|Profile in U/P, plus disposable local account when developing. Roster and reveal use display name only. The default name is the email prefix. Choose a different name before joining if that identifies you.|
|Subject and event ID|Owner sees participant IDs for management. Members see an event identifier. Invite preview includes the public event summary.|Event URL contains an opaque ID. Membership is checked independently. Cross-event and wrong-role reads denied in test_service.py.|
|Invitation|Organizer and anyone they share with|New links use a fragment. Preview posts a body. The clipboard, browser history and people forwarding the link remain risks. A valid invited account sees title, description, budget, dates and counts. Avoid private text in these fields. Removal by the organizer rotates the code. See S03.|
|Own gift ideas and notes|Owner and the currently assigned giver after reveal|Private event record. Tests compare role projections and 10 separate reveals. No automatic product lookup. A former recipient or giver may remember earlier disclosures.|
|Assignment set|Backend only through normal application workflows|The reveal response contains the caller's recipient name, wish and version. No member can query a target giver. No full set in UI, audit, or API. Small groups, selected restrictions or collusion can allow deductions.|
|Gift tracking|Outgoing state to the giver and counts to the organizer|Member record and aggregate. Changes in small groups may be inferable.|
|Tokens and session state|Same-origin application and authentication services|Tab storage. A sampled local reveal had only the session key and empty localStorage. New event retries temporarily use a random pendingCreate value. Application JSON responses carry no-store. Browser extensions and compromised same-origin scripts remain risks.|
|Audit rows|Trusted operators|Actor ID, operation, timestamp, revision, version and optional changed count. Tests check for matching or wishlist fields. Retain only for an approved period.|
|Images and telemetry|Same-origin static resources|One photo, two sizes. No uploads, tracking pixels, third-party fonts, advertising scripts or analytics calls observed. Product navigation is user initiated.|

## Release controls

Disable API body, bearer, clipboard and invite logging. Review the actual CDN, Gateway and CloudWatch settings and access roles with staging canaries. Verify retention for profiles, events, replay receipts, audit history, staging copies and backups. A departure removes the live wishlist and membership, while completed events have no automatic expiry. Define erasure, account closure and backup aging before collecting real participant data. Logs and screenshots from the audit use disposable accounts and omit secrets. The browser network check is a sample, not a guarantee about provider logs.
