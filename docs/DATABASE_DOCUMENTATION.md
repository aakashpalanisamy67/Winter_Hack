# Storage model

The Records table uses string pk and sk, a numeric rev and UTF-8 JSON body. Prefixes are concatenated directly with IDs. No scans or secondary indexes are required.

|pk|sk|Owner and contents|Access|
|---|---|---|---|
|U + subject|P|Profile with separate revision|Get, conditional put and roster batch get|
|U + subject|C + requestId|Creation receipt with id and SHA-256 input digest|Get and conditional put at creation|
|U + subject|M + event ID|Membership pointer with id|Query M prefix with pagination|
|I + random code|D|Invite pointer with id|Get for preview|
|E + event ID|D|Private event aggregate|Consistent get with backend projection|
|E + event ID|A + random ID|Actor, operation, UTC timestamp, event revision and assignment version|Operational audit only|

Member records hold join time, wish, outgoing gift, disclosure state and private change notice. Edits timestamp wish and gift updates. The event stores directed exclusion edges and one private giver-to-recipient dictionary with a common version. Only the Lambda role needs table access. A dashboard queries references then reads each event and rechecks membership. The organizer roster batches up to 50 profiles with bounded retries. Profile preferences stay private.

## Consistency and capacity

backend/store.py uses TransactWriteItems. New records require absent keys where uniqueness matters. Existing event puts and deletes compare the stored numeric revision. The same commit includes audit and any affected membership or invitation records. Event removal for 50 people takes 53 operations. Stale transactions cannot delete a newly changed roster. Profile-only edits compare the profile revision. Existing stored profiles without a body revision use 1, matching the original record rev. Unsaved profiles use 0. Development uses the same adapter against DynamoDB Local.

Each event is limited to 50 members and 100 rules. A 380000-byte JSON check leaves headroom below DynamoDB's 400 KB item limit. Replacing the full record increases write cost and contention as it grows. Dashboard queries read up to 21 membership pointers per page and fetch at most 20 events. Revisit partitioning and pagination before increasing limits.

## Retention

Leaving removes the member's wish and reference. Pre-draw deletion removes live event data and invitation. Replay receipts, completed events, profiles and separate audit entries persist without TTL. The template retains table and pool on stack deletion and enables point-in-time recovery. Backups can outlive live records. Define organizational retention, restore access and erasure procedures before production use. DynamoDB Local persists records in its configured data directory.

## Audited IAM and transaction contract

|Adapter call|Required DynamoDB actions|Scope|
|---|---|---|
|get_item|GetItem|Records table|
|batch_get_item|BatchGetItem|Records table|
|query|Query|Records table, no index|
|transact_write_items with Put and Delete|PutItem and DeleteItem|Records table with StringEquals on dynamodb:EnclosingOperation set to TransactWriteItems|

Inline ConditionExpression predicates are part of each write. There is no standalone ConditionCheck or Update member. A future new operation requires revisiting both the policy and tests. IAM does not have a separate dynamodb:TransactWriteItems action. See the [AWS transaction policy examples](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis-iam.html).

On organizer removal, the old invite pointer is deleted and a new conditional invite pointer is created in the same transaction as the membership deletion, event update and audit row. Voluntary exit leaves the invitation intact. Recovery audits add changedCount without identities of affected pairs. Gift resets update giftUpdated. Cancellation codes are handled from structured reasons or the SDK message when reasons are absent. Unknown cancellations remain internal errors. Tests force failure of the last membership write and compare the event, membership and audit records before and after rollback.

Receipts survive event deletion so a delayed retry cannot recreate a deleted event. Define an approved replay window and deletion policy before launch. [Restore procedure](DATA_INTEGRITY_REPORT.md).
