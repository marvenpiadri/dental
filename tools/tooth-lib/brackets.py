"""Seat the Dentaurum bracket and molar-tube scans on the library's crowns.

Usage: python3 brackets.py <dir-with-STLs> ...   (writes public/models/teeth/brackets.json + brackets.bin)

Scan frame: slot along y (mesiodistal), +x toward the gingiva (canine hook), +z away from the tooth, base on -z.
Tooth frame: +y toward the bite, +z to the lip. So x_scan -> -Y, y_scan -> X (hook distal on every tooth, checked), z_scan -> Z.
Each part is baked into the tooth frame at the facial axis (middle of the crown, flush on the labial surface), like the crowns.
"""
import sys, glob, json, re, pathlib
import numpy as np, trimesh, fast_simplification as fs

ROOT = pathlib.Path(__file__).resolve().parents[2] / 'public/models/teeth'
TRIS = 3000
lib = json.load(open(ROOT / 'teeth.json')); buf = (ROOT / 'teeth.bin').read_bytes()
crowns = {}
for p in lib['parts']:
    if p['kind'] != 'crown': continue
    v = np.frombuffer(buf, np.float32, p['vertexCount'] * 3, p['pos']).reshape(-1, 3)
    f = np.frombuffer(buf, np.uint16, p['indexCount'], p['idx']).reshape(-1, 3)
    crowns[p['fdi']] = trimesh.Trimesh(v, f, process=False)

R = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]], float)  # scan -> tooth, a proper rotation (det +1)
assert abs(np.linalg.det(R) - 1) < 1e-9
out, parts, off = bytearray(), [], 0
for d in sys.argv[1:]:
    for f in sorted(glob.glob(d + '/*.stl')):
        fdi = int(re.search(r'_(\d\d)_\d+-\d+-\d\d\.stl$', f).group(1))
        m = trimesh.load(f); m.merge_vertices(); m.update_faces(m.nondegenerate_faces())
        v, fc = fs.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_reduction=max(0, 1 - TRIS / len(m.faces)), agg=5)
        v = v @ R.T
        # pad centre = lowest scan-z point near the middle of the base; that is the point that touches the tooth
        centre = (np.abs(v[:, 0]) < 0.5) & (np.abs(v[:, 1]) < 0.5)
        padz = v[centre, 2].min()
        c = crowns[fdi]; b = c.bounds; h = b[1][1]
        fy = h * (0.42 if fdi % 10 >= 6 else 0.5); fx = (b[0][0] + b[1][0]) / 2
        hit, _, tri = c.ray.intersects_location([[fx, fy, b[1][2] + 5]], [[0, 0, -1]], multiple_hits=True)
        surf = hit[:, 2].max()
        n = c.face_normals[tri[np.argmax(hit[:, 2])]]
        tilt = float(np.clip(np.arctan2(n[1], n[2]), -0.35, 0.35))  # follow the crown's labial slope about the x axis
        ct, st = np.cos(tilt), np.sin(tilt)
        Rx = np.array([[1, 0, 0], [0, ct, st], [0, -st, ct]])
        place = lambda a: (a - [0, 0, padz]) @ Rx.T + [fx, fy, surf - 0.05]
        slot = place(np.array([[0, 0, 0.6]]) @ R.T)[0]  # middle of the .022 slot, where the archwire runs
        v = place(v)
        mesh = trimesh.Trimesh(v, fc, process=False); mesh.fix_normals()
        v = mesh.vertices.astype(np.float32); fc = mesh.faces.astype(np.uint16); nrm = mesh.vertex_normals.astype(np.float32)
        assert len(v) < 65536
        rec = dict(id=f'bk-{fdi}', kind='bracket', fdi=fdi, slot=slot.round(3).tolist(), vertexCount=len(v), indexCount=fc.size, pos=off)
        out += v.tobytes(); rec['nrm'] = off + v.nbytes; out += nrm.tobytes(); rec['idx'] = rec['nrm'] + nrm.nbytes; out += fc.tobytes()
        while len(out) % 4: out += b'\0'
        off = len(out); rec['bounds'] = [v.min(0).round(3).tolist(), v.max(0).round(3).tolist()]
        parts.append(rec); print(fdi, len(v), fc.shape[0], 'surf', round(float(surf), 2), 'tilt', round(tilt, 2))
(ROOT / 'brackets.bin').write_bytes(out)
json.dump(dict(units='mm', up='+y toward the bite', lip='+z', note='baked into each tooth frame at the facial axis, like the crowns', source='Dentaurum Discovery smart Roth .022 (11-15, 21-25, 31-35, 41-45) and Ortho Cast M Roth .022 molar tubes (16, 26, 36, 46), STL scans bought by the owner', parts=parts), open(ROOT / 'brackets.json', 'w'))
print(len(out) / 1e6, 'MB')
