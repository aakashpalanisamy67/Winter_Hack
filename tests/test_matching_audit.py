"""Small-group exhaustive oracles do not use the application's matcher or validator."""

from itertools import permutations, product
from random import Random

import pytest

from matching import Impossible, draw, recover


def feasible(roster, blocked):
    return [
        dict(zip(roster, order))
        for order in permutations(roster)
        if all(a != b and (a, b) not in blocked for a, b in zip(roster, order))
    ]


def subsets(edges):
    for mask in range(1 << len(edges)):
        yield {edge for index, edge in enumerate(edges) if mask & (1 << index)}


@pytest.mark.parametrize("n", [2, 3, 4])
def test_draw_all_directed_graphs(n):
    roster = tuple(range(n))
    for blocked in subsets(list(permutations(roster, 2))):
        valid = feasible(roster, blocked)
        if valid:
            assert draw(roster, blocked) in valid
        else:
            with pytest.raises(Impossible):
                draw(roster, blocked)


@pytest.mark.parametrize(
    "old",
    [
        {0: 1, 1: 2, 2: 3, 3: 4, 4: 0},
        {0: 1, 1: 0, 2: 3, 3: 4, 4: 2},
        {0: 1, 1: 2, 2: 0, 3: 4, 4: 3},
    ],
)
def test_recovery_every_compatible_graph(old):
    remaining = tuple(range(1, 5))
    cycle = set()
    x = old[0]
    while x:
        cycle.add(x)
        x = old[x]

    def cost(pairs):
        changed = {a for a, b in pairs.items() if old[a] != b}
        return (bool(changed - cycle), len(changed))

    edges = [(a, b) for a, b in permutations(remaining, 2) if old[a] != b]
    for blocked in subsets(edges):
        valid = feasible(remaining, blocked)
        if not valid:
            for seen in [True, False]:
                with pytest.raises(Impossible):
                    recover(old, 0, blocked, seen)
            continue
        new = recover(old, 0, blocked, True)
        assert new in valid and cost(new) == min(map(cost, valid))
        assert recover(old, 0, blocked, False) in valid


def test_all_supported_sizes():
    random = Random(73)
    for n in range(2, 51):
        roster = tuple(range(n))
        # Preserve a witness cycle but randomize which other edges remain legal.
        others = [
            (a, b) for a, b in product(roster, repeat=2) if a != b and b != (a + 1) % n
        ]
        for _ in range(5):
            forbidden = set(random.sample(others, min(len(others) // 2, 100)))
            pairs = draw(roster, forbidden)
            assert set(pairs) == set(pairs.values()) == set(roster)
            assert all(a != b and (a, b) not in forbidden for a, b in pairs.items())
        with pytest.raises(Impossible):
            draw(roster, {(0, b) for b in roster[1:]})


def test_duplicate_roster_rejected():
    with pytest.raises(Impossible, match="unique"):
        draw(["a", "a", "b", "c"], set())
    with pytest.raises(Impossible):
        draw([], set())
    with pytest.raises(Impossible):
        draw(["one"], set())


@pytest.mark.parametrize("n", [2, 3, 4, 5, 10, 20, 50])
def test_forced_cycle_and_no_edges(n):
    ids = list(range(n))
    edges = set(permutations(ids, 2))
    cycle = {i: (i + 1) % n for i in ids}
    assert draw(ids, edges - set(cycle.items())) == cycle
    with pytest.raises(Impossible):
        draw(ids, edges)
