"""Seat the bracket scans on the site's own jaws (site/public/models/jaw.*) for the homepage straightening demo.
Writes site/public/models/braces.{json,bin}: per tooth 11-16, 21-26, 31-36 and 41-46 the bracket in the jaw's world frame (same as jaw.json), the tooth's frame (c, R) and the slot centre.
Run after build.py and brackets.py. world = local @ R + c, where local is the library tooth frame with its neck shift undone."""
import json, pathlib
import numpy as np
from frames import load, mesh_of, frames
from build import neck_of
ROOT = pathlib.Path(__file__).resolve().parents[2]
T = ROOT / 'public/models/teeth'
bl = json.load(open(T / 'brackets.json')); bb = (T / 'brackets.bin').read_bytes()
m, buf, parts = load(); fr = frames(parts)
upper = np.mean([fr[f]['c'] for f in fr if f < 30], axis=0); lower = np.mean([fr[f]['c'] for f in fr if f >= 30], axis=0)
to_lower = (lower - upper) / np.linalg.norm(lower - upper)
out, recs = bytearray(), []
for f in [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36]:
    R, c = fr[f]['R'], fr[f]['c']
    pos, _, _ = mesh_of(buf, parts[('tooth', f)])
    loc = (pos - c) @ R.T
    neck = neck_of(loc, f % 10); crown_c = loc[loc[:, 1] > neck][:, [0, 2]].mean(0); shift = np.array([crown_c[0], neck, crown_c[1]])
    b = next(p for p in bl['parts'] if p['fdi'] == f)
    v = np.frombuffer(bb, np.float32, b['vertexCount'] * 3, b['pos']).reshape(-1, 3).astype(np.float64)
    n = np.frombuffer(bb, np.float32, b['vertexCount'] * 3, b['nrm']).reshape(-1, 3).astype(np.float64)
    i = np.frombuffer(bb, np.uint16, b['indexCount'], b['idx'])
    w = ((v + shift) @ R + c).astype(np.float32); nw = (n @ R).astype(np.float32); slot = (np.array(b['slot']) + shift) @ R + c
    off = len(out); out += w.tobytes(); no = len(out); out += nw.tobytes(); io = len(out); out += i.tobytes()
    while len(out) % 4: out += b'\0'
    recs.append(dict(fdi=f, vertexCount=len(w), indexCount=int(i.size), pos=off, nrm=no, idx=io, slot=slot.round(3).tolist(), neck=(shift @ R + c).round(3).tolist(), c=c.round(3).tolist(), R=R.round(6).tolist(), mesial=fr[f]['mesial']))
    print(f, 'bracket world bounds', w.min(0).round(1), w.max(0).round(1), 'tooth', pos.min(0).round(1), pos.max(0).round(1))
(ROOT / 'site/public/models/braces.bin').write_bytes(out)
json.dump(dict(note='Dentaurum bracket scans in the jaw frame', down=to_lower.round(6).tolist(), teeth=recs), open(ROOT / 'site/public/models/braces.json', 'w'))
print(len(out) / 1e6, 'MB')
