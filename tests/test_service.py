import pytest, json, boto3, time
from moto import mock_aws
from local import SQLite
from app import request, handler
from store import Dynamo
from domain import Error
from matching import draw, recover, Impossible, check


@pytest.mark.parametrize("size", [2, 4, 10, 50])
def test_draw(size):
    forbidden = {(0, 1), (1, 0), (2, 3)} if size > 2 else set()
    for _ in range(25):
        result = draw(range(size), forbidden)
        assert set(result) == set(result.values()) == set(range(size))
        assert all(a != b and (a, b) not in forbidden for a, b in result.items())


def test_impossible():
    with pytest.raises(Impossible):
        draw("abc", {("a", "b"), ("a", "c")})
    with pytest.raises(Impossible):
        recover(dict(a="b", b="a"), "b", set(), True)


@pytest.mark.parametrize("revealed", [True, False])
def test_repair(revealed):
    old = dict(zip("abcdef", "bcdafe"))
    for blocked in [set(), {("b", "d")}]:
        new = recover(old, "c", blocked, revealed)
        check("abdef", blocked, new)
        if revealed:
            assert new["e"] == "f" and new["f"] == "e"
            assert sum(new[k] != old[k] for k in new) == (3 if blocked else 1)
    if revealed:
        expanded = recover(old, "e", set(), True)
        assert sum(expanded[k] != old[k] for k in expanded) == 2


@pytest.fixture(params=["sqlite", "dynamo"])
def db(request):
    if request.param == "sqlite":
        yield SQLite(":memory:")
    else:
        with mock_aws():
            c = boto3.client("dynamodb", region_name="us-east-1")
            c.create_table(
                TableName="sorted",
                KeySchema=[
                    dict(AttributeName=k, KeyType=t)
                    for k, t in [("pk", "HASH"), ("sk", "RANGE")]
                ],
                AttributeDefinitions=[
                    dict(AttributeName=k, AttributeType="S") for k in ["pk", "sk"]
                ],
                BillingMode="PAY_PER_REQUEST",
            )
            yield Dynamo(c, "sorted")


info = dict(
    title="Club",
    description="",
    currency="USD",
    minimum="10",
    maximum="25",
    deadline="2099-01-01",
    date="2099-12-24",
    capacity="4",
)


def call(db, u, m, p, v=None, status=200):
    code, result = request(db, u, u + "@example.org", m, p, json.dumps(v or {}))
    assert code == status, result
    return result


def test_atomic(db):
    db.commit([("p", "s", {"revision": 1}, 0)])
    with pytest.raises(Error):
        db.commit([("q", "s", {"x": 1}), ("p", "s", None, 2)])
    assert db.get("p", "s") and not db.get("q", "s")


def test_workflow(db):
    def run(u, m, p="", v=None, status=200):
        return call(db, u, m, path + p, v, status)

    path = "/events/" + call(db, "a", "POST", "/events", info)["id"]
    code = run("a", "GET")["code"]
    run("z", "GET", status=403)
    run("z", "POST", "/join", {"code": "bad"}, 403)
    for u in "bcd":
        run(u, "POST", "/join", {"code": code})
    run("b", "POST", "/join", {"code": code}, 409)
    assert len(call(db, "b", "GET", "/me")["events"]) == 1

    def edit(u, m, p, status=200, **body):
        return run(u, m, p, dict(revision=run(u, "GET")["revision"], **body), status)

    edit("b", "POST", "/draw", 403)
    edit("b", "POST", "/restrictions", 403)
    edit("a", "POST", "/restrictions", giver="a", recipient="b", direction="Both ways")
    wish = dict(
        items=[], details=dict(interests="secret", preferred="", dislikes="", notes="")
    )
    edit("b", "PUT", "/my-wishlist", **wish)
    edit("a", "POST", "/draw")
    edit("a", "POST", "/draw", 409)
    edit("b", "POST", "/reveal", 400, user="c")
    edit("b", "PATCH", "/gift-status", 400, user="c", gift="Sent")
    edit("b", "PATCH", "/gift-status", gift="Sent")
    for u in "abcd":
        view = run(u, "GET")
        assert "pairs" not in view and ("secret" in json.dumps(view)) == (u == "b")
        match = edit(u, "POST", "/reveal")["match"]
        assert ("secret" in json.dumps(match)) == (match["name"] == "b")
        if u == "a":
            assert match["name"] != "b"
    stale = run("c", "GET")["revision"]
    edit("b", "POST", "/dropout")
    run("c", "POST", "/dropout", {"revision": stale}, 409)
    run("b", "GET", status=403)
    assert not call(db, "b", "GET", "/me")["events"]
    assert "secret" not in json.dumps(list(db.list("E" + path[8:], "A")))


def test_validation(db):
    for override in [
        dict(minimum="26"),
        dict(capacity="51"),
        dict(date="1999-01-01"),
        dict(title=[]),
    ]:
        call(db, "a", "POST", "/events", info | override, 400)
    call(db, "", "GET", "/me", status=401)
    assert request(db, "a", "a", "POST", "/events", "[")[0] == 400


def test_auth(monkeypatch):
    monkeypatch.setenv("CLIENT", "client")
    monkeypatch.setenv("ISSUER", "pool")
    for exp, aud in [(1, "client"), (int(time.time() + 500), "other")]:
        claims = dict(
            sub="x",
            token_use="id",
            email="a",
            email_verified=True,
            exp=exp,
            aud=aud,
            iss="pool",
        )
        assert (
            handler(
                {"requestContext": {"authorizer": {"jwt": {"claims": claims}}}}, None
            )["statusCode"]
            == 401
        )
    assert handler({}, None)["statusCode"] == 401


def test_cycle_minimum():
    from itertools import permutations

    for size in range(3, 8):
        old = {i: (i + 1) % size for i in range(size)}
        people = range(1, size)
        for blocked in [set(), {(size - 1, 1)}, {(size - 1, 1), (size - 1, 2)}]:
            costs = [
                sum(old[k] != b for k, b in zip(people, perm))
                for perm in permutations(people)
                if all(k != b and (k, b) not in blocked for k, b in zip(people, perm))
            ]
            if not costs:
                with pytest.raises(Impossible):
                    recover(old, 0, blocked, True)
            else:
                result = recover(old, 0, blocked, True)
                assert sum(old[k] != result[k] for k in result) == min(costs)


def test_closed_delete(db):
    p = "/events/" + call(db, "a", "POST", "/events", info)["id"]
    code = call(db, "a", "GET", p)["code"]
    call(db, "a", "PATCH", p, dict(info, revision=1, title="New"))
    call(db, "a", "POST", p + "/close", dict(revision=2))
    call(db, "b", "POST", p + "/join", dict(code=code), 409)
    call(db, "a", "DELETE", p, dict(revision=3))
    call(db, "a", "GET", "/invites/" + code, status=404)
    assert not call(db, "a", "GET", "/me")["events"]


def test_simultaneous_exit(tmp_path):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    file = str(tmp_path / "race.sqlite")
    db = SQLite(file)
    p = "/events/" + call(db, "a", "POST", "/events", info)["id"]
    code = call(db, "a", "GET", p)["code"]
    for u in "bcd":
        call(db, u, "POST", p + "/join", dict(code=code))
    call(db, "a", "POST", p + "/draw", dict(revision=4))
    barrier = Barrier(2)

    class Concurrent(SQLite):
        def commit(self, changes):
            barrier.wait(timeout=3)
            super().commit(changes)

    def leave(u):
        return request(
            Concurrent(file), u, u, "POST", p + "/dropout", '{"revision":5}'
        )[0]

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(leave, "bc")) == [200, 409]
    event = db.get("E" + p[8:], "D")
    assert (
        event["revision"] == 6 and event["version"] == 2 and len(event["members"]) == 3
    )
    check(event["members"], set(), event["pairs"])


def test_failed_exit_keeps_event(db):
    p = "/events/" + call(db, "a", "POST", "/events", info)["id"]
    code = call(db, "a", "GET", p)["code"]
    call(db, "b", "POST", p + "/join", dict(code=code))
    call(db, "a", "POST", p + "/draw", dict(revision=2))
    call(db, "b", "POST", p + "/dropout", dict(revision=3), 409)
    assert call(db, "b", "GET", p)["revision"] == 3


def test_profile_wishlist_and_removal(db):
    call(db, "b", "PATCH", "/me", dict(name="Bee", preferences="books", revision=0))
    p = "/events/" + call(db, "a", "POST", "/events", info)["id"]
    code = call(db, "a", "GET", p)["code"]
    call(db, "b", "POST", p + "/join", dict(code=code))
    assert "Bee" in str(call(db, "a", "GET", p)["people"])
    item = dict(
        name="Book", url="javascript:alert(1)", price="", category="", description=""
    )
    call(
        db,
        "b",
        "PUT",
        p + "/my-wishlist",
        dict(
            revision=2,
            items=[item],
            details=dict(interests="", preferred="", dislikes="", notes=""),
        ),
        400,
    )
    call(db, "a", "DELETE", p + "/participants/b", dict(revision=2))
    call(db, "b", "GET", p, status=403)


def test_lambda_success(monkeypatch):
    import app

    db = SQLite(":memory:")
    monkeypatch.setattr("app.Dynamo", lambda *args: db)
    monkeypatch.setattr(boto3, "client", lambda *args: None)
    monkeypatch.setenv("TABLE", "test")
    monkeypatch.setenv("FRONTEND_ORIGIN", "https://example.org")
    _, _, cookie = app.dispatch(
        db,
        "/login",
        "POST",
        json.dumps(dict(email="e", password="x")),
        {"origin": "https://example.org", "x-sorted": "1"},
        "https://example.org",
        lambda *_: ("user", "user@example.org"),
    )
    event = {
        "rawPath": "/me",
        "requestContext": {"http": {"method": "GET"}},
        "cookies": [cookie.split(";")[0]],
    }
    response = handler(event, None)
    assert response["statusCode"] == 200
    assert json.loads(response["body"])["profile"]["email"] == "user@example.org"
    assert handler(dict(event, cookies=[]), None)["statusCode"] == 401


def new_group(db, users="abcd"):
    path = "/events/" + call(db, users[0], "POST", "/events", info)["id"]
    code = call(db, users[0], "GET", path)["code"]
    for user in users[1:]:
        call(db, user, "POST", path + "/join", {"code": code})
    return path, code


def test_private_projections_and_role_matrix(db):
    path, code = new_group(db)

    def mutate(user, verb, suffix, body=None, status=200):
        revision = call(db, user, "GET", path)["revision"]
        return call(
            db,
            user,
            verb,
            path + suffix,
            {"revision": revision, **(body or {})},
            status,
        )

    for u in "abcd":
        mutate(
            u,
            "PUT",
            "/my-wishlist",
            {
                "items": [],
                "details": {
                    "interests": "private-" + u,
                    "preferred": "",
                    "dislikes": "",
                    "notes": "",
                },
            },
        )
    for verb, route in [
        ("PATCH", ""),
        ("DELETE", ""),
        ("POST", "/close"),
        ("POST", "/reopen"),
        ("POST", "/draw"),
        ("POST", "/complete"),
        ("POST", "/restrictions"),
        ("DELETE", "/restrictions/" + "0" * 24),
        ("DELETE", "/participants/c"),
    ]:
        mutate("b", verb, route, status=403)
    mutate("a", "POST", "/draw")
    for u in "abcd":
        for suffix in [
            "/my-assignment",
            "/recipient-wishlist",
            "/participants/b/wishlist",
            "/assignments",
            "/audit",
            "/reveal",
        ]:
            assert request(db, u, "x", "GET", path + suffix, "")[0] >= 400
        for verb, suffix in [
            ("PUT", "/my-wishlist"),
            ("PATCH", "/gift-status"),
            ("POST", "/reveal"),
        ]:
            mutate(u, verb, suffix, {"userId": "c"}, 400)
        view = call(db, u, "GET", path)
        assert "code" not in view or u == "a"
        assert "people" not in view or u == "a"
        assert set(view).isdisjoint({"pairs", "members", "match"})
        assert [x for x in "abcd" if "private-" + x in json.dumps(view)] == [u]
        assert "private-" not in json.dumps(call(db, u, "GET", "/me"))
        own = mutate(u, "POST", "/reveal")
        assert set(own) == {"match"} and set(own["match"]) == {
            "name",
            "wish",
            "assignmentVersion",
        }
        expected = db.get("E" + path[8:], "D")["pairs"][u]
        assert own["match"]["name"] == expected
        assert [x for x in "abcd" if "private-" + x in json.dumps(own)] == [expected]
        assert mutate(u, "POST", "/reveal") == own
    preview = call(db, "z", "GET", "/invites/" + code)
    assert set(preview) == set(info) | {"id", "count", "status"}
    for method, suffix in [
        ("GET", ""),
        ("POST", "/reveal"),
        ("PUT", "/my-wishlist"),
        ("PATCH", "/gift-status"),
        ("POST", "/dropout"),
    ]:
        call(db, "z", method, path + suffix, status=403)
        call(db, "", method, path + suffix, status=401)
    audit = list(db.list("E" + path[8:], "A"))
    assert not any(
        k in json.dumps(audit)
        for k in ("private-", "pairs", "recipient", "wishUpdated")
    )


def test_invite_rotation_and_close_reopen(db):
    p, code = new_group(db, "ab")
    call(db, "a", "DELETE", p + "/participants/unexpected/b", {"revision": 2}, 404)
    call(db, "a", "DELETE", p + "/participants/b", {"revision": 2})
    fresh = call(db, "a", "GET", p)
    assert fresh["code"] != code
    call(db, "b", "GET", "/invites/" + code, status=404)
    call(db, "b", "POST", p + "/join", {"code": code}, 403)
    call(db, "a", "POST", p + "/close", {"revision": 3})
    call(db, "b", "POST", p + "/join", {"code": fresh["code"]}, 409)
    call(db, "a", "POST", p + "/reopen", {"revision": 4})
    call(db, "c", "POST", p + "/join", {"code": fresh["code"]})
    call(db, "a", "POST", p + "/draw", {"revision": 6})
    call(db, "a", "POST", p + "/reopen", {"revision": 7}, 400)
    call(db, "a", "POST", p + "/complete", {"revision": 7})
    call(db, "c", "PATCH", p + "/gift-status", {"revision": 8, "gift": "Sent"}, 409)
    assert call(db, "c", "POST", p + "/reveal", {"revision": 8})["match"]["name"] == "a"


@pytest.mark.parametrize("revealed", [False, True])
def test_recovery_commit_and_rollback(db, revealed):
    p, _ = new_group(db)
    pk = "E" + p[8:]

    def mutate(u, route, verb="POST", **args):
        rev = db.get(pk, "D")["revision"]
        return call(db, u, verb, p + route, dict(args, revision=rev))

    mutate("a", "/restrictions", giver="a", recipient="b", direction="One way")
    mutate("a", "/draw")
    for u in "abcd":
        if revealed:
            mutate(u, "/reveal")
        mutate(u, "/gift-status", "PATCH", gift="Ready")
    before = db.get(pk, "D")
    history = list(db.list(pk, "A"))
    original = db.commit

    def stale(changes):
        # Force a failure on the last write, after the event and audit puts.
        original([*changes[:-1], (*changes[-1], 999)])

    db.commit = stale
    call(db, "d", "POST", p + "/dropout", {"revision": before["revision"]}, 409)
    db.commit = original
    assert db.get(pk, "D") == before
    assert list(db.list(pk, "A")) == history
    assert db.get("Ud", "M" + p[8:])
    mutate("d", "/dropout")
    after = db.get(pk, "D")
    assert after["version"] == 2 and after["revision"] == before["revision"] + 1
    assert not db.get("Ud", "M" + p[8:])
    assert set(after["members"]) == set("abc")
    check("abc", {("a", "b")}, after["pairs"])
    changed = 0
    for u in "abc":
        member = after["members"][u]
        if before["pairs"][u] == after["pairs"][u]:
            assert member == before["members"][u]
        else:
            changed += 1
            assert (
                member["notice"] and not member["seen"] and member["gift"] == "Assigned"
            )
            assert mutate(u, "/reveal")["match"]["assignmentVersion"] == 2
            assert not call(db, u, "GET", p)["notice"]
    assert changed >= 1
    log = next(row for row in db.list(pk, "A") if row["revision"] == after["revision"])
    assert log["changedCount"] == changed


@pytest.mark.parametrize("race", ["draw", "first_reveal", "draw_exit", "draw_remove"])
def test_revision_races(tmp_path, race):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    file = str(tmp_path / "lock.sqlite")
    db = SQLite(file)
    path, _ = new_group(db)
    pk = "E" + path[8:]
    if race == "first_reveal":
        call(db, "a", "POST", path + "/draw", {"revision": 4})
    before = db.get(pk, "D")
    barrier = Barrier(2)

    class Concurrent(SQLite):
        def commit(self, changes):
            barrier.wait(timeout=5)
            super().commit(changes)

    def submit(job):
        user, route = job
        return request(
            Concurrent(file),
            user,
            "x",
            "DELETE" if route.startswith("/participants/") else "POST",
            path + route,
            json.dumps({"revision": before["revision"]}),
        )

    jobs = (
        [("a", "/draw")] * 2
        if race == "draw"
        else [("a", "/reveal"), ("d", "/dropout")]
    )
    if race == "draw_exit":
        jobs = [("a", "/draw"), ("d", "/dropout")]
    if race == "draw_remove":
        jobs = [("a", "/draw"), ("a", "/participants/d")]
    with ThreadPoolExecutor(2) as pool:
        responses = list(pool.map(submit, jobs))
    assert sorted(code for code, _ in responses) == [200, 409]
    updated = db.get(pk, "D")
    assert updated["revision"] == before["revision"] + 1
    if not updated["pairs"]:
        assert (
            race in ("draw_exit", "draw_remove")
            and "d" not in updated["members"]
            and updated["version"] == 0
        )
        return
    check(updated["members"], set(), updated["pairs"])
    if race == "first_reveal":
        assert ("match" in responses[0][1]) == ("d" in updated["members"])
        assert updated.get("everRevealed", False) == ("d" in updated["members"])


def test_authorizer_rejects_incomplete_claims(monkeypatch):
    monkeypatch.setenv("ISSUER", "pool")
    monkeypatch.setenv("CLIENT", "app")
    valid = dict(
        sub="a",
        email="a@example.org",
        email_verified="true",
        token_use="id",
        iss="pool",
        aud="app",
        exp=int(time.time() + 300),
    )
    for claim in [
        None,
        {},
        [],
        *[
            {**valid, k: v}
            for k, v in [
                ("iss", "wrong"),
                ("sub", ""),
                ("email", ""),
                ("email_verified", False),
                ("token_use", "access"),
                ("exp", "oops"),
                ("exp", "0"),
                ("aud", ["app"]),
            ]
        ],
    ]:
        event = {
            "headers": {"Authorization": "Bearer untrusted"},
            "requestContext": {"authorizer": {"jwt": {"claims": claim}}},
        }
        from app import authorized

        assert not authorized(claim)
        response = handler(event, None)
        assert (
            response["statusCode"] == 401
            and response["headers"]["Cache-Control"] == "no-store"
        )


def test_conflict_without_structured_reasons():
    from types import SimpleNamespace
    from unittest.mock import Mock
    from botocore.exceptions import ClientError

    client = Mock(exceptions=SimpleNamespace(TransactionCanceledException=ClientError))
    db = Dynamo(client, "table")
    for msg, expected in [
        ("TransactionConflict", Error),
        ("ConditionalCheckFailed", Error),
        ("ValidationError", ClientError),
    ]:
        client.transact_write_items.side_effect = ClientError(
            {"Error": {"Code": "TransactionCanceledException", "Message": msg}},
            "TransactWriteItems",
        )
        with pytest.raises(expected) as result:
            db.commit([("p", "s", {"revision": 2}, 1)])
        if expected is Error:
            assert result.value.status == 409


def test_capacity_expiry_and_reactivation(db, monkeypatch):
    from datetime import datetime, UTC
    import domain

    p = "/events/" + call(db, "a", "POST", "/events", dict(info, capacity="2"))["id"]
    code = call(db, "a", "GET", p)["code"]
    call(db, "b", "POST", p + "/join", dict(code=code))
    call(db, "c", "POST", p + "/join", dict(code=code), 409)
    call(db, "b", "POST", p + "/dropout", dict(revision=2))

    class Clock:
        @staticmethod
        def now(tz):
            return datetime(2099, 1, 2, tzinfo=UTC)

    monkeypatch.setattr(domain, "datetime", Clock)
    assert call(db, "a", "GET", p)["status"] == "Closed"
    call(db, "c", "POST", p + "/join", dict(code=code), 409)
    call(db, "a", "PATCH", p, dict(info, revision=3, deadline="2099-01-02"))
    call(db, "c", "POST", p + "/join", dict(code=code))


def test_error_redaction(capsys):
    from unittest.mock import Mock

    db = Mock()
    db.get.side_effect = ValueError("confidential message")
    status, data = request(db, "a", "a", "GET", "/me", "")
    assert status == 500 and "confidential" not in str(data) + capsys.readouterr().out
    assert request(db, "a", "a", "GET", "/me", '{"target":"b"}')[0] == 400
    assert request(db, "a", "a", "POST", "/events", "a" * 20001)[0] == 413


def test_every_event_mutation_rejects_missing_stale_and_extra_fields(db):
    path, code = new_group(db)
    view = call(db, "a", "GET", path)
    rev = view["revision"]
    for verb, route in [
        ("PATCH", ""),
        ("DELETE", ""),
        ("POST", "/close"),
        ("POST", "/reopen"),
        ("DELETE", "/participants/d"),
        ("PUT", "/my-wishlist"),
        ("POST", "/restrictions"),
        ("DELETE", "/restrictions/" + "a" * 24),
        ("POST", "/draw"),
        ("POST", "/reveal"),
        ("PATCH", "/gift-status"),
        ("POST", "/dropout"),
        ("POST", "/complete"),
    ]:
        for body, status in [
            ({}, 409),
            ({"revision": True}, 409),
            ({"revision": rev - 1}, 409),
            ({"revision": rev, "userId": "b", "assignmentVersion": 123}, 400),
        ]:
            call(db, "a", verb, path + route, body, status)
        call(db, "outside", verb, path + route, {"revision": rev}, 403)
    for verb, route in [
        ("GET", "/me"),
        ("GET", path),
        ("GET", "/invites/" + code),
        ("PATCH", "/me"),
        ("POST", "/events"),
        ("POST", path + "/join"),
    ]:
        call(db, "a", verb, route, {"userId": "b"}, 400)
    assert call(db, "a", "GET", path) == view


def test_replay_after_lost_create_response(db):
    payload = info | {"requestId": "a" * 32}
    commit = db.commit

    def lost(changes):
        commit(changes)
        raise TimeoutError

    db.commit = lost
    call(db, "a", "POST", "/events", payload, 500)
    db.commit = commit
    first = call(db, "a", "POST", "/events", payload)
    assert call(db, "a", "POST", "/events", payload) == first
    call(db, "a", "POST", "/events", payload | {"title": "different"}, 409)
    assert len(call(db, "a", "GET", "/me")["events"]) == 1
    assert call(db, "b", "POST", "/events", payload) != first
    assert len(list(db.list("E" + first["id"], "A"))) == 1
    call(db, "a", "DELETE", "/events/" + first["id"], {"revision": 1})
    call(db, "a", "POST", "/events", payload, 409)


def test_stale_profile(db):
    new_group(db)
    first = call(db, "a", "GET", "/me")["profile"]
    edit = dict(name="Alice", preferences="", revision=first["revision"])
    second = call(db, "a", "PATCH", "/me", edit)
    assert second["revision"] == first["revision"] + 1
    call(db, "a", "PATCH", "/me", edit | {"name": "Other"}, 409)
    assert call(db, "a", "GET", "/me")["profile"] == second


def test_dashboard_window(db):
    ids = sorted(call(db, "a", "POST", "/events", info)["id"] for _ in range(22))
    page = call(db, "a", "GET", "/me")
    assert len(page["events"]) == 20 and page["next"] == ids[19]
    follow = "/me/after/" + page["next"]
    assert not call(db, "b", "GET", follow)["events"]
    end = call(db, "a", "GET", follow)
    assert not end["next"]
    assert [e["id"] for e in page["events"] + end["events"]] == ids


def test_join_while_closing(tmp_path):
    from threading import Barrier
    from concurrent.futures import ThreadPoolExecutor

    file = str(tmp_path / "join.sqlite")
    db = SQLite(file)
    path, code = new_group(db, "ab")
    barrier = Barrier(2)

    class Concurrent(SQLite):
        def commit(self, changes):
            barrier.wait(timeout=5)
            super().commit(changes)

    def submit(job):
        user, route, payload = job
        return request(
            Concurrent(file), user, "x", "POST", path + route, json.dumps(payload)
        )[0]

    with ThreadPoolExecutor(2) as pool:
        statuses = list(
            pool.map(
                submit,
                [("c", "/join", {"code": code}), ("a", "/close", {"revision": 2})],
            )
        )
    assert sorted(statuses) == [200, 409]
    e = db.get("E" + path[8:], "D")
    assert e["revision"] == 3
    assert (
        (e["status"] == "Open")
        == ("c" in e["members"])
        == bool(db.get("Uc", "M" + path[8:]))
    )
    restored = SQLite(":memory:")
    db.conn.backup(restored.conn)
    assert restored.get("E" + path[8:], "D") == e
    assert len(list(restored.list("E" + path[8:], "A"))) == 3
