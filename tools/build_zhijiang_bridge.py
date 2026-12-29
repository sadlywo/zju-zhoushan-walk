"""Zhijiang's 情人桥, in metres. Run from the project root with
blender -b --factory-startup --python-exit-code 1 --python tools/build_zhijiang_bridge.py

2025 views along the deck and from the water's edge:
https://you.ctrip.com/travels/Hangzhou14/4177147.html
Side elevation: https://k.sina.cn/article_7055644253_p1a48c965d00100pba9.html
Estimated dimensions of the present concrete bridge, not the former wooden one.
X follows the deck, top at Z=0, water around Z=-2.30. The inscribed stone is
on the left of the -X landing. Textures and lettering are generated here.
"""
from math import cos, sin, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'models/ZhijiangBridge.blend'
GLB = ROOT / 'public/models/zhijiang-bridge.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(51)
prng = np.random.default_rng(51)
SIZE = 512
y, x = np.indices((SIZE, SIZE)) / SIZE


def noise(nx, ny):
    """Periodic value noise with independent frequencies for grain and runs."""
    q = prng.uniform(-1, 1, (ny, nx))
    i, j = (x*nx).astype(int), (y*ny).astype(int)
    u, v = x*nx-i, y*ny-j
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    a = q[j, i]*(1-u) + q[j, (i+1) % nx]*u
    b = q[(j+1) % ny, i]*(1-u) + q[(j+1) % ny, (i+1) % nx]*u
    return a*(1-v)+b*v


def material(name, rgb=None, roughness=.83):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = roughness
    tint = nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Tint'
    tint.location = (-580, 170)
    color = tint.outputs['Color']
    if rgb is not None:
        image = bpy.data.images.new(name, SIZE, SIZE, alpha=False)
        rgba = np.ones((SIZE, SIZE, 4), dtype=np.float32)
        rgba[:, :, :3] = np.clip(rgb/255, 0, 1)
        image.pixels.foreach_set(rgba.ravel())
        image.pack()
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        tex.location = (-580, -80)
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.location = (-260, 160)
        links.new(color, mix.inputs[1])
        links.new(tex.outputs[0], mix.inputs[2])
        color = mix.outputs[0]
    links.new(color, shader.inputs['Base Color'])
    return mat


# Long sweeping grain, occasional elliptical knots, and worn patches of stain.
warp = 2.4*noise(3, 7) + .37*noise(7, 24)
knots = np.zeros_like(x)
for u, v in [(.2, .26), (.66, .54), (.38, .86)]:
    radius = np.hypot((x-u)*10, (y-v)*27)
    knots += np.exp(-radius**2) * (np.sin(radius*15)*16-16)
    warp += (y-v)*np.exp(-radius**2)*145
grain = np.sin(tau*y*90 + warp*3)
d = 7*noise(4, 18)+9*noise(21, 260)+6*noise(12, 42)+7*noise(512, 512)
d += 5*grain + knots - 6*grain**6
wood = material('Oiled red cedar', np.array([170, 107, 81])+d[:, :, None], .66)

# Moisture collects along the lip of the slab and leaves dark vertical trails.
streaks = noise(36, 3)*.23+noise(99, 4)*.08+noise(200, 8)*.05
damp = np.clip((y-.77+streaks)*4, 0, 1)
grit = noise(16, 16)*9 + noise(84, 84)*7 + noise(512, 512)*13
concrete = material('Rainwashed concrete', np.array([210, 207, 191])+grit[:, :, None]
                    - damp[:, :, None] * np.array([110, 104, 117]))
flecks = noise(512, 512)*40 + noise(126, 126)*30 + noise(57, 57)*18
veins = 55*np.exp(-np.abs(noise(4, 4)+noise(29, 29)*.16+noise(80, 80)*.1)*19)
lichen = np.clip(noise(8, 8)+noise(56, 56)*.6, 0, 1)
granite = material('Speckled granite', np.array([221, 225, 224])+(flecks+veins)[:, :, None]
                   - lichen[:, :, None]*np.array([61, 42, 75]))
paint = material('Lettering and leaves')


def tint(c):
    if isinstance(c, str):
        return tuple((i/255)**2.2 for i in bytes.fromhex(c))+(1,)
    return (c, c, c, 1)


class Part:
    """Editable assemblies, repeated by linking one mesh at each bay."""
    def __init__(self, name, mat):
        self.mesh = bpy.data.meshes.new(name)
        self.mesh.materials.append(mat)
        self.verts, self.faces, self.colors, self.uv = {}, [], [], []

    def face(self, points, shade, uv=None):
        self.faces.append([self.verts.setdefault(tuple(p), len(self.verts)) for p in points])
        self.colors.extend([tint(shade)]*len(points))
        if self.mesh.materials[0] == granite:
            uv = [(y+.3*x, z+.48*x) for x, y, z in points]
        self.uv.extend(uv or [(0, 0)]*len(points))

    def finish(self):
        m = self.mesh
        m.from_pydata(list(self.verts), [], self.faces)
        layer = m.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='CORNER')
        layer.data.foreach_set('color', np.asarray(self.colors, dtype=np.float32).ravel())
        if m.materials[0] != paint:
            layer = m.uv_layers.new()
            layer.data.foreach_set('uv', np.asarray(self.uv, dtype=np.float32).ravel())
        m.update()
        return self

    def place(self, where=(0, 0, 0)):
        obj = bpy.data.objects.new(self.mesh.name, self.mesh)
        scene.collection.objects.link(obj)
        obj.location = where

    def beam(self, center, dims, shade=1, bevel=0):
        # Extrude the chamfered section along the longest dimension.
        a = dims.index(max(dims))
        b, c = (a+1) % 3, (a+2) % 3
        h, w, d = dims[a]/2, dims[b]/2, dims[c]/2
        r = bevel
        section = [(-w, -d), (w, -d), (w, d), (-w, d)]
        if r:
            section = [(-w+r, -d), (w-r, -d), (w, -d+r), (w, d-r),
                       (w-r, d), (-w+r, d), (-w, d-r), (-w, -d+r)]
        ends = []
        for s in (-1, 1):
            ring = []
            for j, k in section:
                p = list(center)
                p[a] += s*h
                p[b] += j
                p[c] += k
                ring.append(p)
            ends.append(ring)
            cap = ring[::s]
            self.face(cap, shade, [(p[b], p[c]) for p in cap])
        u, v = rng.random(), rng.random()
        for i in range(len(section)):
            p, q = ends[0][i-1], ends[0][i]
            width = ((p[b]-q[b])**2 + (p[c]-q[c])**2)**.5
            pts = [p, q, ends[1][i], ends[1][i-1]]
            if self.mesh.materials[0] == concrete:
                uv = [((p[0]+p[1])/3.1, .54+.865*(p[2]-center[2])/dims[2]) for p in pts]
            else:
                uv = [(u, v), (u, v+width), (u+h, v+width), (u+h, v)]
            self.face(pts, shade*.58 if a == 1 and width < .006 else shade, uv)
            v += width


# Two parallel cast ribs with open haunches. The ribs run into the banks
# beneath the deck. Cross beams are visible through the arch from the shore.
frame = Part('01 · Twin arch and abutments', concrete)


def soffit(x):
    return -.69 - 1.81*(x/8.7)**2 - .18*(x/8.7)**6


def rib(cy):
    prev = None
    for x in np.linspace(-9.12, 9.12, 65):
        low = soffit(x)
        high = min(-.21, low+.55)
        ring = [(x, cy+j*.18, z) for j, z in [(-1, low), (1, low), (1, high), (-1, high)]]
        if prev:
            for i in range(4):
                pts = [prev[i-1], prev[i], ring[i], ring[i-1]]
                uv = [(a/3.65, .76+(z+.23)/4.35) for a, b, z in pts]
                frame.face(pts, [1, .59, 1, .8][i], uv)
        else:
            frame.face(ring[::-1], .74)
        prev = ring
    frame.face(prev, .74)
    frame.beam((0, cy, -.417), (20.99, .354, .406), .96, .012)


for side in (-1, 1):
    rib(side*.982)
    frame.beam((9.07*side, 0, -3.08), (1.04, 2.42, 1.37), .62)
    frame.beam((10.19*side, 0, -1.825), (.61, 2.47, 3.18), .8)
    frame.beam((10.12*side, 0, -.49), (.72, 2.49, .48), .89, .028)
for x in (-7.1, -5, -2.5, 0, 2.5, 5, 7.1):
    frame.beam((x, 0, soffit(x)+.262), (.25, 1.81, .42), .7)
frame.beam((0, 0, -.168), (21, 2.49, .162), .74, .009)
frame.finish().place()

deck = Part('02 · Crosswise decking and stringers', wood)
for y in (-1.19, -.76, -.38, 0, .38, .76, 1.19):
    deck.beam((0, y, -.067), (21, .087, .046), .49)
for n in range(150):
    deck.beam((-10.43+n*.14, 0, -.022), (.136, 2.493, .044), rng.uniform(.78, 1), .003)
deck.finish().place()

pitch = 20.82/15
post = Part('03 · Newel and moulded cap', wood)
post.beam((0, 0, .526), (.147, .147, 1.12), .83, .005)
post.beam((0, 0, 1.114), (.16, .16, .092), .76, .005)
post.beam((0, 0, 1.164), (.191, .191, .037), .89, .006)
post.beam((0, 0, 1.186), (.169, .169, .012), .97)
post.finish()
bay = Part('04 · Double register balustrade', wood)
for z, w, h, k in [(.134, .075, .061, .72), (.876, .092, .112, .94),
                    (1.071, .095, .065, .86), (1.117, .113, .036, .99)]:
    bay.beam((0, 0, z), (pitch-.144, w, h), k, .005)
for i in range(-3, 4):
    bay.beam((i*.156, 0, .493), (.067, .064, .662), rng.uniform(.76, .92), .003)
for s in (-1, 1):
    bay.beam((s*.209, 0, .983), (.064, .064, .117), .84)
bay.beam((0, 0, .052), (.058, .054, .105), .67)
bay.finish()
for side in (-1, 1):
    for n in range(16):
        x = (n-7.5)*pitch
        post.place((x, side*1.14, 0))
        if n < 15:
            bay.place((x+pitch/2, side*1.14, 0))


# Natural marker at the western landing, faceted around a flat dressing.
stone = Part('05 · Entrance marker', granite)
palette = ['818879', '868d80', '959183', '898e81', '909282', '8a8c7b']
prev = None
for z, scale in [(-.23, .86), (.03, 1.03), (.24, .97), (.47, 1),
                 (.7, .94), (.81, .86), (.91, .62)]:
    ring = []
    for i in range(20):
        a = tau*i/20
        r = scale*rng.uniform(.88, 1.1)
        dx = .36*r*cos(a)
        dy = .377*r*sin(a)
        if 8 <= i <= 12 and .01 < z < .79:
            dx = -.239
        ring.append((dx, dy, z+rng.uniform(-.027, .027)))
    if prev:
        for i in range(20):
            stone.face([prev[i-1], prev[i], ring[i]], rng.choice(palette))
            stone.face([prev[i-1], ring[i], ring[i-1]], rng.choice(palette))
    else:
        stone.face(ring[::-1], palette[0])
    prev = ring
for i in range(20):
    stone.face([ring[i-1], ring[i], (.04, 0, .96)], rng.choice(palette[1:4]))
stone.finish().place((-10.9, 1.75, 0))

# Tapered vermilion strokes drawn on a 10-unit grid. The source file
# remains portable and does not depend on a particular Chinese font.
inscription = [
    [ # 情
        [(1.2, 2.6, .36), (.98, 4, .91), (.55, 4.9, .33)],
        [(1.9, .62, .25), (2.53, 1.12, 1.05), (2.3, 8.6, .83), (2.11, 9.4, .26)],
        [(2.52, 2.32, .23), (3.35, 3.05, .73), (3.58, 3.56, .29)],
        [(3.87, 1.91, .34), (6.43, 1.54, .59), (8.71, 1.32, .45)],
        [(4.42, 3.12, .33), (7.28, 2.68, .54), (8.26, 2.65, .39)],
        [(5.88, .29, .33), (6.53, .64, .94), (6.25, 4.14, .68)],
        [(3.39, 4.46, .39), (7.39, 3.96, .69), (9.39, 3.92, .55)],
        [(4.43, 5, .65), (4.56, 7.49, .86), (4.26, 9.54, .45)],
        [(4.39, 5.36, .45), (7.96, 4.96, .78), (8.11, 5.28, .77),
         (8.04, 9.01, .91), (7.7, 9.39, .64), (6.54, 8.64, .08)],
        [(4.58, 6.68, .36), (6.88, 6.35, .57), (7.61, 6.38, .25)],
        [(4.36, 8.03, .39), (6.79, 7.68, .56), (7.59, 7.69, .25)]],
    [ # 人
        [(4.55, 1.13, .31), (5.2, 1.73, 1.43), (4.35, 4.57, 1.2),
         (3.16, 6.62, .94), (1.48, 8.09, .62), (.25, 8.77, .09)],
        [(4.84, 3.5, .34), (5.99, 5.42, .61), (7.37, 6.85, 1.03),
         (8.47, 7.54, 1.44), (9.9, 7.94, .22)]],
    [ # 桥
        [(.55, 3.53, .53), (3.52, 2.92, .73), (4.05, 2.94, .17)],
        [(1.94, .52, .31), (2.6, 1.02, .95), (2.42, 8.43, .91), (2.3, 9.51, .31)],
        [(2.31, 3.57, .72), (1.57, 5.37, .76), (.24, 7.25, .11)],
        [(2.66, 4.5, .21), (3.65, 5.28, .79), (3.82, 5.72, .12)],
        [(8.32, .31, .27), (8.02, .83, .91), (6.65, 1.23, .69), (4.3, 1.7, .1)],
        [(3.9, 3.29, .47), (7.36, 2.82, .69), (9.39, 2.83, .36)],
        [(6.32, 1.34, .85), (5.97, 3.41, .84), (5.28, 4.97, .76), (3.53, 6.89, .12)],
        [(6.7, 3.16, .29), (7.93, 4.48, .71), (9.07, 5.28, 1.01), (9.92, 5.52, .16)],
        [(5.16, 5.62, .33), (5.65, 6.05, .87), (5.26, 8.04, .75), (3.77, 9.69, .11)],
        [(7.47, 5.52, .42), (7.84, 6.01, .95), (7.83, 8.84, .84), (7.66, 9.66, .28)]],
]
ink = Part('06 · 情人桥', paint)
for row, strokes in enumerate(inscription):
    for n, path in enumerate(strokes):
        # Round turns while retaining the taper at each end.
        samples = []
        for i in range(len(path)-1):
            a, b, c, d = (np.array(path[max(0, min(k, len(path)-1))]) for k in range(i-1, i+3))
            for t in (0, .33, .67):
                samples.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d))))
        path = [*samples, path[-1]]
        prev = None
        for j, (u, v, w) in enumerate(path):
            d = np.subtract(path[min(len(path)-1, j+1)], path[max(0, j-1)])[:2]
            a, b = d/np.linalg.norm(d)*w*.009
            pair = [(-.241-n*.00011, (5-u)*.018+s*b, .675-.191*row-v*.017-s*a)
                    for s in (-1, 1)]
            if prev:
                for tri in ([prev[0], prev[1], pair[1]], [prev[0], pair[1], pair[0]]):
                    p, q, r = map(Vector, tri)
                    if (q-p).cross(r-p).x > 0:
                        tri.reverse()
                    ink.face(tri, 'aa3322')
            prev = pair
ink.finish().place((-10.9, 1.75, 0))

# A few camphor leaves lodge along the edges and in the board gaps.
leaves = Part('07 · Windfall', paint)
for n in range(235):
    x = rng.uniform(-10.38, 10.38)
    y = rng.choice([-1, 1])*(1-rng.random()**4)*1.06
    angle = rng.uniform(0, tau)
    u, v = cos(angle), sin(angle)
    size = rng.uniform(.042, .108)
    tips = [(x+s*size*u, y+s*size*v, .006+rng.random()*.008) for s in (-.5, .5)]
    for side in (-1, 1):
        w = side*size*.223
        mid = (x-w*v, y+w*u, .002)
        leaves.face([tips[0], mid, tips[1]][::-side],
                    rng.choice(['a87934', 'ca9939', '966636', '99602c', '8d823e']))
leaves.finish().place()

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.region_3d.view_location = (0, 0, -.69)
            space.region_3d.view_distance = 19
            space.region_3d.view_rotation = Vector((10, 14, -6)).to_track_quat('-Z', 'Y')

for dest in (GLB, SOURCE):
    dest.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=True)
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_gpu_instances=True,
                          export_vertex_color='ACTIVE', export_image_format='AUTO')
