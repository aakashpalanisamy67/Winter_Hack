# Form validation

Each distinct submit purpose counts once, including forms wrapping action buttons. The 25 submit rows correspond to buttons 8–17, 19, 22, 24, 26–36 and 40 in the [control register](BUTTON_AND_LINK_TEST_REPORT.md). The production login UI ran against local bundle files. No successful cloud password or email operation is inferred from the SDK unit doubles.

|Form|Valid and negative cases actually exercised|Status|
|---|---|---|
|Sign in|Disposable credentials, invalid email, missing password, incorrect credentials, revoked token|PASS|
|Register|New account, duplicate email, malformed and non-string email, missing and short or oversized password|PASS|
|Reset password|Empty and malformed email rejected. No real email delivery|BLOCKED|
|Set password|Missing code, invalid email and short password blocked. Real confirmation unavailable|BLOCKED|
|Verify email|Empty fields and malformed email blocked. No valid service code|BLOCKED|
|Resend|Empty and malformed email blocked. Delivery unavailable|BLOCKED|
|Load more exchanges|20 plus one distinct event. Membership IDs scoped to current account|PASS|
|Update profile|Stale revision rejected. Saved special characters and private preference. Blank, whitespace, 41 characters and wrong types rejected. Browser capped name at 40|PASS|
|Create event|Future dates, decimal budget, currency, literal markup, emoji, two native submissions, lost acknowledgement and keyed retry. Negative amount, >100000, 3 decimals, NaN, inverted range, bad calendar date, past deadline, invalid capacity, title length, wrong types and injected organizer rejected|PASS|
|Save event|Changed title and description. Uses the same server settings validator and revision requirement. Post-draw changes denied|PASS|
|View event|Malformed code rejected locally. Invalidated code produced 404. Valid code loaded preview|PASS|
|Confirm participation|Valid enrollment, missing and bad code, duplicate, closed, expired and full event cases|PASS|
|Save wishlist|Item entry, replacement, empty list, blank item name, malformed, HTTP, script, file, literal IP and data URLs, embedded credentials, negative or large or numeric price, long category and cross-user field|PASS|
|Add restriction|Mutual and one-way, self, unknown member, duplicate and wrong direction|PASS|
|Delete rule|Directed edge removal, participant denial and revision enforcement|PASS|
|Update gift|All five valid choices. Empty, null, array, number, unknown status, forged user and completed event rejected|PASS|
|Copy link|Clipboard content compared with input. No data-entry fields|PASS|
|Close registration|Confirmation and dismissal. Closed event denied joins|PASS|
|Reopen registration|Previously closed restored, participant and post-draw actions denied|PASS|
|Remove|Valid non-owner removal and stale link rejection. Wrong role and extra path segments denied|PASS|
|Draw names|Successful, duplicate, concurrent, impossible, unauthorized and too few participants|PASS|
|Reveal my recipient|Initial and repeated reveal, forged version and another user's ID rejected|PASS|
|Complete event|Completion persisted, unauthorized completion denied and later updates rejected|PASS|
|Delete event|Cancel and confirm, permission denial, membership and invitation cleanup|PASS|
|Leave event|Before and after draw, repeated exit, impossible repair, conflicts and rollback|PASS|

Native validity, maxLength, typed inputs and backend JSON validation were tested separately. The web client uses string amounts and limit values. The server validates typed input even when bypassing HTML controls. Negative cases are scoped to applicable fields. Every possible combination of invalid inputs was not enumerated. B2 covers overlapping submissions in a single form, without a global idempotency guarantee for independent requests.
