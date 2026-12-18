# Recovering a draw

POST dropout is self-service for non-owners. Before drawing it removes the member, their wish and their rules. Before any reveal it redraws for the remaining members. The persistent everRevealed flag survives later repairs.

After disclosure, removing C from A → B → C → D → A leaves B unmatched and D free. Breadth-first search first tries B → D, then considers allowed occupied recipients and queues their displaced givers. Parent pointers reconstruct the shortest augmenting path within the affected cycle. If exhausted, a second search includes all remaining participants. This minimizes changed givers within the first feasible scope. Preserving other cycles takes priority over a shorter global repair.

backend/domain.py validates through matching.recover before writing any removal. Changed givers revert to Assigned and receive a private dashboard and event notice on their next fetch. Reveal clears their notice. Unchanged gifts retain progress. Previous disclosures and deliveries cannot be undone. An already open page needs refresh. No emails or push notifications are sent.

The aggregate, incremented assignment version and revision, removed membership pointer and audit entry commit together. Failure leaves membership intact. The organizer can delete restrictions and the member can retry. If fewer than two would remain, the event cannot continue with a new draw. Coordinate closure manually. Run pytest -k 'repair or cycle or exit or workflow' to verify.

## Revision and display checks

A dropout audit records changedCount, excluding the departed user. A changed gift receives a fresh update timestamp. Both the event detail and the individual reveal include assignmentVersion. The UI fetches event state after reveal and displays the result only for the current assignment version. A failed stale write hides a displayed match. The event revision also advances for unrelated edits. A version check cannot erase a previously viewed match or recall a delivered gift.

The independent oracle enumerates all compatible restrictions for three five-person arrangements covering a single cycle and split cycles. It compares repairs by scope first, then number of changed givers. Additional tests synchronize two departures, two draws and first reveal versus departure. Transaction tests inject failure of the last membership operation on SQLite and Moto and verify rollback, then check successful replacement, notice clearing and preservation of unchanged gifts.

The latest 11-member run included one exit before reveal and two afterward. Each surviving assignment and tracking state was compared with its prior value. See [integrity checks](DATA_INTEGRITY_REPORT.md).
