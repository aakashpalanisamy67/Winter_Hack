"""Development server only. Excluded from Lambda."""

import sys, json, sqlite3, hashlib, secrets, re, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, "backend")
from app import dispatch
from store import conflict
from domain import Error, require, uid


class SQLite:
    def __init__(self, path="sorted.sqlite"):
        self.conn = sqlite3.connect(path)
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS records(p TEXT,s TEXT,body TEXT,PRIMARY KEY(p,s))"
        )

    def get(self, p, s):
        row = self.conn.execute(
            "SELECT body FROM records WHERE p=? AND s=?", (p, s)
        ).fetchone()
        return json.loads(row[0]) if row else None

    def list(self, p, prefix, after=None, limit=None):
        return [
            json.loads(r[0])
            for r in self.conn.execute(
                "SELECT body FROM records WHERE p=? AND s LIKE ? AND s > ? ORDER BY s LIMIT ?",
                (p, prefix + "%", after or "", limit if limit is not None else -1),
            )
        ]

    def names(self, members):
        return {k: self.get("U" + k, "P")["name"] for k in members}

    def commit(self, changes):
        with self.conn:
            self.conn.execute("BEGIN IMMEDIATE")
            for p, s, v, *expected in changes:
                if expected:
                    old = self.get(p, s)
                    if (old.get("revision", 1) if old else 0) != expected[0]:
                        conflict()
                if v is None:
                    self.conn.execute("DELETE FROM records WHERE p=? AND s=?", (p, s))
                else:
                    self.conn.execute(
                        "INSERT OR REPLACE INTO records VALUES(?,?,?)",
                        (p, s, json.dumps(v)),
                    )


EMAIL_RE = re.compile(
    r"^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r"@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
)


def account_auth(db, path, v):
    email = v["email"].strip().lower()
    require(
        len(email) <= 254 and bool(EMAIL_RE.fullmatch(email)),
        "Use a valid email address",
    )
    require(
        isinstance(v.get("password"), str) and bool(v["password"]),
        "Enter a password",
    )
    account = db.get("account", email)
    salt = account["salt"] if account else uid()
    digest = hashlib.scrypt(
        v["password"].encode(), salt=salt.encode(), n=16384, r=8, p=1
    ).hex()
    if path == "/register":
        require(not account, "Email already registered")
        account = {"salt": salt, "digest": digest, "id": uid(), "email": email}
        db.commit([("account", email, account, 0)])
    require(
        account and secrets.compare_digest(account["digest"], digest),
        "Invalid credentials",
        401,
    )
    return account["id"], email


class Server(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def serve(self):
        db = SQLite(os.environ.get("SORTED_DB", "sorted.sqlite"))
        issued = None
        try:
            n = int(self.headers.get("Content-Length", "0"))
            require(0 <= n <= 20000, "Request too large", 413)
            status, data, issued = dispatch(
                db,
                self.path.removeprefix("/api"),
                self.command,
                self.rfile.read(n).decode(),
                {k.lower(): v for k, v in self.headers.items()},
                os.getenv("SITE", "http://localhost:5173"),
                lambda path, v: account_auth(db, path, v),
                False,
            )
        except Error as ex:
            status, data = ex.status, {"error": str(ex)}
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
            status, data = 400, {"error": "Invalid request"}
        except sqlite3.Error:
            status, data = (
                503,
                {
                    "error": "Local storage unavailable. Check your changes before retrying."
                },
            )
        finally:
            db.conn.close()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        if issued:
            self.send_header("Set-Cookie", issued)
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = serve


if __name__ == "__main__":
    ThreadingHTTPServer(
        ("127.0.0.1", int(os.getenv("SORTED_PORT", "8787"))), Server
    ).serve_forever()
