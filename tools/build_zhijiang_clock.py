"""Rebuild the Tonghuai Hall asset with Blender 5.1.

blender -b --factory-startup --python-exit-code 1 -P tools/build_zhijiang_clock.py

Metres, east/north/up. The river side is -Y (+Z in glTF), with the inscribed
facade towards the central lawn. Visual estimates, not a measured survey.
https://www.zju.edu.cn/2016/1209/c32812a1515658/page.htm
https://www.zju.edu.cn/2016/1220/c32862a359581/pagem.htm
https://www.zju.edu.cn/2019/1115/c42418a1776839/pagem.htm
https://imagepphcloud.thepaper.cn/pph/image/201/662/709.jpg
"""
from functools import lru_cache
from math import cos, sin, pi, tau, radians
import os
from pathlib import Path
from random import Random
import struct
import tempfile
import zlib

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BLEND = ROOT / 'models/ZhijiangClock.blend'
GLB = ROOT / 'public/models/zhijiang-clock.glb'
sides = (-1, 1)
rand = Random(1936)


def collection(name):
    group = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


@lru_cache(None)
def linear(rgb):
    return tuple((i / 255)**2.2 for i in bytes.fromhex(rgb)) + (1,)


def finish(name, rgb='ffffff', rough=.8, metal=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = linear(rgb)
    node = m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = m.diffuse_color
    node.inputs['Roughness'].default_value = rough
    node.inputs['Metallic'].default_value = metal
    return m


def attach(mat, node_type, output):
    nt = mat.node_tree
    node = nt.nodes.new(node_type)
    node.location = (-460, 240)
    nt.links.new(node.outputs[output], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return node


def packed(name, pixels):
    """Store a generated seamless RGB tile in both the blend and the GLB."""
    def block(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag+data))

    h, w = pixels.shape[:2]
    png = b'\x89PNG\r\n\x1a\n' + block(b'IHDR', struct.pack('>2I5B', w, h, 8, 2, 0, 0, 0))
    raw = b''.join(b'\x00'+row.tobytes() for row in np.clip(pixels, 0, 255).astype(np.uint8))
    png += block(b'IDAT', zlib.compress(raw, 9)) + block(b'IEND', b'')
    m = finish(name)
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / (name+'.png')
        path.write_bytes(png)
        img = bpy.data.images.load(str(path))
        img.pack()
        img.filepath_raw = '//' + path.name
    attach(m, 'ShaderNodeTexImage', 'Color').image = img
    return m


def brickwork():
    # 16 bricks, 32 courses. Shallow recessed joints, chipped arrises,
    # occasional dark-fired bricks and patches of pale efflorescence.
    r = np.random.default_rng(1936)
    y, x = np.indices((512, 1024))
    row, dy = divmod(y, 16)
    col, dx = divmod((x + (row % 2)*32) % 1024, 64)
    tint = r.normal(0, 10, (32, 16))[row, col]
    fleck = r.normal(0, 4, x.shape)
    chalk = 8*np.maximum(0, np.cos(x*tau/256) + np.sin(y*tau/128) + np.sin((x+y)*tau/64)-1.25)
    joint = np.maximum(0, 1-np.minimum(dx, dy)*.71 + fleck*.06)
    edge = np.where((dy == 2) | (dx == 2), 12, np.where((dy == 15) | (dx == 63), -15, 0))
    v = tint + fleck + edge
    rgb = np.dstack((174 + v, 72 + .81*v, 53 + .68*v))
    return packed('Tonghuai running bond', rgb + (joint[..., None]*[10, 57, 54])+chalk[..., None])


texture_sizes = {}


def setup():
    global paint, dark, lit, lamp
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.unit_settings.system = 'METRIC'
    paint = finish('Zhijiang trim')
    attach(paint, 'ShaderNodeVertexColor', 'Color').layer_name = 'Pigment'
    dark = finish('CourtyardGlass', '263944', .28, .12)
    lit = finish('HallGlass', '38515a', .25, .1)
    lamp = finish('HallLantern', 'fff0c9', .34)


ink, brass, cream, stone = '201f21', 'ca9e59', 'eee5cd', 'b4a796'
wood, trim, oak, bronze = '672823', '863932', '573226', '4a362c'


def link(mesh, group, place=(0, 0, 0), angle=0, name=None):
    obj = bpy.data.objects.new(name or mesh.name, mesh)
    group.objects.link(obj)
    obj.location = place
    obj.rotation_euler.z = angle
    return obj


class Assembly:
    """Model in a facade's local right/up/out coordinates."""
    def __init__(self):
        self.vertices, self.faces, self.colors, self.uv = {}, [], [], []
        self.slots, self.materials = [], {}
        self.orient()

    def orient(self, angle=0, distance=0, x=0, y=0):
        self.a = angle
        self.c, self.s = cos(angle), sin(angle)
        self.x, self.y = x + distance*self.s, y - distance*self.c

    def point(self, u, h, v):
        return self.x + u*self.c + v*self.s, self.y + u*self.s - v*self.c, h

    def polygon(self, material, points):
        color = (1, 1, 1, 1)
        if isinstance(material, str):
            color, material = linear(material), paint
        self.slots.append(self.materials.setdefault(material, len(self.materials)))
        self.faces.append([self.vertices.setdefault(tuple(round(float(a), 6) for a in p),
                                                    len(self.vertices)) for p in points])
        self.colors.extend([color] * len(points))
        if material in texture_sizes:
            # Planar projection with a constant brick size across every pier.
            a, b, c = map(Vector, points[:3])
            normal = (b-a).cross(c-a)
            i, j = ((1, 2), (0, 2), (0, 1))[max(range(3), key=lambda k: abs(normal[k]))]
            w, h = texture_sizes[material]
            self.uv.extend((p[i]/w, p[j]/h) for p in points)
        else:
            self.uv.extend([(0, 0)] * len(points))

    def face(self, mat, *pts):
        self.polygon(mat, [self.point(*p) for p in pts])

    def panel(self, mat, left, right, bottom, top, v=0):
        self.face(mat, (left, bottom, v), (right, bottom, v), (right, top, v), (left, top, v))

    def box(self, mat, u, h, v, w, height, depth):
        p = [self.point(u+i*w/2, h+j*height/2, v+k*depth/2)
             for k in sides for j in sides for i in sides]
        for indices in ((0, 1, 5, 4), (2, 6, 7, 3), (4, 5, 7, 6),
                        (1, 0, 2, 3), (0, 4, 6, 2), (5, 1, 3, 7)):
            self.polygon(mat, [p[i] for i in indices])

    def rod(self, mat, start, end, radius, n=8):
        a, b = Vector(self.point(*start)), Vector(self.point(*end))
        axis = (b-a).normalized()
        x = axis.orthogonal().normalized()*radius
        y = axis.cross(x)
        ring = [x*cos(tau*i/n) + y*sin(tau*i/n) for i in range(n)]
        for i, d in enumerate(ring):
            c = ring[i-1]
            self.polygon(mat, (a+c, a+d, b+d, b+c))
        self.polygon(mat, [b+d for d in ring])
        self.polygon(mat, [a+d for d in reversed(ring)])

    def mesh(self, name):
        mesh = bpy.data.meshes.new(name)
        for mat in self.materials:
            mesh.materials.append(mat)
        mesh.from_pydata(list(self.vertices), [], self.faces)
        mesh.polygons.foreach_set('material_index', self.slots)
        if paint in self.materials:
            layer = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='CORNER')
            layer.data.foreach_set('color', np.asarray(self.colors, dtype='f').ravel())
        if self.materials.keys() & texture_sizes.keys():
            layer = mesh.uv_layers.new()
            layer.data.foreach_set('uv', np.asarray(self.uv, dtype='f').ravel())
        mesh.update()
        return mesh


@lru_cache(None)
def casement(height, glass):
    """A real wall opening, not a decal. Origin is the sill in the wall plane."""
    f = Assembly()
    for side in sides:
        f.box('75382b', side*.749, height/2, -.126, .058, height, .254)
        f.box(wood, side*.682, height/2, -.193, .078, height, .088)
        f.box(trim, side*.044, (height-.74)/2, -.178, .053, height-.74, .076)
        f.box(oak, side*.608, (height-.74)/2, -.198, .038, height-.74, .071)
        f.box(brass, side*.067, 1.04, -.119, .026, .105, .048)
    f.panel(glass, -.72, .72, 0, height, -.227)
    f.box(wood, 0, height-.37, -.18, .1, .74, .11)
    for z in (.052, height-.736, height-.61, height-.048):
        f.box(wood, 0, z, -.18, 1.4, .096, .1)
    for i in range(1, 4 if height < 3 else 5):
        f.box(trim, 0, (height-.74)*i/(4 if height < 3 else 5), -.175, 1.32, .041, .056)
    f.box('582e23', 0, height-.016, -.12, 1.48, .034, .264)
    f.box('672d24', 0, -.052, -.06, 1.62, .15, .39)
    for i in range(12):
        x = (i-5.5)*.134
        f.box(rand.choice(('a74a36', 'ba5540', 'b65c44')), x, -.06, .003, .128, .136, .32)
        f.panel(rand.choice(('a44a36', '9d412c', 'b55541')), x-.063, x+.063, height, height+.21, .007)
    return f.mesh(f'Oxblood casement {height} {glass.name}')


def row(f, left, right, lo, hi, openings, sill, height):
    start = left
    for u in openings:
        if start < u-.72:
            f.panel(brick, start, u-.72, lo, hi)
        if lo < sill:
            f.panel(brick, u-.72, u+.72, lo, sill)
        f.panel(brick, u-.72, u+.72, sill+height, hi)
        link(casement(height, lit if rand.random() < .45 else dark),
             joinery, f.point(u, sill, 0), f.a)
        start = u+.72
    if right > start:
        f.panel(brick, start, right, lo, hi)


def plinth(f, left, right):
    w, x = right-left, (left+right)/2
    f.box('726a62', x, -.37, -.08, w, 1.4, .29)
    f.box('877e72', x, .61, -.067, w, .62, .29)
    for i in range(round(w/1.38)):
        n = round(w/1.38)
        tone = rand.choice(('a99d8b', 'a29889', 'a69c8f', 'ada28f'))
        f.panel(tone, left+i*w/n+.006, left+(i+1)*w/n-.006, .326, .9, .081)
    f.box(stone, x, .945, -.018, w, .132, .29)


def parapet(f, half, deck):
    start = -half
    for frac, lift in ((-.86, .79), (-.63, .64), (-.4, .52), (-.15, .76),
                       (.15, .6), (.4, .76), (.63, .52), (.86, .64), (1, .79)):
        end = frac * half
        f.box(brick, (start+end)/2, deck+lift/2, -.148, end-start, lift, .296)
        f.box('92867b', (start+end)/2, deck+lift, -.147, end-start, .061, .344)
        start = end


def buttress(f, x, top, sculpted=False):
    w = .94 if sculpted else .76
    f.box(brick, x, (top+.95)/2, .083, w, top-.95, .228)
    f.box('a89d8d', x, .32, .089, w+.062, 1.3, .32)
    f.box(stone, x, .946, .114, w+.126, .145, .393)
    f.box('958878', x, top, .083, w+.033, .082, .29)
    if sculpted:
        for h in (8.18, 10.32, 13.68):
            f.box('873822', x, h, .219, .987, .148, .12)
            f.box(brick, x, h+.09, .233, 1.01, .16, .15)
        for s in sides:
            for t in (13.82, 8.34):
                h = top-t if t > 10 else 1.98
                f.box(brick, x+s*.337, t+h/2, .204, .155, h, .126)
        f.box(brick, x, (13.63+top)/2, .234, .171, top-13.63, .17)
    else:
        f.box(brick, x, (top+.99)/2, .19, .51, top-.99, .131)


def roof(f, x, width, depth, h, tone, n):
    f.orient()
    f.box(tone, x, h-.11, 0, width-.079, .22, depth-.079)
    for i in range(1, n):
        f.box('564845', x-width/2+i*width/n, h, 0, .02, .018, depth-.2)


def main_block():
    f = Assembly()
    roof(f, 0, 15, 15, 16.18, '504b50', 15)
    for side in range(4):
        f.orient(side*pi/2, 7.5)
        if side % 2 == 0:
            for left, right, x in ((-7.5, -1.6, -4.69), (1.6, 7.5, 4.69)):
                plinth(f, left, right)
                row(f, left, right, 1, 5.17, [x], 1.135, 2.57)
            row(f, -7.5, 7.5, 5.17, 9.67, [-4.69, 0, 4.69], 5.93, 2.57)
            upper = [-4.69, 4.69] if side == 2 else [-4.69, 0, 4.69]
            row(f, -7.5, 7.5, 9.67, 16.18, upper, 10.36, 3.26)
            for s in sides:
                buttress(f, s*2.43, 17.16, True)
        else:
            xs = [-4.56, -1.52, 1.52, 4.56]
            for s in sides:
                left, right = sorted((5*s, 7.5*s))
                plinth(f, left, right)
                f.panel(brick, left, right, 1, 5.17)
            row(f, -7.5, 7.5, 5.17, 9.67, xs, 5.93, 2.57)
            row(f, -7.5, 7.5, 9.67, 16.18, xs, 10.36, 3.26)
            for s in sides:
                buttress(f, s*5.92, 17.05)
        for s in sides:
            buttress(f, s*7.08, 17.07)
        parapet(f, 7.5, 16.18)
    link(f.mesh('Three-storey central block'), shell)


def wings():
    for s in sides:
        f = Assembly()
        for x, w, d, count in ((13.5*s, 12, 10, 3), (23.5*s, 8, 12.4, 2)):
            roof(f, x, w, d, 5.24, '9c5440', int(w))
            for a in (0, pi):
                f.orient(a, d/2, x)
                plinth(f, -w/2, w/2)
                xs = [(i+.5)*w/count-w/2 for i in range(count)]
                row(f, -w/2, w/2, 1, 5.24, xs, 1.135, 2.57)
                parapet(f, w/2, 5.24)
                for side in sides:
                    buttress(f, (w/2-.43)*side, 6.12)
                if count == 3:
                    for side in sides:
                        buttress(f, 2.52*side, 6.04)
                    f.rod('42332c', (1.16, .23, .172), (1.16, 5.93, .172), .073)
                    for h in (1.25, 3.24, 5.1):
                        f.box(bronze, 1.16, h, .144, .184, .055, .22)
        f.orient(-s*pi/2, -19.5)
        for left, right in ((-6.2, -5), (5, 6.2)):
            plinth(f, left, right)
            f.box(brick, (left+right)/2, 3.505, -.14, 1.2, 5.01, .28)
            f.box('92867b', (left+right)/2, 6.01, -.14, 1.2, .056, .31)
        f.orient(s*pi/2, 27.5)
        plinth(f, -6.2, 6.2)
        row(f, -6.2, 6.2, 1, 5.24, [-3.83, 3.83], 1.135, 2.57)
        parapet(f, 6.2, 5.24)
        for side in sides:
            for xx in (5.81, 1.84):
                buttress(f, side*xx, 6.13)
        double_door(f, 0, .738)
        for i in range(5):
            h = .15*(5-i)
            f.box('a29b8d', 0, h/2-.05, .66+.31*i if i else .41, 2.24, h+.1, .34 if i else .82)
            f.box(stone, 0, h-.027, .83+.31*i, 2.26, .071, .056)
        # Exposed frames on both flat roofs, adjacent to the high block.
        f.orient(0, 0, s*9)
        for z in (-3.12, 3.12):
            f.box('897a6a', s*1.48, 7.08, z, .152, 3.68, .15)
            f.box('776856', 0, 8.94, z, 3.13, .198, .15)
        f.box('8c7b64', s*1.48, 8.94, 0, .149, .191, 6.24)
        link(f.mesh('West wing' if s < 0 else 'East wing'), shell)


def double_door(f, x, z):
    f.box(oak, x, z+1.41, .091, 1.68, 2.82, .192)
    for s in sides:
        u = x+s*.363
        f.box(wood, u, z+1.185, .2, .716, 2.32, .062)
        f.panel(dark, u-.29, u+.29, z+.808, z+2.206, .243)
        f.panel(dark, u-.297, u+.297, z+2.386, z+2.73, .204)
        f.box(trim, u, z+1.52, .253, .046, 1.405, .043)
        for h in (1.245, 1.746):
            f.box(trim, u, z+h, .25, .6, .039, .046)
        f.box(trim, u, z+.432, .237, .541, .557, .05)
        f.box(wood, u, z+.432, .27, .432, .461, .047)
        f.box(brass, x+s*.083, z+1.04, .286, .077, .238, .03)
        f.rod(brass, (x+s*.083, z+1, .332), (x+s*.083, z+1.13, .332), .026)
    f.box('3f3029', x, z+2.813, .147, 1.789, .123, .319)


def portal(f):
    # A shallow segmental arch with hand-cut soldier bricks and a glazed
    # fanlight. Beneath it there is a 3.2 m wide path, open at both ends.
    def arch(a, radius=1.6, rise=.62, depth=.35):
        return radius*sin(a), 3.38 + rise*cos(a), depth

    for s in sides:
        f.box(brick, s*1.814, 2.58, .141, .428, 5.16, .438)
        f.box('8e4031', s*1.636, 1.68, .351, .071, 3.36, .058)
        f.box(wood, s*1.666, 1.564, -.193, .132, 3.128, .268)
        # Folded double doors return along the inside walls.
        f.box(wood, s*1.73, 1.56, -1.02, .152, 3.1, 1.59)
        f.box('284041', s*1.638, 1.887, -1.02, .031, 1.952, 1.323)
        for i in range(1, 4):
            f.box(wood, s*1.622, .92+i*.49, -1.02, .041, .052, 1.37)
            f.box(wood, s*1.615, 1.887, -1.68+i*.329, .042, 1.956, .054)
        f.box(trim, s*1.628, .45, -1.02, .037, .626, 1.32)
        f.box(wood, s*1.603, .45, -1.02, .031, .512, 1.186)
    count = 31
    for i in range(count):
        a, b = pi*(i/count-.5), pi*((i+1)/count-.5)
        u, h, _ = p = arch(a)
        v, g, _ = q = arch(b)
        f.face(brick, p, q, (v, 5.17, .35), (u, 5.17, .35))
        f.face('763524', arch(a, depth=-.45), arch(b, depth=-.45), q, p)
        f.face(dark, (u, 3.062, -.092), (v, 3.062, -.092), (v, g, -.092), (u, h, -.092))
        f.rod(wood, arch(a, depth=-.071), arch(b, depth=-.071), .059, 6)
        a += .003
        b -= .003
        f.face(rand.choice(('a5432b', '923422', 'ae452b', 'b65436')),
               arch(a, depth=.368), arch(b, depth=.368),
               arch(b, 1.82, .853, .368), arch(a, 1.82, .853, .368))
    for i in range(-3, 4):
        u = i*.405
        high = 3.38+.62*(1-(u/1.6)**2)**.5
        f.box(wood, u, (3.04+high)/2, -.069, .101 if not i else .048, high-3.04, .068)
    f.box(wood, 0, 3.092, -.079, 3.24, .125, .197)
    f.box(wood, 0, 3.537, -.069, 3.04, .045, .073)
    f.box(brick, 0, 5.183, .162, 4.062, .079, .409)


def lettering(group, text, size, location, angle, tone='47312a', spacing=1.0):
    # Lettering is converted to a mesh so neither asset needs the source font.
    paths = (os.getenv('ZHIJIANG_FONT'), 'C:/Windows/Fonts/simkai.ttf',
             '/System/Library/Fonts/STHeiti Light.ttc',
             '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc')
    path = next((p for p in paths if p and Path(p).is_file()), None)
    if not path:
        raise RuntimeError('Set ZHIJIANG_FONT to a font supporting traditional Chinese.')
    font = bpy.data.fonts.load(path)
    letters = bpy.data.curves.new(text.replace('\n', ''), type='FONT')
    letters.font = font
    letters.body = text
    letters.size = size
    letters.space_character = spacing
    letters.space_line = 1.165
    letters.resolution_u = 3
    letters.align_x = letters.align_y = 'CENTER'
    letters.materials.append(finish('Ink', tone))
    obj = link(letters, group, location)
    obj.rotation_euler = (pi/2, 0, angle)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    label = link(mesh, group, obj.location)
    label.rotation_euler = obj.rotation_euler
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(letters)
    bpy.data.fonts.remove(font)
    return label


def through_hall():
    f = Assembly()
    for a in (0, pi):
        f.orient(a, 7.5)
        portal(f)
        if a == pi:
            f.box('806e63', 0, 11.93, .041, 1.19, 3.28, .121)
            f.box('e9e1d7', 0, 11.93, .093, 1.047, 3.127, .083)
            lettering(hall, '經\n濟\n學\n館', .59, (0, 7.639, 11.93), pi)
        else:
            for s in sides:
                f.box(bronze, s*2.43, 3.61, .318, .21, .349, .082)
                f.rod(ink, (s*2.43, 3.65, .334), (s*2.43, 3.79, .674), .039)
                f.box(lamp, s*2.43, 3.578, .673, .262, .344, .244)
                for h in (3.38, 3.77):
                    f.box(bronze, s*2.43, h, .672, .302, .073, .298)
    # The foyer and side doors are an interpretation for the walk-through.
    for s in sides:
        f.orient(s*pi/2, -1.826)
        f.panel('e8d7bd', -7.5, 7.5, .01, 4.151)
        f.box('84533b', 0, .47, .023, 14.88, .934, .065)
        f.box('422e26', 0, .94, .051, 14.88, .083, .114)
        f.box(oak, 0, .108, .054, 14.94, .184, .115)
        for i in range(-4, 5):
            f.box(oak, i*1.5, .5, .052, .087, .797, .084)
        for x in (-3.58, 3.58):
            double_door(f, x, .073)
        for x in (-5.5, -1.77, 1.77, 5.5):
            f.box('d5c3a8', x, 2.029, .073, .288, 4.051, .184)
            f.box('b0916c', x, 3.624, .118, .413, .13, .266)
    f.orient()
    f.box('685848', 0, -.053, 0, 3.65, .224, 15.45)
    for i in range(-12, 13):
        for j in range(-2, 3):
            tone = rand.choice(('b3a08e', 'c0af9e', 'bda890')) if abs(j)<2 else '706457'
            f.box(tone, j*.713, .062, i*.612, .705, .015, .604)
    f.box(cream, 0, 4.126, 0, 3.67, .169, 15)
    for z in (-5.5, -1.77, 1.77, 5.5):
        f.box('c2af91', 0, 3.889, z, 3.499, .347, .29)
        f.box('d4c3a4', 0, 3.734, z, 3.518, .127, .354)
    for z in (-3.615, 0, 3.615):
        f.rod(bronze, (0, 3.89, z), (0, 4.065, z), .287, 16)
        f.rod(lamp, (0, 3.755, z), (0, 3.905, z), .235, 16)
        f.rod(brass, (0, 3.713, z), (0, 3.761, z), .126, 16)
    link(f.mesh('Arched passage and fanlights'), hall)


def dial():
    f = Assembly()
    for r, tone, v in ((1.414, '7b3928', .067), (1.352, 'bb9981', .111),
                       (1.256, 'ddcbb3', .146), (1.191, bronze, .171),
                       (1.143, ink, .197), (1.036, 'a2c7c7', .209),
                       (.655, ink, .226), (.604, 'c6dad2', .241)):
        f.rod(tone, (0, 0, v-.069), (0, 0, v), r, 64)

    # Radiating Roman chapters and sixty minute apertures in the metal rim.
    def stroke(a, u, h, w, d, color, v):
        def p(i, j):
            x, y = u+i*w, h+j*d
            return x*cos(a)+y*sin(a), y*cos(a)-x*sin(a), v
        f.face(color, p(-.5, -.5), p(.5, -.5), p(.5, .5), p(-.5, .5))

    for i in range(60):
        stroke(i*tau/60, 0, 1.086, .059, .066, 'b3cac2', .201)
    numbers = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for i, number in enumerate(numbers):
        angle = i*tau/12
        for j, ch in enumerate(number):
            dx = .091*(j-(len(number)-1)/2)
            for bottom, top in {'I': [(0, 0)], 'V': [(0, -.046), (0, .046)],
                                'X': [(-.046, .046), (.046, -.046)]}[ch]:
                def p(x, y, sign):
                    u = dx+x+sign*.019
                    return u*cos(angle)+y*sin(angle), y*cos(angle)-u*sin(angle), .224
                f.face(ink, p(bottom, .64, -1), p(bottom, .64, 1), p(top, 1.049, 1), p(top, 1.049, -1))
        for h in (.674, 1.013):
            stroke(angle, 0, h, len(number)*.102, .026, ink, .225)
    # Eight brass petals around the centre boss.
    for j in range(8):
        a = tau*j/8
        def petal(t):
            u, h = sin(t)*.17, .346+.244*cos(t)
            return u*cos(a)+h*sin(a), h*cos(a)-u*sin(a), .255
        for k in range(14):
            f.rod(brass, petal(tau*k/14), petal(tau*(k+1)/14), .015, 5)
    f.rod(ink, (0, 0, .241), (0, 0, .39), .105, 20)
    f.rod(brass, (0, 0, .386), (0, 0, .408), .049, 16)
    return f.mesh('Roman clock dial')


def hands(f, direction):
    # Unique hand meshes retain independent pivots in Three.js even when
    # the game batches repeated window and clock-face geometry.
    for part, length, width, degrees, depth in (
            ('Hour', .597, .082, 305, .311), ('Minute', .926, .056, 60, .359)):
        p = Assembly()
        p.box(ink, 0, length*.34, 0, width, length*1.087, .031)
        p.rod(ink, (0, -.169, -.014), (0, -.169, .016), width*.82, 10)
        p.face(ink, (-width, length*.727, .018), (0, length*.583, .018),
               (width, length*.727, .018), (0, length, .018))
        name = 'Clock'+part+direction
        pivot = link(None, tower, f.point(0, 20.31, depth), f.a, name+'Pivot')
        hand = link(p.mesh(name), tower)
        hand.parent = pivot
        hand.rotation_euler.y = radians(degrees)


def clockwork():
    f = Assembly()
    f.box(brick, 0, 17.4, 0, 4.668, 2.48, 4.668)
    f.box(brick, 0, 18.77, 0, 4.78, .297, 4.78)
    f.box(brick, 0, 20.387, 0, 4.266, 3.145, 4.266)
    f.box(brick, 0, 22.26, 0, 4.347, .718, 4.347)
    f.box('998571', 0, 22.623, 0, 4.369, .066, 4.369)
    f.box(brick, 0, 23.682, 0, 2.458, 2.077, 2.458)
    f.box('92887b', 0, 24.724, 0, 2.482, .094, 2.482)
    f.rod('625f5a', (0, 24.727, 0), (0, 27.339, 0), .032)
    for s in sides:
        f.rod('584d43', (0, 26.826, 0), (.19*s, 27.259, 0), .021)
    dial_mesh = dial()
    for i, name in enumerate(('South', 'East', 'North', 'West')):
        a = i*pi/2
        f.orient(a, 2.133)
        link(dial_mesh, tower, f.point(0, 20.31, 0), a)
        hands(f, name)
        f.box(brick, 0, 22.31, .057, .514, .72, .127)
        f.box('9d472e', 0, 21.919, .018, 4.37, .088, .126)
        f.orient(a, 2.334)
        f.box('9f482d', 0, 18.618, .013, 4.76, .129, .146)
        if i % 2 == 0:
            f.box(oak, 0, 17.136, .047, 1.327, 1.924, .114)
            for j in range(9):
                f.box(wood, (j-4)*.134, 17.135, .105, .127, 1.8, .041)
            f.box(brass, .46, 17.122, .154, .066, .128, .069)
        f.orient(a, 1.228)
        f.box('422d23', 0, 23.199, .027, .435, 1.013, .072)
        for j in range(12):
            f.box('563d30', 0, 22.731+j*.084, .093, .42, .034, .107)
        for s in sides:
            f.box(brick, s*.248, 23.681, .084, .117, 2.171, .193)
            f.rod('696463', (s*1.391, 22.624, .179), (s*1.391, 24.929, .179), .025)
            f.rod('696463', (s*1.103, 23.806, 0), (s*1.38, 23.806, .181), .022)
    link(f.mesh('Stepped clock tower and lightning protection'), tower)


def save(blend, glb, target, distance, direction):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.region_3d.view_location = target
            space.region_3d.view_distance = distance
            space.region_3d.view_rotation = Vector(direction).to_track_quat('-Z', 'Y')

    for path in (blend, glb):
        path.parent.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                              export_materials='EXPORT', export_gpu_instances=True,
                              export_vertex_color='MATERIAL', export_image_format='AUTO')


if __name__ == '__main__':
    setup()
    shell = collection('01 | Economics Hall - brickwork and roof')
    joinery = collection('02 | Recessed casements')
    hall = collection('03 | North and south portals')
    tower = collection('04 | Clockworks')
    brick = brickwork()
    texture_sizes[brick] = (4.16, 2.08)
    main_block()
    wings()
    through_hall()
    clockwork()
    save(BLEND, GLB, (0, 0, 10.5), 50, (-11, -46, -7))
