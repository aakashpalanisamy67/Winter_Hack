# Local setup

Use Node 24, npm and Python 3.12. Run commands from the repository root containing local.py. The local runtime uses Python's standard library. Test dependencies are separate.

```sh
npm --prefix frontend ci
python local.py
```

In another terminal in the same directory run

```sh
npm --prefix frontend run dev
```

Visit http://localhost:5173 and choose Create an Event → Create an account. Use a disposable email and unique test password of 12–128 characters. Set a public display name through My events → My profile. Use another browser context for each participant. The default local server binds 127.0.0.1:8787. Vite proxies /api. Keep both private. Stop each with Ctrl+C. The local database survives restarts.

No environment values are needed locally. Leave VITE_POOL, VITE_CLIENT and VITE_API unset. Providing any one selects cloud mode, which requires all three and a matching API CORS origin. Production builds always use cloud mode. Refer to DEPLOYMENT_GUIDE.md for HTTPS hosting. A production bundle without settings will not authenticate.

For tests

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install "pip>=26.2,<27"
python -m pip install -r requirements-dev.txt
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
cfn-lint template.yaml
python tests/browser.py
```

The last command needs both local processes plus Chromium. Set CHROMIUM to an installed executable and SITE to the Vite origin without a trailing slash if different from the defaults. Use a trusted isolated environment for this headless test. It creates three disposable accounts and three exchanges, including one that the test deletes.

For an isolated demo set SORTED_DB to a new private SQLite path outside the project before launching local.py. SORTED_PORT overrides the backend port. Set the same SORTED_PORT in both terminals so Vite forwards requests to the right process. The default ports and database name remain unchanged. See TESTING_DOCUMENTATION.md for the exact audit commands and cloud configuration smoke test.

See [the QA commands](TESTING_DOCUMENTATION.md) for the additional multi-account and validation scripts. They use a fresh disposable test database and a read-only inspection connection.

Restart both services when upgrading. The hashed local session lookup requires a new sign-in for pre-upgrade sessions. Local account passwords and existing event records are unchanged.
