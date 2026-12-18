from secrets import SystemRandom

rng = SystemRandom()


class Impossible(ValueError):
    pass


def check(people, forbidden, pairs):
    if (
        len(people) < 2
        or set(pairs) != set(people)
        or set(pairs.values()) != set(people)
        or any(a == b or (a, b) in forbidden for a, b in pairs.items())
    ):
        raise Impossible(
            "No complete draw. Keep at least two people and ask the organizer to relax restrictions."
        )
    return pairs


def draw(people, forbidden):
    order = list(people)
    if len(set(order)) != len(order):
        raise Impossible("Each participant must have a unique ID.")
    rng.shuffle(order)
    edges = {a: [b for b in order if a != b and (a, b) not in forbidden] for a in order}
    for options in edges.values():
        rng.shuffle(options)
    owners = {}

    def assign(a, seen):
        for b in edges[a]:
            if b in seen:
                continue
            seen.add(b)
            if b not in owners or assign(owners[b], seen):
                owners[b] = a
                return True
        return False

    for a in order:
        assign(a, set())
    return check(order, forbidden, {a: b for b, a in owners.items()})


def recover(old, leaving, forbidden, revealed):
    # Removing two incident edges leaves one unmatched giver and one free recipient.
    from collections import deque

    people = set(old) - {leaving}
    if not revealed:
        return draw(people, forbidden)
    inverse = {b: a for a, b in old.items()}
    start = inverse[leaving]
    target = old[leaving]
    cycle = set()
    a = target
    while a != leaving:
        cycle.add(a)
        a = old[a]
    for scope in (cycle, people):
        queue = deque([start])
        parent = {start: None}
        while queue:
            giver = queue.popleft()
            for recipient in scope:
                if giver == recipient or (giver, recipient) in forbidden:
                    continue
                if recipient == target:
                    pairs = {k: old[k] for k in people}
                    while giver is not None:
                        pairs[giver] = recipient
                        recipient, giver = old[giver], parent[giver]
                    return check(people, forbidden, pairs)
                other = inverse[recipient]
                if other not in parent:
                    parent[other] = giver
                    queue.append(other)
    raise Impossible(
        "Cannot repair the draw. Ask the organizer to relax restrictions or keep at least two members."
    )
