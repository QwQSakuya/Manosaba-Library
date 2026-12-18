"""Extract ordered references, never script text, from local Naninovel bundles.

Usage: python scripts/story_media.py <StreamingAssets/aa/StandaloneWindows64>
Requires UnityPy 1.25.4. Output describes serialized commands, not executed paths.
"""
import hashlib
import json
import re
import struct
import sys
from pathlib import Path

import UnityPy

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
HEADER = re.compile(
    rb"[\x00-\xff]{2}\0{6}[\x02-\x70]\0{3}([A-Za-z][A-Za-z0-9_]+)\0{0,3}"
    rb"[\x02-\x70]\0{3}(Naninovel(?:\.Commands)?|WitchTrials[\w.]*|GigaCreation[\w.]+)\0{0,3}[\x02-\x70]\0{3}"
)
ACT = re.compile(r'Act(\d+)_Chapter(\d+)_(\w+)')
NAME = re.compile(rb"[\x01-\x7f]\0\0\0([a-zA-Z0-9._/-]+)")
NUMBER = re.compile(rb"[\x03-\x07]\0\0\0([0-9]{1,3})_([0-9]{1,3})(?=[\x00\x01])")
KEEP = {
    'PrintTextModified', 'PrintDebateText', 'ShowToastUI', 'AddChoice', 'StopForChoice', 'ChoiceEvidence',
    'ChoiceMapArea', 'GotoModified', 'Return', 'PlayBgm', 'PlaySfxModified', 'PlayVoice',
    'StopSfx', 'StopBgm', 'StopVoice', 'ModifyBackgroundExtended', 'HideActors',
    'HideAllActors', 'PlayMovie', 'BeginIf', 'Else', 'EndIf', 'Gosub', 'ReturnToTitle', 'Stop',
}


def commands(raw):
    headers = list(HEADER.finditer(raw))
    for i, header in enumerate(headers):
        kind = header[1].decode()
        if kind not in KEEP:
            continue
        end = headers[i + 1].start() if i + 1 < len(headers) else len(raw)
        block = raw[header.end():end]
        path = re.search(rb'(?:Act\d+_Chapter\d+|Common)/[\w]+', block)
        if not path:
            continue
        offset = (path.end() + 3) & ~3
        line = struct.unpack_from('<I', block, offset)[0]
        values = []
        for token in NAME.finditer(block):
            length = block[token.start()]
            value = token[1][:length]
            if len(value) == length and value != path[0] and value not in (b'Assembly-CSharp', b'Elringus.Naninovel.Runtime'):
                values.append(value.decode())
        yield kind, line, values, block


def first(values, pattern):
    return next((v for v in values if re.fullmatch(pattern, v)), None)


def read_script(raw, labels):
    events = []
    seen = []
    for kind, line, values, block in commands(raw):
        ref = None
        if kind in ('PrintTextModified', 'PrintDebateText', 'ShowToastUI'):
            value = next((v for v in values if v in labels), None)
            if value:
                seen.append(value)
                continue
            ref = first(values, r'Toast_\d+')
            kind = 'UnmatchedPrint'
        elif kind == 'ModifyBackgroundExtended' and b'Tricks\0' in block:
            kind = 'Trick'
            key = first(values, r'\d+_\d+_\d+')
            if key:
                ref = 'Trick_' + '_'.join(part.zfill(3) for part in key.split('_'))
        elif kind == 'ModifyBackgroundExtended':
            matches = list(NUMBER.finditer(block))
            layer = 'Still' if b'Stills\0' in block else 'Background'
            if len(matches) == 2 and matches[0].groups() == matches[1].groups():
                ref = layer + '_%03d_%03d' % tuple(map(int, matches[0].groups()))
            else:
                if b'Overlay\0' in block:
                    layer = 'Overlay'
                color = re.search(rb'#[a-fA-F0-9]{6}', block)
                ref = color[0].decode() if color else first(values, r'white|black|Transparent')
                if not ref:
                    # Layer-transform commands may not request an image change.
                    layer = 'ModifyLayer'
                    ref = first(values, r'Middle|Overlay|Front|ForeFront|Flashback|Forefront')
            kind = layer
        elif kind == 'HideActors':
            ref = first(values, r'Stills|Tricks|MainBackground[\w-]*')
            if not ref:
                continue
        elif kind in ('PlayBgm', 'StopBgm', 'PlaySfxModified', 'StopSfx'):
            aliases = list(dict.fromkeys(v for v in values if re.match(r'(?:Bgm|Sfx|Ambi|Song)_', v)))
            ref = aliases or None
        elif kind in ('PlayMovie', 'PlayVoice'):
            ref = first([s.split('/')[-1] for s in values], r'\w+_(?:Opening|Ending|\w+\d+)')
        elif kind == 'AddChoice':
            ref = first(values, r'\w+_Choice\d+|Common_Return')
        elif kind in ('BeginIf', 'ChoiceMapArea'):
            # Conditions are inert source strings. Never evaluate game expressions.
            parts = [s.decode() for s in re.findall(rb'[ -~]{3,}', block)
                     if not s.startswith((b'Act0', b'Common/', b'Assembly-CSharp', b'Elringus.'))]
            if kind == 'ChoiceMapArea':
                group = next((s for s in parts if ',' in s), None)
                ref = group.split(',') if group else None
            elif parts:
                ref = parts[0]
        elif kind in ('GotoModified', 'Gosub'):
            ref = next((v for v in reversed(values) if v.startswith('.') or '/' in v), None)
        events.append([line, len(seen), kind, ref])
    return {'prints': seen, 'commands': events}


def extract(directory):
    nodes = {}
    for act in ('act01', 'act02'):
        for node in json.loads((DATA / (act + '.json')).read_text('utf-8'))['nodes']:
            labels = [line['label'] for line in node.get('dialogue', [])]
            if labels:
                if node['id'] in nodes and nodes[node['id']] != labels:
                    raise ValueError('Ambiguous shared script: ' + node['id'])
                nodes[node['id']] = labels
    result = {}
    for bundle in sorted(directory.glob('naninovel-scripts_assets_naninovelscripts-*.bundle')):
        if not re.search(r'-(act\d+_chapter\d+_\w+|common)\.bundle$', bundle.name):
            continue
        for obj in UnityPy.load(str(bundle)).objects:
            if obj.type.name != 'MonoBehaviour':
                continue
            name = obj.peek_name() or ''
            node = ACT.sub(r'\1\2\3', name)
            if node not in nodes and not ACT.fullmatch(name):
                continue
            if node in result:
                raise ValueError('Duplicate script: ' + node)
            result[node] = read_script(obj.get_raw_data(), set(nodes.get(node, [])))
            if node not in nodes:
                result[node]['auxiliary'] = True
    missing = sorted(nodes.keys() - result.keys())
    if missing:
        raise ValueError(f'Missing {len(missing)} scripts: {missing[:10]}')
    for node, script in result.items():
        script['labelHash'] = hashlib.sha256('\n'.join(nodes.get(node, [])).encode()).hexdigest()
        if script['prints'] == nodes.get(node, []):
            # Lossless shorthand for exact matches in the corresponding legacy node.
            del script['prints']
    print('Scripts:', len(result), 'non-identical print sequences:', sum('prints' in x for x in result.values()))
    return result


if __name__ == '__main__':
    result = extract(Path(sys.argv[1]))
    sample = result['0101Adv04']
    if 'prints' in sample or not any(x[-1] == 'Still_010_001' for x in sample['commands']):
        raise ValueError('Reference scene did not match. No index written.')
    output = DATA / 'story-media.json'
    output.write_text('{\n' + ',\n'.join(
        f'  "{key}": {json.dumps(result[key], separators=(",", ":"))}' for key in sorted(result)
    ) + '\n}\n', encoding='utf-8')
