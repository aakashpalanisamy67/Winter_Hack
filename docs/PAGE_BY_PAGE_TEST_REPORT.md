# Page and view execution

Six route patterns were discovered and opened. Several tasks share a page. The 20 rows below count distinct tested views or states rather than treating every form as a URL. PASS here covers the rendered state and observations in that row. Live cloud actions are called out separately.

|View|Route and component|Observed result|Status|
|---|---|---|---|
|Landing|/ · App, Brand, Home, Present|Licensed WebP rendered, anchors and calls to action navigated, keyboard focus visible|PASS|
|Sign-in|/login and guards · Login|Rejected invalid credentials and resumed original destination after login|PASS|
|Registration|Login / Register|New isolated account created, blank email and short password blocked|PASS|
|Forgot password|Login / Reset password|Request screen and invalid-email checks passed. Live email unavailable|BLOCKED|
|New password|Login / Set password|Recovery code entry accessible. Short input rejected. Real reset unavailable|BLOCKED|
|Verification|Login / Verify email|Empty code rejected. Cognito verification unavailable|BLOCKED|
|Resend|Login / Resend|Email field validated. Live delivery unavailable|BLOCKED|
|Empty dashboard|/dashboard · Dashboard|Registration led to empty exchange list and CTAs|PASS|
|Organizer dashboard|Dashboard, Info|Counts reflected completion, event card linked to detail|PASS|
|Participant dashboard|Dashboard, Info|Only joined events shown, affected member saw notice|PASS|
|Profile and settings|Dashboard / My profile|Blank name rejected. Name and private preference submitted and profile reloaded|PASS|
|Create|/create · Create, EventForm|Rejected inverted budget and dates. Valid title rendered as text, no injected element|PASS|
|Join code|/join · Join|Invalid format rejected, valid code navigated|PASS|
|Invitation preview|/join#code=… · Preview|Link survived login. Duplicate and invalidated invitations rejected|PASS|
|Organizer event and edit|/event/:id · Exchange, Info, EventForm|Refresh, copy, edit, close, reopen and delete worked|PASS|
|Participant event|Exchange|Confirmed state, private editing, leave and post-draw tracking available|PASS|
|Roster and restrictions|Exchange|Both selectors, direction, exclusions, remove, impossible case and draw exercised|PASS|
|Wishlist|Wishlist and Recipient|Add, edit, delete, URL rejection and private giver view exercised|PASS|
|Assignment, tracking and completion|Exchange / Recipient|Reveal, hide, product link, five gift statuses and read-only completion checked|PASS|
|Errors and fallback|useLoad and Routes|Missing event retried with 404. Unknown authenticated path redirected to dashboard. Held real GET exposed loading status|PASS|

The shared Form, Field, native dialog and disclosure components were exercised in these views. Settings live in profile and event editing. There is no standalone 404 screen, signup route, tab bar, sidebar or paginated grid. The app handles request failures inline. There is no general React render error boundary. An arbitrary component crash was not induced. See the [control register](BUTTON_AND_LINK_TEST_REPORT.md).

The dashboard also passed a 21-exchange test in two windows. The production fixture verifies direct loading of both new and legacy invitations.
