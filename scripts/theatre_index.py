"""Rebuild theatre references from the same command stream as chapter playback.

Usage: python scripts/theatre_index.py [StreamingAssets/aa/StandaloneWindows64]
Without a game directory, use the checked-in story-media.json.
"""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / 'data'
if len(sys.argv) > 1:
    from story_media import extract
    scripts = extract(Path(sys.argv[1]))
else:
    scripts = json.loads((data / 'story-media.json').read_text('utf-8'))

catalog = json.loads((data / 'gallery-manifest.json').read_text('utf-8'))
images = {item['id'] for item in catalog['items']}
index = {}
for act in ('act01', 'act02'):
    for node in json.loads((data / (act + '.json')).read_text('utf-8'))['nodes']:
        if not node.get('dialogue'):
            continue
        key = node['id']
        refs = []
        for _, _, op, asset in scripts[key]['commands']:
            if op not in ('Still', 'Background') or asset not in images:
                continue
            if asset not in refs:
                refs.append(asset)
        if refs:
            index[key] = refs

if 'Still_010_001' not in index.get('0101Adv04', []) or 'Still_520_001' not in index.get('CommonBad01', []):
    raise SystemExit('Missing reference scripts. No index written.')
print('Nodes', len(index), 'images', len({asset for refs in index.values() for asset in refs}))
out = root / 'src/features/theatre/references.json'
out.write_text('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in index.items()) + '\n}\n', encoding='utf-8')
