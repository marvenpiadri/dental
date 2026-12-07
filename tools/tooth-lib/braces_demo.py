"""Pack the crowns of the upper arch 16-26 and the bracket scans seated on them into site/public/models/braces.{json,bin} for the homepage straightening demo.
Run after build.py and brackets.py. Same part format as teeth.json; every part is in its tooth's own frame (mm, origin at the neck, +y toward the bite, +z to the lip)."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
FDI = [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26]
T = ROOT / 'public/models/teeth'
tl = json.load(open(T / 'teeth.json')); tb = (T / 'teeth.bin').read_bytes()
bl = json.load(open(T / 'brackets.json')); bb = (T / 'brackets.bin').read_bytes()
out, parts = bytearray(), []
def add(src, buf, rec):
    off = len(out)
    out.extend(buf[src['pos']:src['pos'] + src['vertexCount'] * 12]); nrm = len(out)
    out.extend(buf[src['nrm']:src['nrm'] + src['vertexCount'] * 12]); idx = len(out)
    out.extend(buf[src['idx']:src['idx'] + src['indexCount'] * 2])
    while len(out) % 4: out.append(0)
    parts.append({**rec, 'vertexCount': src['vertexCount'], 'indexCount': src['indexCount'], 'pos': off, 'nrm': nrm, 'idx': idx})
for f in FDI:
    c = next(p for p in tl['parts'] if p['id'] == f'crown-{f}'); b = next(p for p in bl['parts'] if p['id'] == f'bk-{f}')
    add(c, tb, dict(id=c['id'], fdi=f, kind='crown', bounds=c['bounds'], mesial=c['mesial']))
    add(b, bb, dict(id=b['id'], fdi=f, kind='bracket', slot=b['slot'], bounds=b['bounds']))
(ROOT / 'site/public/models/braces.bin').write_bytes(out)
json.dump(dict(units='mm', note='upper arch crowns (ToothFairy3-derived library) and Dentaurum bracket scans, tooth frames', parts=parts), open(ROOT / 'site/public/models/braces.json', 'w'))
print(len(out) / 1e6, 'MB', len(parts), 'parts')
