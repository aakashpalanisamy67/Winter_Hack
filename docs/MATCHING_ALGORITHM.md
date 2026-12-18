# Matching

backend/matching.py builds the allowed adjacency lists after excluding self and directed rules. Both ways creates two rules. SystemRandom shuffles giver order and each candidate list. This randomization does not guarantee a uniform sample of valid permutations.

The recursive search marks visited recipients separately for each giver. An occupied recipient can be taken if the previous giver finds another permitted edge. This augmenting path increases matching size by one. Each search visits each candidate edge at most once, giving O(VE) time and O(V+E) space for V participants and E eligible edges.

check compares the giver and recipient sets to the original roster and verifies each edge. Equal cardinality rules out duplicate recipients. Failure raises Impossible before persistence. A draw closes registration, initializes outgoing gifts and sets version 1. A second draw fails even with a fresh revision. Only reveal returns a match.

Run pytest -k 'draw or impossible or workflow' using the development environment. For manual testing prohibit both directions in a two-person event, observe the conflict, delete both rules and draw again.

## Independent verification

The audit retained the solver. tests/test_matching_audit.py enumerates every permutation independently and compares against every directed restriction graph for 2, 3 and 4 people (4 + 64 + 4096 graphs). Impossible graphs must raise Impossible. A second test generates five feasible restriction sets for each size 2 through 50, retaining a witness cycle, then forbids one giver's entire candidate set. These tests verify feasibility and uniqueness, without making a statistical fairness claim.

draw now explicitly rejects repeated participant IDs before constructing adjacency lists. The normal membership key already prevents this state. Regression cases cover forced cycles and fully forbidden graphs at sizes 2, 3, 4, 5, 10, 20 and 50.

The security regression retained the matching implementation and reran the independent graph oracle along with the service and browser checks. [Execution record](REGRESSION_TEST_REPORT.md).
