# Data integrity and recovery

**PASS on SQLite and the emulated DynamoDB paths exercised. BLOCKED for live transactions and restore.**

|Scenario|Evidence|Outcome|
|---|---|---|
|Two requests by the same organizer draw concurrently|test_revision_races uses a barrier before commit|One 200 and one 409. A second distinct organizer is not a supported role.|
|Join during closure|test_join_while_closing|One writer wins. Membership pointer agrees with roster and state.|
|Exit, removal or first reveal during draw or recovery|test_service.py and test_matching_audit.py|Conflicting revisions fail. Remaining pairs form a permutation and respect exclusions.|
|Failure of the last transaction member|test_recovery_commit_and_rollback on SQLite and Moto, before and after reveal|Event, membership and audit are unchanged after a forced failure.|
|Repeated submission and lost acknowledgement|qa_forms.py, qa_resilience.py and test_replay_after_lost_create_response|One POST for overlapping clicks. A genuine write with a dropped response followed by retry produced one exchange. Replaying another user's receipt is isolated. Different input or deleted event returns conflict.|
|Profile edited from two views|test_stale_profile and qa_resilience.py|The old view received a conflict. The first edit survived refresh.|
|Refresh after reveal and late recovery|qa_browser.py and frontend.test.tsx|A reload hides the recipient. A version mismatch suppresses stale results. A pre-reveal departure and two later exits retained 45 contiguous audit revisions. Unchanged members kept their state.|
|Backup consistency|SQLite connection backup into isolated memory|Restored event and audit count matched after a real two-writer race.|

## Recovery procedure requiring authorized staging

1. Stop writes using the approved traffic controls. Preserve evidence, identify the last consistent UTC point and check the table's actual earliest and latest restorable times. The SAM template enables point-in-time recovery and retains the table across replacement and deletion.
2. Restore into a separate restricted table. Do not overwrite the source. Reapply encryption, restricted roles, retention, PITR, alarms and any required tags. Keep both copies private.
3. In the isolated restore, compare event revisions with audit continuity. Check roster membership in both directions, invitation ownership, profile presence, receipt references and draw invariants. Compare only counts and pass/fail results outside the recovery environment.
4. Reconcile later changes with affected users, especially exits and previously revealed assignments. Replaying an old draw can expose an outdated recipient. Obtain approval for a change set updating both TABLE and the role's table ARN. Smoke-test access and data with isolated accounts before reopening traffic.
5. Roll back by pausing traffic and reverting the approved configuration if checks fail. Preserve both copies until reconciliation and authorized disposal. Document actual data loss and elapsed recovery time.

No automated point-in-time restore, traffic cutover or destructive rollback ran. The project has no promised recovery time or recovery point. SQLite's backup test cannot establish DynamoDB recovery. A write in an interrupted session can already be committed. Reload before repeating any mutation. Create retries need the same request ID. Legacy unkeyed requests and separate browser sessions do not share deduplication.
