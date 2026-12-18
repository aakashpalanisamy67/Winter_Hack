"""Local deployment contract. No account, token, table or network required."""

import ast
import json
import subprocess
from pathlib import Path
from cfnlint.decode import decode
import yaml

resources = decode("template.yaml")[0]["Resources"]
service = resources["Service"]["Properties"]
api = resources["Api"]["Properties"]


def test_dynamo_iam_contract():
    code = ast.parse(Path("backend/store.py").read_text())
    methods = {
        node.func.attr
        for node in ast.walk(code)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Attribute)
        and ast.unparse(node.func.value) == "self.client"
    }
    assert methods == {"get_item", "query", "batch_get_item", "transact_write_items"}
    ops = {
        node.value
        for node in ast.walk(code)
        if isinstance(node, ast.Constant)
        and node.value in ("ConditionCheck", "Put", "Update", "Delete")
    }
    assert ops == {"Put", "Delete"}
    [policy] = service["Policies"]
    read, write = policy["Statement"]
    for statement in [read, write]:
        assert statement["Effect"] == "Allow"
        assert statement["Resource"] == {"Fn::GetAtt": ["Records", "Arn"]}
    assert set(read["Action"]) == {
        "dynamodb:GetItem",
        "dynamodb:BatchGetItem",
        "dynamodb:Query",
    }
    assert set(write["Action"]) == {"dynamodb:" + op + "Item" for op in ops}
    assert write["Condition"] == {
        "StringEquals": {"dynamodb:EnclosingOperation": "TransactWriteItems"}
    }


def test_gateway_and_cognito():
    assert "Auth" not in api
    env = service["Environment"]["Variables"]
    assert env["ISSUER"] == {"Fn::GetAtt": ["Pool", "ProviderURL"]}
    assert env["CLIENT"] == {"Ref": "Client"}
    assert env["FRONTEND_ORIGIN"] == {"Ref": "FrontendOrigin"}
    assert (
        "ALLOW_USER_PASSWORD_AUTH"
        in resources["Client"]["Properties"]["ExplicitAuthFlows"]
    )
    assert resources["Client"]["Properties"]["GenerateSecret"] is False
    assert resources["Pool"]["Properties"]["AutoVerifiedAttributes"] == ["email"]
    cors = api["CorsConfiguration"]
    assert cors["AllowOrigins"] == [{"Ref": "FrontendOrigin"}]
    assert set(cors["AllowHeaders"]) == {"X-Sorted", "X-Generation", "Content-Type"}
    assert cors["AllowCredentials"]
    events = list(service["Events"].values())
    assert (
        {e["Properties"]["Method"] for e in events}
        == set(cors["AllowMethods"]) - {"OPTIONS"}
        == {"GET", "POST", "DELETE", "PUT", "PATCH"}
    )
    for event in events:
        props = event["Properties"]
        assert props["ApiId"] == {"Ref": "Api"} and "Auth" not in props
        assert props["Path"] == "/{proxy+}"
    assert service["CodeUri"] == "backend/"


def test_amplify_inputs():
    doc = yaml.safe_load(Path("amplify.yml").read_text())
    assert doc["appRoot"] == "frontend"
    build = doc["frontend"]
    assert build["artifacts"]["baseDirectory"] == "dist"
    assert build["phases"]["build"]["commands"] == [
        "node scripts/validate-cloud.mjs",
        "npm run build",
    ]
    env = {
        "VITE_POOL": "us-east-1_ABC",
        "VITE_CLIENT": "example",
        "VITE_API": "https://example.execute-api.us-east-1.amazonaws.com",
    }
    for config, ok in [
        (env, True),
        (env | {"VITE_API": "https://api.example.org"}, True),
        ({}, False),
        (env | {"VITE_API": "http://example.org"}, False),
        (env | {"VITE_POOL": "us-west-2_ABC"}, False),
    ]:
        result = subprocess.run(
            ["node", "frontend/scripts/validate-cloud.mjs"],
            env=env_path(config),
            capture_output=True,
        )
        assert (result.returncode == 0) == ok
    rules = json.loads(Path("amplify-rewrites.json").read_text())
    assert {r["source"] for r in rules} == {
        "/login",
        "/create",
        "/join",
        "/dashboard",
        "/event/<*>",
    }
    assert all(
        rule["target"] == "/index.html" and rule["status"] == "200" for rule in rules
    )
    [spec] = yaml.safe_load(Path("customHttp.yml").read_text())["customHeaders"]
    headers = {h["key"]: h["value"] for h in spec["headers"]}
    assert spec["pattern"] == "**/*"
    assert headers["Referrer-Policy"] == "no-referrer"
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]


def env_path(config):
    import os

    return {k: v for k, v in os.environ.items() if not k.startswith("VITE_")} | config
