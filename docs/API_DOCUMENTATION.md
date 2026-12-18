# HTTP API

Use the same-site HTTPS API origin, or /api through local Vite. Include cookies, JSON content type and X-Sorted set to 1. Mutations require the configured frontend Origin. Authenticated clients echo generation in X-Generation to detect account changes. This public value cannot authenticate a request.

|Method and path|Input|Result|
|---|---|---|
|POST /login|email and password|Set-Cookie and timing|
|POST /register|Local development only, email and password|Set-Cookie and timing|
|GET /session|None|Timing without renewal|
|POST /activity|Explicit interaction|Updated timing|
|POST /logout|None|Session deleted and cookie cleared|

Timing contains remaining milliseconds and generation. A missing, expired or rejected session returns 401. Origin failures return 403 and stale generations return 409. Cloud registration and recovery use Amplify.

Send GET requests without a body. Nonempty body fields are rejected. Successful operations return 200 with JSON. In the table E means /events/{24-character lowercase hexadecimal event ID}. R means the integer revision from the latest GET E. Send R as the revision field alongside all other mutation fields, including on DELETE. Creation and joins omit R. Profile changes use the separate revision from profile. Refresh after each write. Empty responses below are {}.

|Method and path|Who|Body|Success|
|---|---|---|---|
|GET /me|Account|—|profile, up to 20 member summaries in events, next cursor|
|GET /me/after/{id}|Account|—|Next page after the last membership ID|
|POST /invites/preview|Account with code|code|Invite summary|
|PATCH /me|Account|name up to 40, preferences up to 120, profile revision|Updated profile|
|POST /events|Account|Event fields and optional requestId|id, with organizer enrolled|
|GET /invites/{code}|Account with code|—|Invite summary without private fields|
|POST E/join|Account with code|code|id if open, before end of deadline, space available and new member|
|GET E|Member|—|Member summary, revision, assignmentVersion and own wish. Organizer also gets manuallyClosed, owner, code, people with id and name, rules with id and label and summary of gift counts|
|PATCH E|Organizer before draw|R and all event fields|Empty. Capacity must accommodate members|
|DELETE E|Organizer before draw|R|Empty. Deletes event, invite and references|
|POST E/close|Organizer, open state|R|Empty. Stops joins|
|POST E/reopen|Organizer, explicitly closed before draw|R|Empty. Requires deadline today or later|
|DELETE E/participants/{userId}|Organizer before draw|R|Empty. Removes a non-owner and associated rules. Replaces the invitation for everyone|
|PUT E/my-wishlist|Member|R, items and details|Empty. Replaces own wishlist|
|POST E/restrictions|Organizer before draw|R, giver and recipient member IDs, direction of One way or Both ways|Empty. Distinct members, no duplicate edges, 100 directed edges maximum|
|DELETE E/restrictions/{id}|Organizer|R|Empty. Removes one existing direction, also available to relax rules after draw|
|POST E/draw|Organizer before draw|R|Empty. Requires feasible matching and at least two members|
|POST E/reveal|Member after draw|R|match containing assignmentVersion, name and wish of caller's recipient. First reveal records disclosure|
|PATCH E/gift-status|Member after draw|R and gift|Empty. Assigned, Preparing, Ready, Sent or Received for own outgoing gift|
|POST E/dropout|Non-owner member|R|Empty. Requires feasible recovery if drawn|
|POST E/complete|Organizer after draw|R|Empty. Locks edits. Reveal remains available|

## Schemas and failure handling

Event fields are strings. Supply title (1–80), description (0–600), currency (USD, EUR, GBP, CAD, AUD, INR or NZD), minimum and maximum decimal amounts from 0 to 100000 with up to two decimal places, capacity from 2 to 50, deadline and date in YYYY-MM-DD. Minimum cannot exceed maximum. Today in UTC ≤ deadline ≤ date. A summary adds id, count and status (Open, Closed, Drawn or Complete). Member summaries add admin, gift and notice. A profile has name, email, created, preferences and revision. Invitation codes have 16 URL-safe characters.

A wish contains up to six items, each with name, description, url, price and category strings. Only name must be nonblank. Supply details with interests, preferred, dislikes and notes strings. Use empty strings for unused fields. Text is limited to 120 characters, links to 300 with an ASCII HTTPS domain, no embedded credentials, no whitespace or backslashes and default port omitted or written exactly as :443, prices to the event amount format. A saved wish must fit 4800 serialized UTF-8 bytes. New wishes start with empty items and an empty details object.

Example rule body

```json
{"revision":4,"giver":"member-a","recipient":"member-b","direction":"Both ways"}
```

Domain errors return an error string. 400 covers malformed data and invalid state, 401 missing or invalid identity, 403 role or code failure, 404 unknown resource, 409 stale revisions, duplicate or closed joins, completed events and infeasible draws, 413 bodies over 20000 bytes, 500 internal failures and 503 exhausted roster retries. Gateway failures can use message instead, including 429 throttling. On conflict reload the event and review changes before retrying. Never automatically replay a draw.


## State changes

The numeric revision guards all event writes except join, which checks the revision read by the server. assignmentVersion starts at zero, becomes one on draw and increments after a successful post-draw departure. It is a freshness marker and cannot select a recipient. A second reveal after a successful first disclosure is read-only until reassignment.

An expired deadline projects Closed even if manuallyClosed is false. Extending the deadline in this case resumes registration. An explicitly closed event additionally requires POST E/reopen. After organizer removal, fetch GET E again to obtain the new code. Old code lookup fails with 404 and joining with it returns 403. A voluntary departure does not rotate the code. No public API exposes the full draw.

## Paging and replay

GET /me returns next as a 24-character event ID or null. Send that ID in GET /me/after/{id}. Results use ascending membership keys for the authenticated account. A profile update requires its own integer revision from GET /me. An unpersisted profile starts at 0. Stale writes return 409.

POST /events accepts an optional 32-character lowercase hex requestId. Supply one random ID per intended creation and reuse it with the exact same fields after uncertain delivery. A committed replay returns the same id. Changed input or deleted event returns 409. Overlapping requests may receive a conditional conflict. Review My events before starting a new operation. The browser always sends a key. Legacy requests without it do not deduplicate. Prefer POST /invites/preview with a code string to the older GET URL.
