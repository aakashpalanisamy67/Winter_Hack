"""Run integration tests against disposable DynamoDB Local tables."""
import secrets
import pytest
from create_table import ensure_table, local_client
from store import Dynamo


@pytest.fixture
def new_table():
    client = local_client()
    tables = []

    def create():
        name = "test_" + secrets.token_hex(12)
        assert ensure_table(client, name)
        tables.append(name)
        return Dynamo(client, name)

    try:
        yield create
    finally:
        for name in tables:
            client.delete_table(TableName=name)
        client.close()


@pytest.fixture
def db(new_table):
    return new_table()
