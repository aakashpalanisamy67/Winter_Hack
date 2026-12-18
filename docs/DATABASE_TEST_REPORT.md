# Database verification

All writes used disposable SQLite databases or Moto's in-memory DynamoDB service. The browser inspected only the new event's records through a read-only SQLite connection. Local application data and real AWS resources were excluded.

|Operation family|Evidence|Status|
|---|---|---|
|Create|Profile, event, invitation, enrollment and audit created in one event commit|PASS|
|Read|Consistent DynamoDB reads and matching SQLite reads checked using role projections|PASS|
|Update|Profile, event settings, private gifts and status read back|PASS|
|Delete|Removal, rule deletion and event deletion with membership and invitation cleanup|PASS|
|Query|Membership prefix for dashboard and audit prefix for history|PASS|
|Batch roster read|Organizer list includes participants' edited display names|PASS|
|Conditional writes|New key guard and stored revision comparisons reject stale state|PASS|
|Transaction and cancellation|Forced last-write failure rolled back event and audit. Structured and message-only conflict handling exercised|PASS|
|Duplicate prevention|Existing membership, duplicate rules and repeat draw rejected|PASS|
|Concurrent writes|Barrier tests cover two draws, two exits, draw versus removal or exit, and first disclosure versus exit. One commit wins and the other conflicts|PASS|
|Assignment version and consistency|Draw and three departures advanced versions 1–4. Checked complete permutations, notices, untouched records and 45 contiguous audit entries|PASS|
|Membership and references|Removed member lost access, old invitation stopped working, deleted event disappeared from dashboard|PASS|
|Live IAM-backed transactions|No authorized AWS execution. Moto does not establish service-side enforcement|BLOCKED|

The adapter-level count is eight exercised methods, get, list, names and commit on each of SQLite and Dynamo. The table instead groups behaviors into 12 local acceptance cases. tests/test_service.py checks both stores, tests/test_http_qa.py covers the loopback transport, and tests/qa_browser.py verifies individual persisted changes. See [function entries](evidence/functions.json).

The SAM transform verifies table-scoped GetItem, Query and BatchGetItem. PutItem and DeleteItem are restricted by dynamodb:EnclosingOperation to TransactWriteItems. See [the storage contract](DATABASE_DOCUMENTATION.md). Large-scale throughput, a live multi-page DynamoDB response, restore and throttling under AWS were not tested.

The follow-up suite added independent profile revisions, replay receipts, bounded keyset reads, a join-versus-close barrier and an isolated SQLite backup. [Recovery evidence](DATA_INTEGRITY_REPORT.md).
