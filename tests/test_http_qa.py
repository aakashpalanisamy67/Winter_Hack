"""Real HTTP requests to a disposable instance. Evidence excludes bodies and IDs."""

import hashlib, json, os, secrets, time, threading, re
from pathlib import Path
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import pytest
from local import Server, SQLite
from test_service import info


@pytest.fixture
def http(tmp_path, monkeypatch):
    monkeypatch.setenv("SITE", "http://localhost:5173")
    file = str(tmp_path / "qa.sqlite")
    monkeypatch.setenv("SORTED_DB", file)
    server = ThreadingHTTPServer(("127.0.0.1", 0), Server)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    observations = []

    def send(method, path, token=None, body=None, status=200):
        client = HTTPConnection(*server.server_address, timeout=5)
        headers = {
            "Origin": "http://localhost:5173",
            "X-Sorted": "1",
            "Content-Type": "application/json",
        }
        if token:
            headers["Cookie"] = "sorted_dev=" + token
        start = time.perf_counter()
        client.request(
            method, "/api" + path, None if body is None else json.dumps(body), headers
        )
        response = client.getresponse()
        data = json.loads(response.read())
        client.close()
        name = (
            path
            if path == "/invites/preview"
            else re.sub(
                r"/(events|participants|restrictions|invites|after)/[^/]+",
                r"/\1/{id}",
                path,
            )
        )
        observations.append(
            [
                method,
                name,
                status,
                response.status,
                round(1000 * (time.perf_counter() - start), 2),
            ]
        )
        assert (
            response.status == status
            and response.getheader("Cache-Control") == "no-store"
        )
        assert isinstance(data, dict) and (status == 200 or set(data) == {"error"})
        if status == 200 and path in ("/register", "/login"):
            assert "token" not in data
            return response.getheader("Set-Cookie").split(";")[0].split("=")[1]
        return data

    try:
        yield send, file
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
        if os.getenv("QA_OUTPUT"):
            target = Path(os.environ["QA_OUTPUT"])
            target.mkdir(exist_ok=True, parents=True)
            (target / "http.json").write_text(json.dumps(observations))


def test_http_contract(http):
    send, file = http

    def register(name):
        v = dict(email=name + "@example.org", password=secrets.token_urlsafe(18))
        key = send("POST", "/register", body=v)
        send("POST", "/register", body=v, status=400)
        send("POST", "/logout", key)
        send("GET", "/me", key, status=401)
        return send("POST", "/login", body=v)

    for bad in [
        {},
        {"email": "bad", "password": secrets.token_hex(12)},
        {"email": "a..b@e.org", "password": "secret"},
        {"email": "a@e.org", "password": ""},
        {"email": [], "password": {}},
    ]:
        for route in ("login", "register"):
            send("POST", "/" + route, body=bad, status=400)
    short_key = send("POST", "/register", body={"email": "short@e.org", "password": "x"})
    send("POST", "/logout", short_key)
    long_key = send("POST", "/register", body={"email": "long@e.org", "password": "x" * 129})
    send("POST", "/logout", long_key)
    a, b, c, d = map(register, "abcd")
    store = SQLite(file)
    assert not store.get("session", d)
    digest = hashlib.sha256(d.encode()).hexdigest()
    assert store.get("session", digest)
    store.commit([("session", digest, store.get("session", digest) | {"expires": 0})])
    for key in [None, "invalid", d]:
        send("GET", "/me", key, status=401)
    send("PATCH", "/me", a, {"revision": 0, "name": "Jane & Jo", "preferences": "❄"})
    for name in ["", "  ", "a" * 41, {}, 123]:
        send("PATCH", "/me", a, dict(name=name, preferences="", revision=1), 400)
    assert send("GET", "/me", a)["profile"]["name"] == "Jane & Jo"
    for bad in [
        dict(organizerId="b"),
        dict(minimum="-1"),
        dict(maximum="100001"),
        dict(title="x" * 81),
        dict(description=42),
        dict(capacity="51"),
        dict(currency="zzz"),
        dict(date="2099-02-30"),
        dict(deadline="2000-01-01"),
        dict(minimum="NaN"),
        dict(maximum="20.123"),
    ]:
        send("POST", "/events", a, info | bad, 400)
    p = "/events/" + send("POST", "/events", a, info)["id"]

    def detail(token=a):
        return send("GET", p, token)

    def write(verb, route, token=a, data=None, status=200):
        return send(
            verb,
            p + route,
            token,
            dict(revision=detail()["revision"]) | (data or {}),
            status,
        )

    assert not store.get("session", digest)
    assert send("GET", "/me/after/" + p[8:], a)["events"] == []
    send("GET", "/me/after/" + p[8:], status=401)
    code = detail()["code"]
    assert send("POST", "/invites/preview", b, dict(code=code))["id"] == p[8:]
    send("POST", "/invites/preview", b, dict(code="bad"), 404)
    send("POST", "/invites/preview", b, dict(userId="b"), 400)
    send("POST", "/invites/preview", status=401)
    assert send("GET", "/invites/" + code, b)["id"] == p[8:]
    send("GET", "/invites/invalid", b, status=404)
    send("POST", p + "/join", c, {}, 400)
    for key in (b, c):
        send("POST", p + "/join", key, dict(code=code))
        send("POST", p + "/join", key, dict(code=code), 409)
    write("PATCH", "", data=info | dict(description="🎁"))
    assert detail()["description"] == "🎁"
    owner, second, third = [person["id"] for person in detail()["people"]]
    rule = dict(giver=owner, recipient=second, direction="One way")
    write("POST", "/restrictions", data=rule)
    for bad in [
        rule,
        rule | {"direction": "one"},
        rule | {"giver": second},
        rule | {"giver": "unknown"},
    ]:
        write("POST", "/restrictions", data=bad, status=400)
    write("DELETE", "/restrictions/" + detail()["rules"][0]["id"])
    write("DELETE", "/participants/" + third)
    send("GET", p, c, status=403)
    write("POST", "/close")
    write("POST", "/reopen")
    send("POST", p + "/join", c, dict(code=detail()["code"]))
    item = dict(
        name="Tea",
        description="green",
        price="12.25",
        category="food",
        url="https://example.org",
    )
    wish = dict(
        items=[item], details=dict(notes="", preferred="", dislikes="", interests="")
    )
    for bad in [
        dict(url="javascript:void(0)"),
        dict(url="https://user@e.org"),
        *[
            dict(url=u)
            for u in (
                "http://shop.example.org",
                "https://localhost",
                "https://shop.local",
                "https://shop.example.org:444",
                "https://shop.example.org:/book",
                "https://shop.example.org:0443/book",
                "https://127.0.0.1",
                "file:///item",
                "data:,item",
                "https://-bad.org",
            )
        ],
        dict(price="-5"),
        dict(price="999999"),
        dict(name=" "),
        dict(price=1),
        dict(category="a" * 121),
    ]:
        write("PUT", "/my-wishlist", b, wish | dict(items=[item | bad]), 400)
    write("PUT", "/my-wishlist", b, wish)
    assert detail(b)["wish"] == wish and detail(a)["wish"] != wish
    write("POST", "/draw", b, status=403)
    write("POST", "/draw")
    write("POST", "/draw", status=409)
    write("POST", "/reveal", b, dict(assignmentVersion=999), 400)
    assert set(write("POST", "/reveal", b)) == {"match"}
    for gift in (None, 0, [], "", "Invalid"):
        write("PATCH", "/gift-status", b, dict(gift=gift), 400)
    write("PATCH", "/gift-status", b, dict(gift="Sent"))
    assert detail(b)["gift"] == "Sent"
    write("POST", "/dropout", c)
    write("POST", "/dropout", c, status=403)
    write("POST", "/complete")
    assert detail()["status"] == "Complete"
    other = "/events/" + send("POST", "/events", b, info)["id"]
    send("GET", other, a, status=403)
    send("DELETE", other, b, dict(revision=1))
    send("GET", other, b, status=404)
    for verb, suffix in [
        ("GET", ""),
        ("PATCH", ""),
        ("DELETE", ""),
        ("POST", "/dropout"),
        ("POST", "/complete"),
        ("POST", "/close"),
        ("POST", "/reopen"),
        ("POST", "/reveal"),
        ("POST", "/join"),
        ("POST", "/draw"),
        ("PUT", "/my-wishlist"),
        ("PATCH", "/gift-status"),
        ("POST", "/restrictions"),
        ("DELETE", "/restrictions/id"),
        ("DELETE", "/participants/id"),
    ]:
        send(verb, p + suffix, status=401)
    for verb, path in [
        ("GET", "/invites/" + code),
        ("PATCH", "/me"),
        ("POST", "/events"),
    ]:
        send(verb, path, status=401)
