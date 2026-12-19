"""Provision the DynamoDB Records table for Secret Santa, Sorted."""

import argparse
import os
from urllib.parse import urlsplit
from botocore.config import Config

import boto3
from botocore.exceptions import ClientError


def local_client(endpoint=None, region=None):
    url = endpoint or os.getenv("DYNAMODB_ENDPOINT") or "http://127.0.0.1:8000"
    parsed = urlsplit(url)
    if (parsed.scheme != "http" or parsed.hostname not in {"localhost", "127.0.0.1"}
            or parsed.username is not None or parsed.path not in ("", "/")
            or parsed.query or parsed.fragment):
        raise ValueError("DYNAMODB_ENDPOINT must be a loopback HTTP origin")
    return boto3.client(
        "dynamodb", endpoint_url=f"http://127.0.0.1:{parsed.port or 8000}",
        region_name=region or os.getenv("AWS_REGION", "us-east-1"),
        aws_access_key_id="local", aws_secret_access_key="local",
        config=Config(proxies={}, connect_timeout=2, retries={"max_attempts": 2}),
    )


def ensure_table(client, table_name):
    """Create the DynamoDB table with pk/sk keys and TTL if it does not exist."""
    try:
        client.describe_table(TableName=table_name)
        print(f"Table '{table_name}' already exists.")
        return False
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "ResourceNotFoundException":
            raise

    client.create_table(
        TableName=table_name,
        AttributeDefinitions=[
            {"AttributeName": "pk", "AttributeType": "S"},
            {"AttributeName": "sk", "AttributeType": "S"},
        ],
        KeySchema=[
            {"AttributeName": "pk", "KeyType": "HASH"},
            {"AttributeName": "sk", "KeyType": "RANGE"},
        ],
        BillingMode="PAY_PER_REQUEST",
        SSESpecification={"Enabled": True},
    )
    client.get_waiter("table_exists").wait(TableName=table_name)
    client.update_time_to_live(
        TableName=table_name,
        TimeToLiveSpecification={"Enabled": True, "AttributeName": "ttl"},
    )
    print(f"Created DynamoDB table '{table_name}' with TTL enabled on 'ttl'.")
    return True


def main():
    parser = argparse.ArgumentParser(
        description="Create the DynamoDB table used by backend/store.py."
    )
    parser.add_argument(
        "--table",
        default=os.environ.get("TABLE", "Records"),
        help="DynamoDB table name (default: TABLE env var or 'Records').",
    )
    parser.add_argument(
        "--region",
        default=os.environ.get("AWS_REGION", "us-east-1"),
        help="AWS region (default: AWS_REGION env var or 'us-east-1').",
    )
    parser.add_argument(
        "--endpoint-url",
        default=os.environ.get("DYNAMODB_ENDPOINT"),
        help="Optional endpoint URL for DynamoDB Local (e.g. http://localhost:8000).",
    )
    args = parser.parse_args()

    ensure_table(local_client(args.endpoint_url, args.region), args.table)


if __name__ == "__main__":
    main()
