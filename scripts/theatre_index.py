"""Rebuild the optional theatre reference index with UnityPy and a local game install.
Usage: python scripts/theatre_index.py <StreamingAssets/aa/StandaloneWindows64>
No game script text or binaries are written to the index.
"""
import json
import re
import sys
from pathlib import Path

import UnityPy

root = Path(__file__).resolve().parents[1]
data = root / "data"
catalog = json.loads((data / "gallery-manifest.json").read_text("utf-8"))
images = {item["id"] for item in catalog["items"]}
nodes = [node["id"] for act in (1, 2) for node in
         json.loads((data / f"act0{act}.json").read_text("utf-8"))["nodes"]]
bundles = sorted(Path(sys.argv[1]).glob("naninovel-scripts_assets_naninovelscripts-act*.bundle"))
if len(bundles) != 21:
    raise SystemExit(f"Expected 21 chapter bundles. Found {len(bundles)}")

# A serialized literal stores the original string and its evaluated value.
# Restrict matches to a single background command, before the next command.
command = re.compile(rb"ModifyBackgroundExtended(?=\x2d)")
literal = re.compile(rb"[\x03-\x07]\x00\x00\x00([0-9]{1,3})_([0-9]{1,3})(?=[\x00\x01])")
scripts = {}
unknown = set()
for bundle in bundles:
    for obj in UnityPy.load(str(bundle)).objects:
        if obj.type.name != "MonoBehaviour":
            continue
        match = re.fullmatch(r"Act(\d+)_Chapter(\d+)_(\w+)", obj.peek_name() or "")
        if not match:
            continue
        node = "".join(match.groups())
        refs = []
        for part in command.split(obj.get_raw_data())[1:]:
            block = part[:1450].split(b"\xea\x03\x00\x00\x00\x00\x00\x00", 1)[0]
            values = literal.findall(block)
            if len(values) != 2 or values[0] != values[1]:
                continue
            prefix = "Still" if b"Stills\0" in block[:literal.search(block).start()] else "Background"
            asset = prefix + "_%03d_%03d" % tuple(map(int, values[0]))
            if asset not in images:
                unknown.add(asset)
            elif asset not in refs:
                refs.append(asset)
        if refs:
            scripts[node] = refs

index = {key: scripts[key] for key in nodes if key in scripts}
print("Bundles", len(bundles), "nodes", len(index), "unmatched", sorted(scripts.keys() - index.keys())[:12])
print("Unknown assets", sorted(unknown)[:15])
print("Adv04", index.get("0101Adv04"))
if "Still_010_001" not in index.get("0101Adv04", []) or not any(k.startswith("02") for k in index):
    raise SystemExit("Missing reference scripts, refusing to replace index")
print("Referenced assets", len(set(scene for group in index.values() for scene in group)))
out = root / "src/features/theatre/references.json"
out.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in index.items()) + "\n}\n", encoding="utf-8")
