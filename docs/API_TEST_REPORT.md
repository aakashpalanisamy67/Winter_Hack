# API execution · 24 of 24 local contracts passed

tests/test_http_qa.py executed 182 real HTTP requests using a loopback server and temporary SQLite file. The status column lists only codes observed by that HTTP test. Each matched its expected code and returned a JSON object with no-store. Error objects contained only error. Success summaries omit identifiers and private data. Domain tests separately inspect permissions, failure behavior and data projections on SQLite and Moto.

E is /events/{eventId}. R is the current integer revision. All application endpoints require a bearer session. The local test-only authentication routes are listed last. See [field constraints and schemas](API_DOCUMENTATION.md) for body definitions.

|Method and path|Authorization|Body|Expected success|Observed response|Observed HTTP codes|Result|
|---|---|---|---|---|---|---|
|GET /me|Account|—|profile, up to 20 member summaries in events, next cursor|profile and events|200, 401|PASS|
|GET /me/after/{id}|Account|—|Next page after the last membership ID|profile and events|200, 401|PASS|
|POST /invites/preview|Account with code|code|Invite summary|invite summary|200, 400, 401, 404|PASS|
|PATCH /me|Account|name up to 40, preferences up to 120, profile revision|Updated profile|profile|200, 400, 401|PASS|
|POST /events|Account|Event fields and optional requestId|id, with organizer enrolled|id|200, 400, 401|PASS|
|GET /invites/{code}|Account with code|—|Invite summary without private fields|invite summary|200, 401, 404|PASS|
|POST E/join|Account with code|code|id if open, before end of deadline, space available and new member|id|200, 400, 401, 409|PASS|
|GET E|Member|—|Member summary, revision, assignmentVersion and own wish. Organizer also gets manuallyClosed, owner, code, people with id and name, rules with id and label and summary of gift counts|member detail with role projection|200, 401, 403, 404|PASS|
|PATCH E|Organizer before draw|R and all event fields|Empty. Capacity must accommodate members|{}|200, 401|PASS|
|DELETE E|Organizer before draw|R|Empty. Deletes event, invite and references|{}|200, 401|PASS|
|POST E/close|Organizer, open state|R|Empty. Stops joins|{}|200, 401|PASS|
|POST E/reopen|Organizer, explicitly closed before draw|R|Empty. Requires deadline today or later|{}|200, 401|PASS|
|DELETE E/participants/{userId}|Organizer before draw|R|Empty. Removes a non-owner and associated rules. Replaces the invitation for everyone|{}|200, 401|PASS|
|PUT E/my-wishlist|Member|R, items and details|Empty. Replaces own wishlist|{}|200, 400, 401|PASS|
|POST E/restrictions|Organizer before draw|R, giver and recipient member IDs, direction of One way or Both ways|Empty. Distinct members, no duplicate edges, 100 directed edges maximum|{}|200, 400, 401|PASS|
|DELETE E/restrictions/{id}|Organizer|R|Empty. Removes one existing direction, also available to relax rules after draw|{}|200, 401|PASS|
|POST E/draw|Organizer before draw|R|Empty. Requires feasible matching and at least two members|{}|200, 401, 403, 409|PASS|
|POST E/reveal|Member after draw|R|match containing assignmentVersion, name and wish of caller's recipient. First reveal records disclosure|match|200, 400, 401|PASS|
|PATCH E/gift-status|Member after draw|R and gift|Empty. Assigned, Preparing, Ready, Sent or Received for own outgoing gift|{}|200, 400, 401|PASS|
|POST E/dropout|Non-owner member|R|Empty. Requires feasible recovery if drawn|{}|200, 401, 403|PASS|
|POST E/complete|Organizer after draw|R|Empty. Locks edits. Reveal remains available|{}|200, 401|PASS|
|POST /register|Local public|email, password|token|token|200, 400|PASS|
|POST /login|Local public|email, password|token|token|200, 400|PASS|
|POST /logout|Local session|None|Empty and token revoked|{}|200|PASS|

## Additional error coverage

- The 21 application endpoints rejected missing sessions. Invalid and expired session tests used GET /me. Local sign-out deletes the specified token and is idempotent.
- On both database adapters, 13 revision-controlled mutations rejected missing, stale and boolean revisions, injected identity/version fields and outsiders. Event state stayed unchanged. Other application endpoints rejected unexpected fields.
- Direct handler tests cover invalid JSON, body size, missing resources, impossible draws, stale revisions, forbidden actions, cancellation rollback and redacted internal failure. Concurrent tests exercise the service with independent database connections.
- Live AWS service codes and gateway CORS responses remain BLOCKED. Cognito operations are external SDK calls and are excluded from the 24 URL count.

[HTTP evidence](evidence/http.json) contains method, normalized path, expected status, actual status and elapsed milliseconds in each row.
