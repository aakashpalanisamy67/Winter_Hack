# Python service

backend/app.py validates trusted authorizer context, parses JSON, maps domain failures and returns private no-store responses. Unexpected service errors expose only a generic response. The log contains the exception class. backend/domain.py centralizes field constraints, permission checks, event transitions and output projections. backend/matching.py is independent of AWS. backend/store.py implements the DynamoDB operations. local.py provides a loopback HTTP adapter with DynamoDB Local for development.

Open registration expires at the end of the UTC deadline. An explicit close remains closed. A draw is permitted before or after closure and freezes event settings and new restrictions. Removal by organizers is pre-draw only. Participants can leave until completion when a feasible assignment remains. The organizer participates and cannot leave. Gift status is self-reported, including Received. Completion is manual and freezes updates while permitting reveal.

Sensitive requests check the persisted event revision before acting. A second check at commit prevents a race between validation and persistence. The first reveal records disclosure, so a concurrent dropout cannot unknowingly overwrite a seen draw. Profile edits use their own revision and conditional write. There is no endpoint for listing all matches or arbitrary wishlist reads.

Use python -m pytest -q for regression tests. When adding a mutation, enforce role and state, reject unknown fields, avoid private response expansion, include the audit transaction and add stale-request coverage. See API_DOCUMENTATION.md for the wire contract.

## Audit changes

GET requests reject data in the body. Organizer-only requests check role before state and revision feedback. Removal and rule deletion accept one identifier segment. An explicitly closed, unexpired event can reopen before drawing. A removed participant's old invitation is retired for the whole group. A fresh code can still be shared intentionally. This is link rotation, not a permanent account ban.

Event detail and reveal expose a numeric assignmentVersion for stale-display protection. They do not return the raw pairs, member records or audit history. Recovery updates only affected tracking records and adds an aggregate impact count to the audit. See the role and response tests in tests/test_service.py. Local HTTP requires the Bearer prefix and supports isolated test ports and data files.

Dashboard pages use a bounded query and a member-scoped cursor. A requestId on creation adds an atomic receipt. Reusing the same receipt with different data or after deletion returns 409. POST /invites/preview accepts codes in the body. The compatibility GET remains available. See [API details](API_DOCUMENTATION.md).
