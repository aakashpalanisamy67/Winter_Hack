import json
import local
from app import dispatch

ORIGIN = "http://localhost:5173"


def test_local_recovery(db, monkeypatch):
    sent = []
    now = 1000000
    monkeypatch.setattr(local, "clock", lambda: now)
    monkeypatch.setenv("SMTP_USERNAME", "sender@example.org")
    monkeypatch.setenv("SMTP_PASSWORD", "fixture")
    monkeypatch.setenv("SMTP_FROM", "sender@example.org")
    monkeypatch.setattr(local, "enqueue_code", lambda email, code: sent.append(code))
    email = "test@example.org"
    old = {"email": email, "password": "original-password"}
    new = {"email": email, "password": "replacement-password"}
    request = "/auth/forgot-password"
    reset = "/auth/reset-password"

    def post(path, body, origin=ORIGIN, cookie=""):
        return dispatch(db, path, "POST", json.dumps(body),
                        {"origin": origin, "x-sorted": "1", "cookie": cookie},
                        ORIGIN, lambda path, v: local.account_auth(db, path, v),
                        False, recovery=local.recover)

    cookies = [post(path, old)[2].split(";")[0] for path in ["/register", "/login"]]
    previous = db.get("account", email)
    assert post(request, {"email": email}, "https://outside.test")[0] == 403
    assert post(request, {"email": "unknown@example.org"}) == post(request, {"email": email})
    post(request, {"email": email})
    assert len(sent) == 1
    wrong = "000000" if sent[0] != "000000" else "111111"
    for _ in range(5):
        assert post(reset, dict(new, code=wrong))[0] == 400
    assert post(reset, dict(new, code=sent[0]))[0] == 400
    now += 60000
    post(request, {"email": email})
    now += 600000
    assert post(reset, dict(new, code=sent[-1]))[0] == 400
    post(request, {"email": email})
    assert len(sent) == 3
    payload = dict(new, code=sent[-1])
    assert post(reset, payload)[0] == 200
    assert post(reset, payload)[0] == 400
    updated = db.get("account", email)
    assert "reset" not in updated and previous["salt"] != updated["salt"]
    assert post("/login", old)[0] == 401
    assert post("/login", new)[0] == 200
    for cookie in cookies:
        assert post("/activity", {}, cookie=cookie)[0] == 401

def test_missing_smtp_fails_closed(monkeypatch):
    import pytest
    monkeypatch.delenv("SMTP_PASSWORD", raising=False)
    with pytest.raises(local.Error) as error:
        local.recover(None, "/auth/forgot-password", {"email": "a@example.org"})
    assert error.value.status == 503


def test_smtp_delivery(monkeypatch):
    from unittest.mock import MagicMock
    for port in ("465", "587"):
        for key, value in dict(SMTP_HOST="smtp.example.org", SMTP_PORT=port,
                               SMTP_USERNAME="fixture", SMTP_PASSWORD="secret",
                               SMTP_FROM="sender@example.org").items():
            monkeypatch.setenv(key, value)
        client = MagicMock()
        monkeypatch.setattr(local.smtplib, "SMTP_SSL" if port=="465" else "SMTP", client)
        local.deliver_code("recipient@example.org", "012345")
        smtp = client.return_value.__enter__.return_value
        if port == "587":
            assert smtp.method_calls[0][0] == "starttls"
        smtp.login.assert_called_once_with("fixture", "secret")
        message = smtp.send_message.call_args.args[0]
        assert message["To"] == "recipient@example.org"
        assert message["From"] == "sender@example.org"
        assert "012345" in message.get_content()
        assert smtp.send_message.call_args.kwargs["to_addrs"] == ["recipient@example.org"]
