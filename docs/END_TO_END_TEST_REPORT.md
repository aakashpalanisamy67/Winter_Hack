# End-to-end result · PASS locally

The main run used 11 disposable local accounts in separate Chromium contexts, a real Vite proxy, Python HTTP server and isolated SQLite file. Earlier departure is deliberately tested before the first reveal so one group can cover both recovery paths. Names, gift text, secrets and the mapping are excluded from the evidence.

|Step|Execution and observation|Result|
|---|---|---|
|1|Registered, signed out and signed in as organizer. Ten other users registered independently|PASS|
|2|Created a future event with markup-like text, emoji, EUR and a decimal minimum|PASS|
|3|Read back persisted minimum and currency and checked escaped rendering|PASS|
|4|Copied and compared clipboard invitation to the rendered link|PASS|
|5|Five participants used links and five entered codes|PASS|
|6|Repeated join returned Already joined. Roster reached exactly 11|PASS|
|7|All 11 saved lists. Organizer removed an editor and later saved a changed idea|PASS|
|8|Applied a mutual restriction between the first two members|PASS|
|9|Escaped the confirmation dialog, then confirmed closure|PASS|
|10|Generated one complete, valid version 1 draw for 11|PASS|
|11|Validated stored key and recipient sets, self exclusions and restricted edges after each draw|PASS|
|12|After step 16, ten users revealed separately. Ten distinct recipients were observed|PASS|
|13|Each response showed its own individual assignment. API tests rejected forged identities|PASS|
|14|Each giver saw exactly one corresponding item. An intercepted HTTPS product link opened in a tab without opener or referrer|PASS|
|15|Organizer advanced through Assigned, Preparing, Ready, Sent and Received. Each value was checked in storage|PASS|
|16|One person left before disclosure. Roster shrank to ten, version 2, disclosure flag still false|PASS|
|17|Two further people left after disclosure, leaving eight|PASS|
|18|Versions advanced to 3 and 4. Changed givers had reset tracking and notices. Unchanged member records compared equal|PASS|
|19|Read 45 consecutive event revisions in the audit trail including three departures. No missing revision|PASS|
|20|Completed event and verified stored Complete state, final tracking, wishlist and dashboard|PASS|

The complementary three-account script checks the changed giver notification disappears after reveal. Separate barrier tests cover overlapping writes. See [browser evidence](evidence/browser.json).

[Additional recovery and session scenarios](REGRESSION_TEST_REPORT.md) ran separately from the 11-person scenario. The external navigation fixture never contacted a third-party product site.
