"""Build an offline archive from public files only."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re

root = Path(__file__).resolve().parents[1]
notes = (root / "CHANGELOG.md").read_text(encoding="utf8")
version = re.search(r"^## (v\d+\.\d+\.\d+)", notes, re.M)[1]
target = root.parent / f"NKU-Course-Planner-{version}-offline.zip"
with ZipFile(target, "w", ZIP_DEFLATED) as bundle:
    for name in ".nojekyll index.html style.css app.js model.mjs courses.json curriculum.json".split():
        bundle.write(root / "docs" / name, "docs/" + name)
    bundle.write(root / "LICENSE", "LICENSE")
    bundle.writestr("START.txt", notes.split("## ")[1] + "\nMIT 适用于原创代码。课程与培养方案资料仅供个人选课参考，相关权利归原权利人。\n")
print(target)
