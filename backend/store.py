import json

from domain import Error


def conflict():
    raise Error(409, "Event changed. Refresh and try again.")


class Dynamo:
    def __init__(self, client, table):
        self.client = client
        self.table = table

    def key(self, p, s):
        return {"pk": {"S": p}, "sk": {"S": s}}

    def get(self, p, s):
        item = self.client.get_item(
            TableName=self.table, Key=self.key(p, s), ConsistentRead=True
        ).get("Item")
        return json.loads(item["body"]["S"]) if item else None

    def list(self, p, prefix, after=None, limit=None):
        options = {
            "TableName": self.table,
            "ConsistentRead": True,
            "KeyConditionExpression": "pk = :p AND begins_with(sk,:s)",
            "ExpressionAttributeValues": {":p": {"S": p}, ":s": {"S": prefix}},
        }
        if after:
            options["ExclusiveStartKey"] = self.key(p, after)
        while True:
            if limit is not None:
                options["Limit"] = limit
            page = self.client.query(**options)
            for item in page["Items"]:
                yield json.loads(item["body"]["S"])
            if limit is not None:
                limit -= len(page["Items"])
                if not limit:
                    break
            if "LastEvaluatedKey" not in page:
                break
            options["ExclusiveStartKey"] = page["LastEvaluatedKey"]

    def names(self, members):
        # A roster is bounded to 50 profiles, below the 100-key batch limit.
        import time

        pending = {
            self.table: {
                "Keys": [self.key("U" + k, "P") for k in members],
                "ConsistentRead": True,
            }
        }
        names = {}
        for delay in (0, 0.05, 0.15, 0.45):
            time.sleep(delay)
            page = self.client.batch_get_item(RequestItems=pending)
            for item in page["Responses"].get(self.table, []):
                names[item["pk"]["S"][1:]] = json.loads(item["body"]["S"])["name"]
            pending = page.get("UnprocessedKeys")
            if not pending:
                return names
        raise Error(503, "Roster unavailable. Please retry.")

    def commit(self, changes):
        ops = []
        for p, s, value, *expected in changes:
            args = {"TableName": self.table}
            if expected:
                if expected[0]:
                    args.update(
                        ConditionExpression="rev = :r",
                        ExpressionAttributeValues={":r": {"N": str(expected[0])}},
                    )
                else:
                    args.update(ConditionExpression="attribute_not_exists(pk)")
            if value is None:
                args["Key"] = self.key(p, s)
                ops.append({"Delete": args})
            else:
                args["Item"] = dict(
                    self.key(p, s),
                    body={"S": json.dumps(value, ensure_ascii=False)},
                    rev={"N": str(value.get("revision", 1))},
                )
                if p == "session":
                    args["Item"]["ttl"] = {"N": str(value["expires"] // 1000)}
                ops.append({"Put": args})
        try:
            self.client.transact_write_items(TransactItems=ops)
        except self.client.exceptions.TransactionCanceledException as ex:
            # Some SDK responses only include cancellation codes in the message.
            reasons = ex.response.get("CancellationReasons") or []
            message = ex.response.get("Error", {}).get("Message", "")
            if any(
                x.get("Code") in ("ConditionalCheckFailed", "TransactionConflict")
                for x in reasons
            ) or (
                not reasons
                and (
                    "ConditionalCheckFailed" in message
                    or "TransactionConflict" in message
                )
            ):
                conflict()
            raise
