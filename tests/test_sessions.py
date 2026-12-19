import json
import time
from types import SimpleNamespace
from unittest.mock import Mock

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

import app
from domain import Error
from local import account_auth

origin = "https://app.example.org"
headers = {"origin": origin, "x-sorted": "1"}
body = json.dumps({"email": "test@example.org", "password": "temporary-test-only"})


def send(db, path, cookie="", extra=None, payload=body):
    return app.dispatch(
        db,
        path,
        "GET" if path in ("/me", "/session") else "POST",
        "" if path in ("/me", "/session") else payload,
        headers | {"cookie": cookie} | (extra or {}),
        origin,
        lambda path, v: account_auth(db, path, v),
    )


def test_amplify_partitioned_cookie(monkeypatch):
    monkeypatch.setenv("FRONTEND_ORIGIN", "https://main.example.amplifyapp.com")
    for value in ("example", ""):
        cookie = app.cookie("__Host-sorted", value, True)
        assert "HttpOnly; Secure; SameSite=None; Partitioned" in cookie
    assert "SameSite=Lax" in app.cookie("sorted_dev", "", False)


def test_cookie_lifecycle_and_csrf(db):
    _, data, issued = send(db, "/register")
    assert set(data) == {"generation", "remaining"}
    assert issued.startswith("__Host-sorted=") and "Domain" not in issued
    for flag in ("Path=/", "Secure", "SameSite=Lax", "HttpOnly", "Max-Age=28800"):
        assert flag in issued
    old = issued.split(";")[0]
    assert send(db, "/login", payload=body.replace("temporary", "incorrect"))[0] == 401
    for extra in [
        {"origin": "https://evil.example.org"},
        {"origin": ""},
        {"x-sorted": ""},
    ]:
        for route in ("/login", "/activity", "/logout", "/events"):
            assert send(db, route, old, extra)[0] == 403
    _, _, issued = send(db, "/login", old)
    new = issued.split(";")[0]
    assert old != new
    for invalid in (
        "",
        old,
        new + "x",
        new[:-1] + ("x" if new[-1] != "x" else "y"),
        new + "; " + new,
    ):
        assert send(db, "/me", invalid, {"authorization": "Bearer " + new})[0] == 401
    assert send(db, "/activity", new, {"x-generation": data["generation"]})[0] == 409
    assert send(db, "/me", new)[0] == 200
    assert "Max-Age=0" in send(db, "/logout", new)[2]
    assert send(db, "/me", new)[0] == 401
    assert send(db, "/activity", new)[0] == 401


def test_server_idle_boundary(db, monkeypatch):
    now = 0
    monkeypatch.setattr(app, "clock", lambda: now)
    cookie = send(db, "/register")[2].split(";")[0]
    for minutes in (10, 24, 25):
        now = minutes * 60000
        assert send(db, "/me", cookie)[0] == 200
        assert send(db, "/session", cookie)[1]["remaining"] == 1800000 - now
    assert send(db, "/activity", cookie)[1]["remaining"] == 1800000
    now += 1799999
    assert send(db, "/session", cookie)[1]["remaining"] == 1
    now += 1
    status, _, clear = send(db, "/activity", cookie)
    assert status == 401 and "Max-Age=0" in clear
    assert send(db, "/me", cookie)[0] == 401
    assert not db.get("session", app.session_key({"cookie": cookie}, "__Host-sorted"))


def test_cognito_exchange(monkeypatch):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    keys = Mock()
    keys.get_signing_key_from_jwt.return_value = SimpleNamespace(key=key.public_key())
    monkeypatch.setattr(app, "signing_keys", lambda _: keys)
    monkeypatch.setenv("ISSUER", "https://issuer.example.org")
    monkeypatch.setenv("CLIENT", "client")
    provider = Mock()
    monkeypatch.setattr("boto3.client", lambda _: provider)
    claims = dict(
        iss="https://issuer.example.org",
        aud="client",
        sub="u",
        email="u@example.org",
        email_verified=True,
        token_use="id",
        iat=int(time.time()),
        exp=int(time.time()) + 300,
    )
    for change in (
        {},
        {"exp": 1},
        {"aud": "other"},
        {"iss": "other"},
        {"email_verified": False},
        {"token_use": "access"},
        {"sub": ""},
        {"bad_signature": True},
    ):
        signing = (
            key
            if "bad_signature" not in change
            else rsa.generate_private_key(public_exponent=65537, key_size=2048)
        )
        token = jwt.encode(claims | change, signing, algorithm="RS256")
        provider.initiate_auth.return_value = {
            "AuthenticationResult": {"IdToken": token, "RefreshToken": "fixture"}
        }
        if change:
            with pytest.raises(Error) as error:
                app.cognito("/login", json.loads(body))
            assert error.value.status == 401
        else:
            assert app.cognito("/login", json.loads(body)) == ("u", "u@example.org")
        provider.revoke_token.assert_called_once_with(
            ClientId="client", Token="fixture"
        )
        provider.reset_mock()


def test_logout_wins_over_pending_activity(monkeypatch, db):
    cookie = send(db, "/register")[2].split(";")[0]
    commit = db.commit

    def race(changes):
        if changes[0][2] is not None:
            assert send(db, "/logout", cookie)[0] == 200
        commit(changes)

    monkeypatch.setattr(db, "commit", race)
    assert send(db, "/activity", cookie)[0] == 401
    assert send(db, "/me", cookie)[0] == 401
