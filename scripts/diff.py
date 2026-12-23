"""Compare the working catalog against HEAD or a given Git revision."""
import json
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
rev = sys.argv[1] if len(sys.argv) > 1 else "HEAD"


def index(raw):
    rows = json.loads(raw)
    catalog = {row["key"]: row for row in rows}
    if len(rows) != len(catalog):
        raise ValueError("教学班 key 重复")
    return catalog


old = index(subprocess.check_output(["git", "show", rev + ":docs/courses.json"], cwd=root))
new = index((root / "docs/courses.json").read_bytes())
for label, keys in [("新增", new.keys() - old.keys()), ("删除", old.keys() - new.keys()),
                    ("变更", [k for k in new.keys() & old.keys() if old[k] != new[k]])]:
    print(label, len(keys))
    for key in sorted(keys):
        a, b = old.get(key, {}), new.get(key, {})
        fields = sorted(k for k in a.keys() | b.keys() if a.get(k) != b.get(k)) if a and b else []
        print(key, a.get("name", ""), "→", b.get("name", ""), *fields)
