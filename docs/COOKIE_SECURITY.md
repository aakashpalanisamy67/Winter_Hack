# Essential session cookie

The API sets one essential cookie for sign-in continuity and access control. Production uses __Host-sorted with Secure, HttpOnly, SameSite=Lax, Path=/ and Max-Age=28800. Domain is omitted. Logout and rejected sessions use the same scope with Max-Age=0. The server enforces the earlier inactivity limit. Local HTTP development uses sorted_dev without Secure. No analytics or advertising cookies are introduced.

Clients include credentials. Every mutation including login requires X-Sorted set to 1 and an exact configured Origin or, when absent, the same Referer origin. The custom header forces cross-origin preflight. Credentialed CORS allows only the configured UI. See the [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

The client sends no credentials in URLs or web storage. The event creation retry key is unrelated to authentication. API responses and hosting rules specify no-store. HttpOnly limits direct cookie theft. Injected same-origin code can still issue requests, and a copied live cookie can be replayed until invalidation. Keep CSP, output escaping, TLS and log redaction in place. Do not cache authenticated responses at a CDN.
