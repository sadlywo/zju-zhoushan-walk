"""Rebuild Zhijiang's Tooke Chapel, as seen after the 2016 restoration.

blender -b --factory-startup --python-exit-code 1 --python tools/build_zhijiang_chapel.py
https://www.zju.edu.cn/2016/1106/c32862a246808/pagem.htm
https://www.zju.edu.cn/2016/1209/c32807a1515307/pagem.htm
Approximate dimensions in metres, origin at centre of nave. Blender -Y is
the entrance facade, glTF +Z. All materials are generated and packed.
"""
from collections import defaultdict
from math import cos, sin, sqrt, tau, pi
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(1919)
prng = np.random.default_rng(1919)
sides = (-1, 1)


def material(name, color='ffffff', roughness=.84, rgb=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = linear(color)
    shader.inputs['Roughness'].default_value = roughness
    if rgb is not None:
        h, w, _ = rgb.shape
        image = bpy.data.images.new(name, w, h, alpha=False)
        data = np.ones((h, w, 4), np.float32)
        data[:, :, :3] = np.clip(rgb/255, 0, 1)
        image.pixels.foreach_set(data.ravel())
        image.pack()
        tex = nodes.new('ShaderNodeTexImage')
        tex.location = (-440, 180)
        tex.image = image
        mat.node_tree.links.new(tex.outputs[0], shader.inputs['Base Color'])
    return mat


def linear(hexcode):
    return tuple((v/255)**2.2 for v in bytes.fromhex(hexcode))+(1,)


def noise(size, n):
    field = prng.uniform(-1, 1, (n, n))
    y, x = np.indices((size, size))*n/size
    i, j = x.astype(int), y.astype(int)
    u, v = x-i, y-j
    a = field[j, i]*(1-u)+field[j, (i+1) % n]*u
    b = field[(j+1) % n, i]*(1-u)+field[(j+1) % n, (i+1) % n]*u
    return a*(1-v)+b*v


def masonry():
    # Split-face blocks in staggered courses. Each stone has a cut margin,
    # lighter lime pointing and a separately weathered centre.
    n = 512
    y, x = np.indices((n, n))
    weather = noise(n, 9)*11+noise(n, 25)*7
    grain = noise(n, 96)*19+noise(n, 256)*18+noise(n, n)*17
    lines = noise(n, 65)*1.3+noise(n, 200)*.8
    row, t = np.divmod((y+lines) % n, 32)
    col, s = np.divmod((x+row*53+lines) % n, 128)
    block = prng.uniform(-19, 19, (16, 4))[row.astype(int), col.astype(int)]
    edge = np.minimum(np.minimum(s, 128-s), np.minimum(t, 32-t))
    delta = block+weather+grain+np.where(t > 23, 7, 0)
    delta = np.where(edge < 3.8, grain*.56+block+9, delta)
    delta = np.where(edge < 2.4, -24+grain*.4, delta)
    delta = np.where(edge < 1.2, 42+grain*.35, delta)
    return np.array([149, 139, 119])+delta[:, :, None]


def pan_tiles():
    y, x = np.indices((256, 256))
    band = 19*np.sin(x*tau/16)+9*np.cos(x*tau/16)
    wear = prng.uniform(-11, 11, (8, 16))[y//32, x//16]+noise(256, 256)*8
    relief = np.where(y % 32 < 3, -35, np.where(y % 32 == 31, 17, 0))
    return np.array([155, 77, 56])+(band+wear+relief)[:, :, None]*[1, .8, .67]


stone = material('Tooke · dressed sandstone', rgb=masonry())
tile = material('Tooke · fired tiles', rgb=pan_tiles())
glass = material('HallGlass', '374d51', .22)
dark = material('CourtyardGlass', '27383c', .28)
paint = material('Tooke · trim and joinery')
attr = paint.node_tree.nodes.new('ShaderNodeVertexColor')
attr.location = (-390, 180)
attr.layer_name = 'Tint'
paint.node_tree.links.new(attr.outputs[0], paint.node_tree.nodes['Principled BSDF'].inputs[0])
timber, molding, shadow = '66372b', '512c22', '30231f'
coping, sill, plinth, grey = 'bbae92', 'a6977d', '887d69', '716956'


class Assembly:
    def __init__(self):
        self.parts = defaultdict(list)

    def face(self, mat, points, uv=None):
        tint = (1, 1, 1, 1)
        if isinstance(mat, str):
            tint, mat = linear(mat), paint
        self.parts[mat].append((points, uv, tint))

    def build(self, name):
        mesh = bpy.data.meshes.new(name)
        verts, faces, colors, uvmap, indices = {}, [], [], [], []
        for slot, (mat, group) in enumerate(self.parts.items()):
            mesh.materials.append(mat)
            for pts, uv, tint in group:
                faces.append([verts.setdefault(tuple(round(a, 5) for a in p), len(verts)) for p in pts])
                indices.append(slot)
                colors.extend([tint]*len(pts))
                uvmap.extend(uv or [(0, 0)]*len(pts))
        mesh.from_pydata(list(verts), [], faces)
        mesh.polygons.foreach_set('material_index', indices)
        if paint in self.parts:
            layer = mesh.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='CORNER')
            layer.data.foreach_set('color', np.asarray(colors, dtype=np.float32).ravel())
        if tile in self.parts or stone in self.parts:
            layer = mesh.uv_layers.new()
            layer.data.foreach_set('uv', np.asarray(uvmap, dtype=np.float32).ravel())
        mesh.update()
        return mesh


def place(mesh, xyz=(0, 0, 0), angle=0):
    obj = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(obj)
    obj.location, obj.rotation_euler.z = xyz, angle


class Elevation:
    """Draw with local coordinates across the wall, up, and out."""
    def __init__(self, group, x=0, y=0, angle=0):
        self.group, self.x, self.y = group, x, y
        self.c, self.s = cos(angle), sin(angle)

    def p(self, u, h, d=0):
        return (self.x+self.c*u+self.s*d, self.y+self.s*u-self.c*d, h)

    def poly(self, mat, pts):
        uv = None
        if mat == stone:
            uv = [((u+d)/5.12, (h+.21)/5.12) for u, h, d in pts]
        self.group.face(mat, [self.p(*p) for p in pts], uv)

    def wall(self, l, r, b, t, d=0, mat=stone):
        if r > l and t > b:
            self.poly(mat, [(l, b, d), (r, b, d), (r, t, d), (l, t, d)])

    def box(self, mat, u, h, d, w, height, depth):
        pts = [(u+i*w/2, h+j*height/2, d+k*depth/2) for k in sides for j in sides for i in sides]
        for f in [(4,5,7,6), (1,0,2,3), (0,4,6,2), (5,1,3,7), (2,6,7,3), (0,1,5,4)]:
            self.poly(mat, [pts[i] for i in f])

    def rod(self, mat, p, q, radius, n=7):
        a, b = Vector(self.p(*p)), Vector(self.p(*q))
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()*radius
        v = axis.cross(u)
        ring = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
        for i, end in enumerate(ring):
            start = ring[i-1]
            self.group.face(mat, [a+start, a+end, b+end, b+start])
        self.group.face(mat, [a+r for r in reversed(ring)])
        self.group.face(mat, [b+r for r in ring])


def opening(f, left, right, bottom, top, x, width, foot, spring, rise,
            panes=3, rows=3, door=False, glazing=glass):
    """Pointed opening with deep reveals, voussoirs and fitted timber sash."""
    r = width*.5
    depth = .26 if door else .193
    f.wall(left, x-r, bottom, top)
    f.wall(x+r, right, bottom, top)
    f.wall(x-r, x+r, bottom, foot)
    f.wall(x-r, x+r, foot, spring, -depth, timber if door else glazing)
    f.box(plinth, x, foot-.066, -.048, width+.32, .134, .427)
    f.box(coping, x, foot-.016, .047, width+.37, .058, .288)
    f.box(molding, x, foot+.043, -.139, width, .088, .114)
    thick = .27 if width > 2 else .186
    for side in sides:
        u = x+r*side
        f.box(grey, u+side*.011, (foot+spring)/2, -depth*.5, .032, spring-foot, depth)
        f.box(molding, u-side*.048, (foot+spring)/2, -.144, .098, spring-foot, .115)
        if door:
            f.box(sill, u+side*.15, (foot+spring)/2, .044, .29, spring-foot, .15)
        if not rise:
            continue
        count = 8 if width > 1.45 else 5

        def arc(t, extra, d):
            return (x+side*(r+extra)*(1-t*t), spring+(rise+extra)*(1.44*t-.44*t*t), d)

        for i in range(count):
            t, v = i/count, (i+1)/count
            p, q = arc(t, 0, 0), arc(v, 0, 0)
            f.poly(stone, [p, q, (q[0], top, 0), (p[0], top, 0)][::side])
            f.poly(grey, [p, arc(t, 0, -depth), arc(v, 0, -depth), q][::side])
            f.poly(glazing, [(x, spring, -depth), arc(t, 0, -depth), arc(v, 0, -depth)][::side])
            f.poly(molding, [arc(t, 0, -.121), arc(v, 0, -.121),
                             arc(v, -.076, -.121), arc(t, -.076, -.121)][::side])
            # Individual projecting blocks in the archivolt.
            d = rng.uniform(.036, .062)
            a, b = t+.0035, v-.0035
            f.poly(rng.choice([sill, coping, 'ad9f87', 'a3957d']),
                   [arc(a, 0, d), arc(a, thick, d), arc(b, thick, d), arc(b, 0, d)][::side])
            f.poly(grey, [arc(a, 0, 0), arc(a, 0, d), arc(b, 0, d), arc(b, 0, 0)][::side])
            f.poly(sill, [arc(a, thick, d), arc(a, thick, 0), arc(b, thick, 0), arc(b, thick, d)][::side])
    if not rise:
        f.wall(x-r, x+r, spring, top)
        f.box(sill, x, spring+.084, -.067, width+.28, .17, .39)
    if door:
        split = 2 if width > 1.5 else 1
        for i in range(split):
            span = width/split
            u = x-r+span*(i+.5)
            f.box(molding, u, foot+.51, -.174, span-.12, .91, .16)
            for j in sides:
                f.box(timber, u+j*span*.191, foot+.52, -.087, span*.327, .746, .041)
                f.box(molding, u+j*(span/2-.065), (foot+spring)/2, -.11, .116, spring-foot, .078)
            f.box(dark, u, (foot+1+spring)/2, -.179, span-.19, spring-foot-1, .032)
            for k in (-1, 1):
                f.box(timber, u+k*(span-.19)/6, (foot+1+spring)/2, -.119, .036, spring-foot-1, .081)
            f.box(timber, u, (foot+1+spring)/2, -.112, span-.16, .049, .081)
            pull = u+span*.374*(1 if i == 0 else -1)
            f.rod('c19d61', (pull, foot+.92, -.035), (pull, foot+1.24, -.035), .021)
            for h in (.94, 1.23):
                f.box('916734', pull, foot+h, -.066, .038, .043, .088)
    for i in range(1, panes):
        u = width*(i/panes-.5)
        t = sqrt(1-abs(u)/r)
        high = spring+rise*(1.44*t-.44*t*t)
        low = spring if door else foot
        f.box(timber, x+u, (low+high)*.5, -.129, .042, high-low, .082)
    for j in range(1, rows+1):
        h = foot+(spring-foot)*j/rows
        f.box(molding if j == rows else timber, x, h-.036, -.107,
              width, .08 if j == rows else .057, .094)


def stairs(f, x, width, steps, run):
    for i in range(steps):
        reach = run-i*.32
        h = (i+1)*.15
        f.box(plinth, x, h-.111, reach/2, width, .196, reach)
        f.box(coping, x, h-.03, reach-.043, width+.073, .06, .173)
    for side in sides:
        u = x+side*(width/2+.156)
        f.box(stone, u, .225, run*.43, .31, .57, run*.86)
        f.box(sill, u, .545, run*.43, .35, .091, run*.88)


def gable(group, half, eave, height, front, back, tiled=True):
    for side in sides:
        x = side*half
        # Clip the front right corner around the tower to keep the two
        # lancets and side entrance completely clear of the roof and eaves.
        notch = tiled and side > 0
        end = -9.6 if notch else front
        edge = 3.95 if notch else x
        h = height+(eave-height)*edge/x
        points = [(0, front, height)]
        if notch:
            points.extend([(edge, front, h), (edge, end, h)])
        points.extend([(x, end, eave), (x, back, eave), (0, back, height)])
        points = points[::side]
        group.face(tile if tiled else plinth, points,
                   [(y/2.72, -abs(a)/2.55) for a, y, z in points] if tiled else None)
        group.face('8a7960', [(a, b, c-.14) for a, b, c in points[::-1]])
        f = Elevation(group)
        for y, u, z in [(front, edge, h), (back, x, eave)]:
            f.poly(sill, [(0, height, -y), (0, height-.152, -y),
                          (u, z-.152, -y), (u, z, -y)][::side])
        f.box('604532', x, eave-.095, -(end+back)/2, .083, .223, back-end+.05)
    Elevation(group).rod('733f31' if tiled else grey, (0, height, -front), (0, height, -back), .104, 10)


def nave():
    body = Assembly()
    f = Elevation(body, 0, -14)
    f.poly(stone, [(-2.04, 8.41, 0), (2.04, 8.41, 0),
                   (2.04, 9.29, 0), (0, 10.56, 0), (-2.04, 9.29, 0)])
    # The high central window straddles the spring line of the gable.
    for s in sides:
        if s < 0:
            f.poly(stone, [(-6.2, 6.55, 0), (-2.04, 6.55, 0), (-2.04, 9.29, 0), (-6.2, 6.65, 0)])
        else:
            f.poly(stone, [(2.04, 6.55, 0), (3.95, 6.55, 0), (3.95, 8.07, 0), (2.04, 9.29, 0)])
        opening(f, -6.2 if s < 0 else 2.04, -2.04 if s < 0 else 3.95,
                -.83, 6.55, s*2.99, .786, 1.23, 3.09, .53)
        f.box(stone, s*3.806, 2.56, .128, .46, 5.51, .32)
        f.box(coping, s*3.806, 5.36, .133, .523, .146, .42)
    f.wall(-2.04, 2.04, -.83, 4.82)
    opening(f, -2.04, 2.04, 4.82, 8.41, 0, 3.37, 5.09, 6.82, .95, 8, 2)
    f.box(plinth, -1.12, -.27, 0, 10.17, .94, .27)
    back = Elevation(body, 0, 14, pi)
    back.wall(-6.2, 6.2, -.83, 6.65)
    back.poly(stone, [(-6.2, 6.65, 0), (6.2, 6.65, 0), (0, 10.56, 0)])
    back.box(plinth, 0, -.27, 0, 12.42, .94, .27)
    place(body.build('01 · Nave and choir'))

    porch = Assembly()
    p = Elevation(porch, 0, -15.3)
    opening(p, -1.94, 1.94, -.83, 3.897, 0, 2.18, .60, 2.763, .71, 6, 1, True)
    p.poly(stone, [(-1.94, 3.897, 0), (1.94, 3.897, 0), (0, 5.081, 0)])
    for s in sides:
        p.box(stone, s*1.65, 1.54, -.665, .587, 4.692, 1.322)
        p.box(stone, s*1.78, .921, .061, .426, 2.273, .295)
        p.box(coping, s*1.78, 2.076, .061, .471, .116, .362)
    stairs(p, 0, 2.67, 4, 1.7)
    gable(porch, 2.092, 3.91, 5.185, -15.52, -13.96, False)
    place(porch.build('02 · Entry portal and steps'))

    side = Assembly()
    wall = Elevation(side)
    opening(wall, -2, 2, -.83, 4.57, 0, 1.48, 1.04, 3.48, .706, 4)
    opening(wall, -2, 2, 4.57, 6.65, 0, 1.35, 4.94, 5.88, 0, 3, 2, glazing=dark)
    wall.box(plinth, 0, -.27, .024, 4, .94, .225)
    wall.box(stone, -1.79, 2.60, .091, .411, 6.406, .31)
    wall.box(sill, -1.79, 5.85, .106, .471, .144, .36)
    for u in (-1.56, -.52, .52, 1.56):
        wall.box('584233', u, 6.01, .29, .102, .18, .69)
    bay = side.build('03 · Lancet and clerestory')
    for s in sides:
        for i in range(6 if s > 0 else 7):
            place(bay, (s*6.2, 12-4*i, 0), s*pi/2)

    roof = Assembly()
    gable(roof, 6.84, 6.327, 10.62, -14.47, 14.47)
    for s in sides:
        wall = Elevation(roof, s*6.2, 0, s*pi/2)
        wall.box('564439', 2.43 if s > 0 else 0, 6.245, .652, 24.1 if s > 0 else 28.97, .105, .154)
        for u in (-13.4, 13.4):
            if u < 0 and s > 0:
                continue
            wall.rod('463c32', (u, 6.244, .655), (u, 5.81, .135), .065)
            wall.rod('463c32', (u, 5.81, .135), (u, .166, .135), .065)
            wall.rod('463c32', (u, .166, .135), (u, .091, .314), .065)
    place(roof.build('04 · Pan tiles and gutters'))


def tower():
    group = Assembly()
    for side in range(4):
        a = side*pi/2
        f = Elevation(group, 6.2+2.25*sin(a), -11.784-2.25*cos(a), a)
        if side == 0:
            opening(f, -2.25, 2.25, -.83, 4.572, 0, 1.167, .45, 2.84, .757, 3, 1, True)
            stairs(f, 0, 1.89, 3, 1.45)
        elif side == 1:
            opening(f, -2.25, 2.25, -.83, 4.572, 0, .964, 1.071, 3.11, .773, 2, 3)
        else:
            f.wall(-2.25, 2.25, -.83, 4.572)
        for s in sides:
            opening(f, -2.25 if s < 0 else 0, 0 if s < 0 else 2.25, 4.572, 10.83,
                    s*.746, .783, 5.331, 8.04, .777, 2, 3, glazing=glass if side < 2 else dark)
            f.box(stone, s*1.929, 4.27, .098, .635, 9.63, .236)
            for h in (4.66, 9.13):
                f.box(coping, s*1.929, h, .128, .709, .136, .332)
        for h, w, d, color in [(-.09, .58, .206, plinth), (4.518, .14, .185, sill),
                               (4.617, .065, .211, coping), (9.31, .141, .196, sill),
                               (9.45, .087, .217, coping), (10.71, .195, .213, grey)]:
            f.box(color, 0, h, d/2, 4.5+2*d, w, d+.012)
        for i in range(-2, 3):
            f.box('513829', i*.904, 10.435, .201, .151, .426, .444)
        f.box('dcc3a0', 0, 10.819, .207, 5.368, .096, .523)
        f.box('4d372b', 0, 10.916, .464, 5.437, .167, .12)
        group.face(tile, [f.p(-2.729, 10.994, .485), f.p(2.729, 10.994, .485),
                          (6.2, -11.784, 12.087)], [(0,0), (2.1,0), (1.05,1.33)])
        f.rod('743829', (2.729, 10.994, .485), (0, 12.087, -2.25), .076, 8)
    place(group.build('05 · Square tower and paired lancets'))


def ivy():
    group = Assembly()
    colors = ('627036', '748842', '53612a', '435325', '475932', '869947')
    for x, y, angle, height in [(8.183, -14.29, 0, 9.93), (8.71, -13.72, pi/2, 9.72),
                                (-5.87, -14.11, 0, 5.78), (-6.45, -6, -pi/2, 4.21)]:
        f = Elevation(group, x, y, angle)
        prev = (0, 0, 0)
        for i in range(1, int(height*9)):
            h = i/9
            u = .13*sin(1.6*h)+.042*cos(4.27*h)
            curr = (u, h, .025)
            f.rod('574834', prev, curr, .016, 4)
            prev = curr
            if rng.random() < .19:
                continue
            for side in sides:
                for j in range(rng.randint(1, 3)):
                    w = rng.uniform(.067, .15)
                    a = u+side*(j+.62)*.11
                    b = h+rng.uniform(-.064, .073)
                    d = rng.uniform(.03, .11)
                    f.poly(rng.choice(colors), [(a, b-w, d+.07), (a+w*.72, b, d),
                                                 (a+.18*w, b+w*.54, d-.053), (a-w*.72, b, d)])
    place(group.build('06 · Climbing vines'))


nave()
tower()
ivy()

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.region_3d.view_location = (0, -4, 4.7)
            space.region_3d.view_distance = 29
            space.region_3d.view_rotation = Vector((-13, 26, -8)).to_track_quat('-Z', 'Y')

source = ROOT/'models/ZhijiangChapel.blend'
glb = ROOT/'public/models/zhijiang-chapel.glb'
for dest in (source, glb):
    dest.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_gpu_instances=True,
                          export_vertex_color='MATERIAL', export_image_format='AUTO')
