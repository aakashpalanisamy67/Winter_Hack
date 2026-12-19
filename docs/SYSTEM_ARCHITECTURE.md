# System architecture

## Production design

The Vite build produces a static React application. Amplify Hosting serves dist with customHttp.yml headers and separately installed amplify-rewrites.json rules. The browser uses Amplify Auth to authenticate directly with Cognito. It sends a short-lived ID token via Fetch to the regional HTTP API. Gateway verifies signatures and JWT constraints on GET, POST, PUT, PATCH and DELETE. HTTP API handles browser preflight separately.

backend/app.py validates authorizer context including token purpose, verified email, subject and expiration. backend/domain.py authorizes each operation, validates inputs and constructs a role-specific response. backend/matching.py operates in memory. backend/store.py uses consistent reads and transactional writes to one DynamoDB table. The browser never receives table access. The SAM role allows table reads, plus puts and deletes only inside TransactWriteItems.

## State and disclosure

1. Creation enrolls the organizer and stores a conditional receipt when a request ID is supplied. A code preview precedes membership. Explicit closure is reversible until drawing, subject to the UTC deadline. Organizer removal rotates the invitation.
2. Drawing sets a complete matching and version 1. Event reads show role-specific metadata and one's own wish. Only the reveal operation returns the caller's recipient and their wish.
3. First disclosure, edits and departures compare an expected revision at commit. Before disclosure a departure redraws. After disclosure a cycle-first repair preserves as many matches as possible within the chosen scope. Private notices are fetched with event summaries.
4. Completion freezes edits. A participant can still reveal the last match. Old screens are snapshots and require refresh after other people act.

## Development boundary

Vite proxies /api to a loopback Python process. DynamoDB Local and opaque local sessions replace the cloud transports. The domain service stays the same. This mode is development-only and needs all three VITE cloud variables unset. SAM packages backend/ alone. Offline tests validate the transformed design and exercise emulated storage. The production stack has not been deployed.

Preview requests carry codes in a JSON body. Dashboard pages use ordered membership keys. Profile revisions are independent of event revisions. The production bundle narrows outbound connections to the app, stack API and regional Cognito service. See [wire contract](API_DOCUMENTATION.md) and [privacy review](DATA_PRIVACY_AUDIT.md).
