"""Bundle the static planner into a double-clickable, fully offline HTML file."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
docs = root / "docs"


def read(name):
    return (docs / name).read_text(encoding="utf-8")


def inline_data(name):
    # Preserve JSON semantics and prevent closing the inline script.
    data = read(name)
    json.loads(data)
    return "JSON.parse(" + json.dumps(data, ensure_ascii=False).replace("<", r"\u003c") + ")"


html = read("index.html")
model = re.sub(r"^export ", "", read("model.mjs"), flags=re.M)
app = read("app.js").split("\n", 1)[1]
start = app.index("const response=await fetch(")
end = app.index("catalog.sort(", start)
app = (app[:start] + "catalog=" + inline_data("courses.json") +
       ";curriculum=" + inline_data("curriculum.json") + ";" + app[end:])
script = model + "\n" + app
if "</script" in script.lower() or "fetch(" in script:
    raise ValueError("请检查新增的外部依赖或脚本结束标签")
html = html.replace('<link rel="stylesheet" href="./style.css">', "<style>" + read("style.css") + "</style>")
html = html.replace('<script type="module" src="./app.js"></script>', '<script type="module">' + script + '</script>')
html = html.replace("V2.1 开源版", "V2.1 离线版")
if 'src="./' in html or 'href="./' in html:
    raise ValueError("仍有外部资源")
target = root.parent / "NKU-Course-Planner-offline.html"
target.write_text(html, encoding="utf-8")
print(target)
