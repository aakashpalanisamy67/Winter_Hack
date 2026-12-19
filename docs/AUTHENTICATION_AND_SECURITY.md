# Authentication and security

Cognito authenticates cloud users. Lambda verifies a fresh identity once and issues an independent [server session](SESSION_MANAGEMENT.md). API Gateway handles credentialed CORS and throttling. Lambda is the authorization boundary for all five application methods. Treat changes to its dispatcher as security sensitive. Restrict direct invocation and do not log bodies, cookies or authorization headers. Only login and local development registration are public. OPTIONS belongs to the gateway.

The service checks subject membership and owner roles per event. IDs supplied in arbitrary fields cannot select a giver for reveal, wishlist edits or tracking. Organizer views contain aggregate counts. Display names default to the email portion before @ and may be changed in the profile. They are not identity proof. Small groups or restrictive rules can make matches inferable. Private records remain accessible to authorized infrastructure operators. There is no end-to-end encryption.

The production configuration specifies one HTTPS CORS origin, API throttling, DynamoDB encryption, table-scoped IAM and no-store API responses. React escapes text. Product links require HTTPS and a domain. Tabs use noopener and noreferrer. Amplify headers restrict framing and script sources. Keep invitation URLs private, since browser history and infrastructure logs may retain codes. Do not enable payload logging. 

Local development uses salted scrypt and the same session checks with DynamoDB Local. Use disposable accounts on loopback. Never deploy local.py. Default SITE is http://localhost:5173 and must match the browser origin exactly. The local account adapter has no registration email verification. Local recovery uses authenticated SMTP over TLS. See [sender setup](SETUP_GUIDE.md#local-password-recovery).

The DynamoDB role now limits PutItem and DeleteItem to TransactWriteItems using the enclosing-operation condition. See DATABASE_DOCUMENTATION.md. Organizer removal rotates the code in the same transaction. This prevents re-entry with an old invite. New invites must be shared only with intended members. The browser compares the revealed assignment version to the subsequent event read. Already displayed information remains beyond the server's control.


The client rejects redirects and times out after 30 seconds. A failed logout clears the interface and reports unconfirmed revocation. A disconnected browser cannot delete an HttpOnly cookie. Reconnect and sign out again. Until confirmed, the server session may remain usable up to its idle or absolute limit.

See [cookie and CSRF protections](COOKIE_SECURITY.md), [provider configuration](COGNITO_INTEGRATION.md) and [deployment checks](DEPLOYMENT_GUIDE.md).
