"""Bake the CC0 MakeHuman hm08 hands onto the campus walker's bind pose.

Run with Python 3, NumPy and SciPy. Inputs are the v3.9.0 student.glb and
MakeHuman's makehuman/data directory. All animation tracks, garment indices
and sole samples remain unchanged. See public/character/CREDITS.md.
"""
from pathlib import Path
from struct import pack, unpack_from
import argparse
import json

import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-10)


def components(points, triangles):
    unique, ids = np.unique(points, axis=0, return_inverse=True)
    ids = ids.reshape(-1)
    f = ids[triangles]
    graph = coo_matrix((np.ones(f.size), (f.ravel(), np.roll(f, 1, axis=1).ravel())),
                       shape=(len(unique),) * 2)
    return connected_components(graph, directed=False)[1][ids]


def hand(data, bones, joints):
    positions, faces = [], []
    body = False
    for line in (data / '3dobjs/base.obj').read_text().splitlines():
        if line.startswith('g '):
            body = line.strip() == 'g body'
        elif line.startswith('v '):
            positions.append([float(x) for x in line.split()[1:4]])
        elif body and line.startswith('f '):
            face = [int(x.split('/')[0])-1 for x in line.split()[1:]]
            faces.extend([[face[0], a, b] for a, b in zip(face[1:], face[2:])])
    xyz, faces = np.array(positions), np.array(faces)
    rig = json.loads((data / 'rigs/default.mhskel').read_text())
    weights = json.loads((data / 'rigs/default_weights.mhw').read_text())['weights']

    def src(name, part='head'):
        return xyz[rig['joints'][rig['bones'][name+'.L'][part]]].mean(0)

    def dst(name):
        return joints[bones.index(name+'_L')]

    def basis(wrist, middle, index, pinky):
        x = unit(middle-wrist)
        y = unit(np.cross(index-pinky, x))
        return np.stack([x, y, np.cross(x, y)])

    origin, end = src('wrist'), dst('hand')
    a = basis(origin, src('finger3-1'), src('finger2-1'), src('finger5-1'))
    b = basis(end, dst('middle_01'), dst('index_01'), dst('pinky_01'))
    fore = unit(origin - src('lowerarm02'))
    wrist = unit(end - dst('forearm'))
    # Constrain cross sections around the wrist to preserve palm thickness.
    source = [origin, origin - .5*fore]
    target = [end, end - .055*wrist]
    for direction in (-1, 1):
        for i in (1, 2):
            source.append(origin + direction*.29*a[i])
            target.append(end + direction*.031*b[i])
    mapping = {'wrist': 'hand', 'lowerarm02': 'forearm', 'lowerarm01': 'forearm'}
    for n in range(1, 5):
        mapping[f'metacarpal{n}'] = 'hand'
    for n, name in enumerate(['thumb', 'index', 'middle', 'ring', 'pinky'], 1):
        for phalanx in range(1, 4):
            key = f'finger{n}-{phalanx}'
            mapping[key] = f'{name}_0{phalanx}'
            source.append(src(key))
            target.append(dst(mapping[key]))
        source.append(src(key, 'tail'))
        target.append(target[-1] + unit(target[-1]-target[-2]) * [.023, .019, .021, .020, .017][n-1])

    skin = np.zeros((len(xyz), len(bones)))
    for k, v in mapping.items():
        for vertex, weight in weights[k+'.L']:
            skin[vertex, bones.index(v+'_L')] += weight
    mask = (skin.sum(axis=1) > .1) & (((xyz-origin) @ fore) > -.48)
    faces = faces[mask[faces].all(axis=1)]
    ids, faces = np.unique(faces, return_inverse=True)
    faces = faces.reshape(-1, 3)
    assert len(np.unique(components(xyz[ids], faces))) == 1
    # Warp the neutral surface into the existing finger splay and curl with a
    # thin-plate residual field. Skinning is still evaluated by the game rig.
    def align(p):
        return (p-origin) @ a.T @ b * .106 + end
    residual = RBFInterpolator(np.array(source), np.array(target)-align(source),
                               kernel='thin_plate_spline', smoothing=.017)
    p = align(xyz[ids]) + residual(xyz[ids])
    w = skin[ids]
    ji = np.argsort(-w, axis=1, kind='stable')[:, :4]
    influence = np.take_along_axis(w, ji, axis=1)
    influence = np.rint(255 * influence / influence.sum(axis=1, keepdims=True)).astype(int)
    influence[:, 0] += 255-influence.sum(axis=1)
    ji[influence == 0] = 0
    normal = np.zeros_like(p)
    x, y, z = p[faces].transpose(1, 0, 2)
    for column in faces.T:
        np.add.at(normal, column, np.cross(y-x, z-x))
    normal = unit(normal)
    tangent = unit(np.cross(normal, [0, 0, 1]))
    tint = np.full((len(ids), 4), 255)
    # Rosier fingertips and knuckles. The face selection supplies skin tone.
    fingertips = np.array(['_03_' in bones[i] for i in ji[:, 0]])
    knuckles = np.min(np.linalg.norm(p[:, None] - np.array(target[6:]), axis=2), axis=1)
    blush = np.exp(-(knuckles/.022)**2) + fingertips*.65
    tint[:, 1] -= np.rint(21*blush).astype(int)
    tint[:, 2] -= np.rint(16*blush).astype(int)
    return faces, dict(POSITION=np.rint(p*32767), NORMAL=np.rint(normal*127),
                       TANGENT=np.c_[np.rint(tangent*127), np.full(len(p), 127)],
                       TEXCOORD_0=np.zeros((len(p), 2)), JOINTS_0=ji, WEIGHTS_0=influence, COLOR_0=tint)


def bake(src, data, out):
    raw = src.read_bytes()
    size = unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    views = doc['bufferViews']
    chunks = [raw[size+28+v['byteOffset']:size+28+v['byteOffset']+v['byteLength']] for v in views]
    def array(i):
        spec = doc['accessors'][i]
        dtype = {5120:'i1', 5121:'u1', 5122:'<i2', 5123:'<u2', 5126:'<f4'}[spec['componentType']]
        assert spec.get('byteOffset', 0) == 0
        return np.frombuffer(chunks[spec['bufferView']], dtype=dtype).reshape(spec['count'], -1)

    def replace(i, values):
        spec = doc['accessors'][i]
        if 'max' in spec:
            spec['min'] = values[:, :3].min(0).tolist()
            spec['max'] = values[:, :3].max(0).tolist()
        spec['count'] = len(values)
        chunks[spec['bufferView']] = values.tobytes()

    skin = doc['skins'][0]
    bones = [doc['nodes'][i]['name'] for i in skin['joints']]
    joints = np.linalg.inv(array(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1))[:, :3, 3]
    triangles, values = hand(data, bones, joints)
    mesh = doc['meshes'][0]
    prim = mesh['primitives'][0]
    attrs = prim['attributes']
    old = array(prim['indices']).reshape(-1, 3)
    p = array(attrs['POSITION'])[:, :3]
    assert len(p) == 19731, 'Use the unmodified v3.9.0 model as the input'
    group = components(p, old)
    slots = [np.flatnonzero(group == group[seed]) for seed in (1996, 2838)]
    kept = old[~np.isin(old[:, 0], np.concatenate(slots))]
    n = len(values['POSITION'])
    assert n >= max(map(len, slots))
    total = len(p)
    faces = [kept]
    for side, indices in enumerate(slots):
        end = total + n-len(indices)
        slots[side] = np.r_[indices, np.arange(total, end)]
        total = end
        faces.append(slots[side][triangles if not side else triangles[:, ::-1]])
    assert total < 65535
    replace(prim['indices'], np.vstack(faces).astype('<u2').ravel())
    mirror = np.array([bones.index(k[:-2]+'_R') if k.endswith('_L') else i for i,k in enumerate(bones)])
    for key, i in attrs.items():
        a = array(i)
        merged = np.zeros((total, a.shape[1]), dtype=a.dtype)
        merged[:len(a)] = a
        value = values[key]
        width = value.shape[1]
        merged[slots[0], :width] = value
        if key == 'JOINTS_0':
            value = mirror[value]
        if key in ('POSITION', 'NORMAL', 'TANGENT'):
            value[:, 0] *= -1
        if key == 'TANGENT':
            value[:, 3] *= -1
        merged[slots[1], :width] = value
        replace(i, merged)
    mesh.setdefault('extras', {})['hands'] = dict(source='MakeHuman hm08', vertices=n, triangles=len(triangles))
    binary = bytearray()
    for view, buf in zip(views, chunks):
        view.update(byteOffset=len(binary), byteLength=len(buf))
        binary.extend(buf)
        binary.extend(bytes(-len(binary) % 4))
    doc['buffers'][0]['byteLength'] = len(binary)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    out.write_bytes(pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(binary), len(header), b'JSON') +
                    header + pack('<I4s', len(binary), b'BIN\0') + binary)
    print(mesh['extras']['hands'], total, 'vertices total')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('src', 'data', 'out'):
        parser.add_argument(key, type=Path)
    bake(**vars(parser.parse_args()))
