# Button and link register

Counts use distinct actions and placements. Repeated event cards, people and wishlist items count once per template. Shared Cancel, Confirm and Retry count once each. The 25 submit actions are included in the 40 buttons. Summaries and selectors are counted separately. Browser evidence comes from tests/browser.py, tests/qa_browser.py, tests/qa_forms.py, tests/qa_resilience.py and tests/hosting.py. References B1–B5 link to [the bug tracker](BUG_TRACKER.md).

## Buttons and submit actions

|ID|View / component|Label|Expected|Observed|Result|
|---|---|---|---|---|---|
|1|Header / App|Sign out|End session|Home shown, revoked session denied by HTTP|PASS|
|2|Login|Create an account|Open registration|Email retained after B4|PASS|
|3|Login|Forgot password?|Open reset request|Reset password form displayed in cloud build|PASS|
|4|Login|Back to sign in|Return to credentials|Sign-in form restored|PASS|
|5|Login|I have a verification code|Open confirmation|Code and email inputs displayed|PASS|
|6|Login|I have a reset code|Open new password form|Email carried over, password and code shown|PASS|
|7|Login|Resend code|Open resend form|Resend screen displayed|PASS|
|8|Login / Form|Sign in|Authenticate|Bad login rejected, valid account restored|PASS|
|9|Login / Form|Register|Enroll|Local session established. Short input blocked after B5|PASS|
|10|Login / Form|Verify email|Confirm user|Missing code blocked. Real code unavailable|BLOCKED|
|11|Login / Form|Resend|Send new email|Empty input blocked. Delivery unverified|BLOCKED|
|12|Login / Form|Reset password|Send reset code|Empty email blocked. Delivery unverified|BLOCKED|
|13|Login / Form|Set password|Confirm recovery|Blank and short credentials blocked. No live code|BLOCKED|
|14|Create / EventForm|Create event|Persist once|One event after two immediate submissions following B2|PASS|
|15|Exchange / EventForm|Save event|Update settings|New 80-character title loaded for invitee|PASS|
|16|Join|View event|Validate and preview|Bad length rejected, valid code loaded preview|PASS|
|17|Join / Preview|Confirm participation|Enroll once|Membership created, duplicate rejected|PASS|
|18|Join|Use another code|Clear failed lookup|Input restored|PASS|
|19|Dashboard|Update profile|Save identity and preferences|Blank rejected, new name displayed after reload|PASS|
|20|Wishlist|+ Add gift idea|Append editor|Item fields visible|PASS|
|21|Wishlist|Remove idea|Remove editor|Old success cleared and empty list submitted|PASS|
|22|Wishlist|Save wishlist|Replace private list|Invalid link rejected, saved edit read by giver|PASS|
|23|Exchange|Refresh event|Fetch latest state|Roster, draw and notices updated|PASS|
|24|Exchange|Reveal my recipient|Read own match|Ten unique individual reveals and private lists|PASS|
|25|Exchange|Hide recipient|Clear private panel|Reveal action restored|PASS|
|26|Exchange|Update gift|Update caller status|All five states persisted|PASS|
|27|Exchange|Copy link|Write current invitation|Clipboard value matched the link|PASS|
|28|Exchange|Close registration|Stop registration|Reopen action shown|PASS|
|29|Exchange|Reopen registration|Allow joins|Invite restored and used|PASS|
|30|Exchange|Remove|Revoke participant|Roster shrank, old invite failed|PASS|
|31|Exchange|Add restriction|Validate participants and direction|Same person rejected, mutual created two edges|PASS|
|32|Exchange|Delete rule|Remove one edge|Two rows became one and then zero|PASS|
|33|Exchange|Draw names|Atomically match|Impossible case reported, feasible draw stored|PASS|
|34|Exchange|Complete event|Freeze exchange|Status Complete, edits unavailable|PASS|
|35|Exchange|Delete event|Remove pre-draw event|Dashboard returned, deleted event HTTP read failed|PASS|
|36|Exchange|Leave event|Exit or repair|Dashboard returned, membership removed|PASS|
|37|Form / dialog|Cancel|Dismiss without write|Delete action remained available|PASS|
|38|Form / dialog|Confirm|Run pending action|Close, draw, complete, remove, delete and leave exercised. Dialog named after B3|PASS|
|39|useLoad|Retry|Retry failed fetch|Missing event returned a second 404 with retry still available|PASS|
|40|Dashboard|Load more exchanges|Read next window|20 initial cards became 21 distinct cards and the action disappeared|PASS|

## Links

|ID|View / component|Label|Expected|Observed|Result|
|---|---|---|---|---|---|
|1|Header / Brand|Secret Santa, Sorted|Home|Landing rendered|PASS|
|2|Footer / Brand|Secret Santa, Sorted|Home|Landing rendered|PASS|
|3|Header / App|How it works|#how|Section entered viewport|PASS|
|4|Header / App|Features|#features|Section entered viewport|PASS|
|5|Header / App|Privacy|#privacy|Section entered viewport|PASS|
|6|Header / App|Sign In|Login|Credentials shown|PASS|
|7|Header / App|Get Started|Guard create|Sign-in prompt appeared|PASS|
|8|Header / App|My events|Dashboard|Current totals shown|PASS|
|9|Home / hero|Create an Event|Create flow|Sign-in resumed at event form|PASS|
|10|Home / hero|Join an Event|Join flow|Guest guard shown|PASS|
|11|Home / privacy|Get Started|Create flow|Guest guard shown|PASS|
|12|Dashboard|Create an Event|Open form|Second and third events created|PASS|
|13|Dashboard|Join an Event|Code entry|Code accepted and preview loaded|PASS|
|14|Dashboard|Event card|Open selected event|Changed giver reopened Recovery club|PASS|
|15|Exchange|← My exchanges|Return to list|Dashboard loaded|PASS|
|16|Recipient|View product ↗|Open separate tab|Intercepted HTTPS destination opened with null opener and empty referrer|PASS|

## Other controls

My profile, Edit event, editable My wishlist and completed My wishlist all expanded. Currency, giver, recipient, direction and gift status selects were changed. Native date fields accepted calendar values. Escape dismissed the close dialog without changing state. Mobile uses the visible section links. No hamburger, independent X button, tab strip, sidebar, table pagination or dedicated recipient-list button exists. The wishlist opens as part of reveal. The header CTA is hidden at narrow widths where the landing CTAs remain available.
