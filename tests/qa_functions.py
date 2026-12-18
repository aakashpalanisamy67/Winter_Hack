"""Python 3.12 function-entry inventory for the real pytest run."""

from pathlib import Path
import ast
import json
import os
import sys
import pytest

root = Path.cwd()
sys.path.insert(0, str(root))
source = [root / "local.py", *(root / "backend").glob("*.py")]
found = {
    (str(path), item.lineno)
    for path in source
    for item in ast.walk(ast.parse(path.read_text()))
    if isinstance(item, ast.FunctionDef)
}
entered = {}


def record(code, offset):
    key = (code.co_filename, code.co_firstlineno)
    if key in found:
        entered[key] = Path(key[0]).name + "." + code.co_qualname
    return monitor.DISABLE


monitor = sys.monitoring
tool = monitor.PROFILER_ID
monitor.use_tool_id(tool, "QA entry inventory")
monitor.register_callback(tool, monitor.events.PY_START, record)
monitor.set_events(tool, monitor.events.PY_START)
try:
    result = pytest.main(["-q"])
finally:
    monitor.set_events(tool, 0)
    monitor.free_tool_id(tool)
out = Path(os.getenv("QA_OUTPUT", "qa-output"))
out.mkdir(exist_ok=True, parents=True)
(out / "functions.json").write_text(json.dumps(sorted(entered.values()), indent=2))
print("Function entries", len(entered), "/", len(found))
assert found == entered.keys(), found - entered.keys()
sys.exit(result)
