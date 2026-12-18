# Link and redirect inventory

The [control register](BUTTON_AND_LINK_TEST_REPORT.md) lists the 16 clickable link placements. Rows below group identical targets. First-party pages ran on loopback HTTP and an intercepted HTTPS origin serving the production files. Production HTTPS, certificate ownership and actual redirect chains remain **UNVERIFIED**. The example production host is a test fixture.

|Source and control|Destination and ownership|Chain and final behavior|Assessment|
|---|---|---|---|
|Header and footer brand|/ · internal|Direct SPA navigation home|PASS|
|Home navigation|/#how, /#features, /#privacy · internal|Fragment scroll to each section|PASS|
|Header Sign In|/login · internal|Sign-in → /dashboard for a new local session|PASS|
|Header and privacy Get Started, home and dashboard Create an Event|/create · internal|Guard at same path → create form → /event/{id}|PASS|
|Home and dashboard Join an Event, Use another code|/join · internal|Guard → code → /join#code=… → confirmation → /event/{id}|PASS|
|Organizer Copy link|Current origin plus /join#code=… · internal|Fragment survives login. Legacy /join?code=… becomes fragment by history replacement. Legacy initial request can include the code.|PASS with legacy exposure|
|Header My events and event My exchanges|/dashboard · internal|Direct. Leave and deletion also return here.|PASS|
|Dashboard event cards|/event/{id} · internal|Member view or server error. A missing event stays on its error view.|PASS|
|Unknown path and logout|Fixed internal destinations|Authenticated SPA fallback → /dashboard. Sign-out → /. Unknown server paths outside rewrite rules can return 404.|PASS locally|
|Wishlist product|User-supplied external HTTPS URL|Host displayed. New tab, no opener or referrer. Only https://shop.example.org/book was used in the browser test, intercepted locally with no redirect.|PASS for browser behavior. All real domains and subsequent hops UNVERIFIED|
|Photo, icons, fonts and scripts|/winter-720.webp, /winter-1440.webp, bundled SVG and /assets/* · internal|No cross-origin load in production bundle tests|PASS|
|API transport|/api via development proxy or configured HTTPS execute-api host controlled by the deployer|Fetch rejects redirects. Preview uses POST /invites/preview. Bearer only. Older GET /invites/{code} remains for compatibility.|PASS locally, live UNVERIFIED|
|Cloud authentication|Regional HTTPS cognito-idp service operated by AWS|Amplify SDK, no hosted OAuth redirects or configurable return URL|BLOCKED for live service|

No social destinations, embedded frames, shortened marketing links or remote image imports were found in the app. Source and license references in documentation are outside the runtime. Product links require an ASCII HTTPS domain, default TLS port, no credentials and no whitespace or backslashes. Literal IPs and common local suffixes are rejected. There is no server-side product fetch or DNS resolution. Valid domains may be shorteners, redirect, resolve privately or host harmful content. Verify the displayed domain before following a link. HTTPS alone does not establish trust.
