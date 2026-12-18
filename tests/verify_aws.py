"""Run with SAM translator and a local copy of the AWS DynamoDB service reference."""

import sys
from pathlib import Path
import json
from samtranslator.translator.transform import transform
from samtranslator.yaml_helper import yaml_parse

template = yaml_parse(Path("template.yaml").read_text())
# The offline translator requires packaged source syntax. No upload is performed.
template["Resources"]["Service"]["Properties"]["CodeUri"] = (
    "s3://example-local-only/service.zip"
)
out = transform(template, {"FrontendOrigin": "https://example.org"}, {})["Resources"]
spec = out["Api"]["Properties"]["Body"]
assert spec["x-amazon-apigateway-cors"]["allowOrigins"] == ["https://example.org"]
paths = spec["paths"]["/{proxy+}"]
assert set(paths) == {"get", "post", "put", "patch", "delete"}
assert spec["x-amazon-apigateway-cors"]["allowCredentials"]
print("Transformed credentialed gateway passed")
iam = json.loads(Path(sys.argv[1]).read_text())
actions = {x["Name"] for x in iam["Actions"]}
for action in iam["Actions"]:
    if action["Name"] in {"PutItem", "DeleteItem"}:
        assert "dynamodb:EnclosingOperation" in action["ActionConditionKeys"]
ops = {
    x["Name"]: {auth["Name"] for auth in x.get("AuthorizedActions", [])}
    for x in iam["Operations"]
}
assert "TransactWriteItems" not in actions
read, write = out["ServiceRole"]["Properties"]["Policies"][0]["PolicyDocument"][
    "Statement"
]
for statement in [read, write]:
    assert statement["Resource"] == {"Fn::GetAtt": ["Records", "Arn"]}
    assert all(a.split(":")[1] in actions for a in statement["Action"])
assert {a.split(":")[1] for a in read["Action"]} == {"GetItem", "BatchGetItem", "Query"}
assert (
    {a.split(":")[1] for a in write["Action"]}
    == {"PutItem", "DeleteItem"}
    <= ops["TransactWriteItems"]
)
assert write["Condition"] == {
    "StringEquals": {"dynamodb:EnclosingOperation": "TransactWriteItems"}
}
print("Generated policy matches AWS authorization catalog", iam["Version"])
