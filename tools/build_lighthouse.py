"""Build the editable Qizhen Tower and a self-contained, Y-up game asset.
Run Blender in background with --factory-startup --python tools/build_lighthouse.py.
Dimensions in metres. South (the door) is Blender -Y / game +Z.
"""
from math import cos, sin, pi, tau
from pathlib import Path
from collections import defaultdict

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'models' / 'Qizhen.blend'
GLB = ROOT / 'public' / 'models' / 'qizhen.glb'
for dest in (SOURCE, GLB):
    dest.parent.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def paint(name, code, rough=.67, metal=0):
    rgb = bytes.fromhex(code)
    color = [((c / 255 + .055) / 1.055) ** 2.4 for c in rgb] + [1]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return mat


brick = paint('Masonry', 'ffffff')
texture = brick.node_tree.nodes.new('ShaderNodeTexImage')
texture.location = (-560, 290)
texture.image = bpy.data.images.load(str(ROOT / 'public/textures/red_brick.jpg'))
texture.image.pack()
brick.node_tree.links.new(texture.outputs['Color'], brick.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
clay = paint('Terra cotta', 'a55537')
stone = paint('Limestone', 'e2d5bb')
shade = paint('Sandstone', 'ba9974')
iron = paint('Marine steel', '243745', .36, .48)
zinc = paint('Satin nickel', 'aab9bb', .32, .43)
brass = paint('Brass', 'dba350', .32, .58)
cap = paint('Patinated copper', '367071', .43, .36)
windows = paint('Windows', '28414e', .17, .13)
lens = paint('Fresnel', 'ffe6af', .19, .18)
glass = paint('Lantern glass', '94ccdc', .12)
glass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .16
glass.diffuse_color = (*glass.diffuse_color[:3], .16)
glass.surface_render_method = 'BLENDED'

# Batch parts by material and architectural level, keeping each level editable.
groups = defaultdict(list)
level = '01 Portal'


def point(a, r, h, x=0):
    return (r*sin(a)+x*cos(a), -r*cos(a)+x*sin(a), h)


def face(mat, pts, uv=None, smooth=False):
    groups[level, mat].append((pts, uv, smooth))


def revolve(mat, profile, n=72, gap=0, smooth=True):
    for i in range(n):
        a, b = (gap + (tau - 2*gap)*j/n for j in (i, i+1))
        for (r, h), (s, z) in zip(profile, profile[1:]):
            pts = [point(a, r, h), point(b, r, h), point(b, s, z), point(a, s, z)]
            uv = None
            if mat == brick:
                uv = [(angle * 3.5, v) for angle, v in ((a, h), (b, h), (b, z), (a, z))]
            if not r:
                pts.pop(0)
            if not s:
                pts.pop(-1)
            face(mat, pts, uv, smooth and h != z)


def drum(mat, r, bottom, top, n=72):
    revolve(mat, [(0, bottom), (r, bottom), (r, top), (0, top)], n)


def bar(mat, p, q, radius, n=6):
    p, q = Vector(p), Vector(q)
    axis = (q-p).normalized()
    x = axis.orthogonal().normalized()*radius
    y = axis.cross(x)
    ring = [x*cos(tau*i/n) + y*sin(tau*i/n) for i in range(n)]
    for i, v in enumerate(ring):
        u = ring[i-1]
        face(mat, [p+u, p+v, q+v, q+u], smooth=True)
    face(mat, [q+v for v in ring])
    face(mat, [p+v for v in reversed(ring)])


def slab(mat, a, r, h, w, depth, height, x=0):
    # points ordered counterclockwise when viewed from above
    corners = [point(a, r+v*depth/2, h+k*height/2, x+u*w/2) for k in (-1, 1)
               for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    for ids in ((0,3,2,1), (4,5,6,7), (0,1,5,4), (1,2,6,5), (2,3,7,6), (3,0,4,7)):
        face(mat, [corners[i] for i in ids])


def rail(radius, bottom, height, count):
    for h, t, m in [(0.22, .022, zinc), (height*.52, .025, zinc), (height, .047, iron)]:
        profile = [(radius+t*cos(i*tau/8), bottom+h+t*sin(i*tau/8)) for i in range(9)]
        revolve(m, profile)
    for i in range(count):
        a = tau*i/count
        bar(iron, point(a, radius, bottom), point(a, radius, bottom+height), .038)
        slab(zinc, a, radius, bottom+.06, .13, .13, .12)
        slab(brass, a, radius, bottom+height-.088, .089, .089, .055)


# Collar the existing game's room without intruding into its two-metre opening.
gap = .292
revolve(brick, [(4.17, .06), (4.17, 3.63)], gap=gap)
revolve(shade, [(4.34, 0), (4.34,.32), (4.24,.43), (4.24,.55), (4.16,.59)], gap=gap)
for side in (-1, 1):
    slab(stone, 0, 3.95, 1.79, .33, .5, 3.5, side*1.25)
    for z in (.32, 2.69, 3.42):
        slab(shade, 0, 3.97, z, .45, .56, .14, side*1.25)
    for z in (.57, 1.05, 1.53, 2.01, 2.49):
        slab(stone, 0, 4.16, z, .345, .14, .443, side*1.25)
slab(stone, 0, 4, 3.46, 3.2, .82, .15)
revolve(stone, [(3.89,3.51), (4.32,3.51), (4.32,3.65), (4.2,3.78), (4.2,3.91), (4.04,4)])
level = '02 Brick shaft'
revolve(brick, [(4.07,3.94), (3.16,23.36)], 96)
for z in (4.2, 22.7):
    r = 4.07 - .91*(z-3.94)/19.42
    revolve(clay, [(r-.02,z), (r+.07,z), (r+.07,z+.16), (r-.02,z+.2)])

# Recessed-looking arched lights with a segmented voussoir and a raised keystone.
level = '03 Arched lights'
for j in range(4):
    for i in range(4):
        a = i*pi/2
        h = 5.54 + 4.68*j
        r = 4.07 - .91*(h-3.94)/19.42
        slab(iron, a, r, h+.56, .84, .15, 1.31)
        slab(windows, a, r+.079, h+.56, .71, .025, 1.24)
        for x in (-.448, .448):
            slab(shade, a, r+.04, h+.56, .12, .22, 1.34, x)
        slab(iron, a, r+.11, h+.74, .045, .048, 1.71)
        for offset in (.33,.79,1.19):
            slab(iron, a, r+.11, h+offset, .76,.06,.048)
        slab(stone, a, r+.07, h-.145, 1.2, .39, .15)
        slab(shade, a, r+.03, h-.25, 1.04, .27, .09)
        def arch(t, s, offset):
            return point(a, r+offset, h+1.2+s*sin(t), s*cos(t))
        for k in range(11):
            l, u = k*pi/11, (k+1)*pi/11
            edge = .584 if k == 5 else .512
            face(windows, [arch(l,.412,.09), arch(u,.412,.09), arch(0,0,.09)])
            m = stone if k%2 else shade
            face(m, [arch(l,edge,.154), arch(u,edge,.154), arch(u,.39,.154), arch(l,.39,.154)])
            face(m, [arch(l,edge,-.11), arch(u,edge,-.11), arch(u,edge,.154), arch(l,edge,.154)])
            face(shade, [arch(l,.39,.154), arch(u,.39,.154), arch(u,.39,.07), arch(l,.39,.07)])

level = '04 Corbels and gallery'
revolve(clay, [(3.15,23), (3.36,23.15), (3.36,23.32), (3.91,24.22)])
for i in range(32):
    a = i*tau/32
    slab(shade, a, 3.4,23.55,.23,.35,.54)
    slab(stone, a,3.64,23.86,.28,.51,.29)
    slab(stone, a,3.82,24.06,.34,.57,.19)
revolve(stone, [(3.7,24.1), (4.16,24.1), (4.16,24.28), (4.05,24.32), (4.05,24.49),
                (4.16,24.49), (4.16,24.64), (0,24.64)])
rail(3.94, 24.64, 1.17, 32)
drum(iron, 1.2, 24.62, 27.28)
for i in range(12):
    a = i*tau/12
    slab(cap,a,1.19,25.95,.57,.06,2.33)
    slab(zinc,a,1.211,26.32,.33,.025,.63)
    slab(windows,a,1.235,26.32,.29,.033,.59)
    bar(zinc, point(a,1.17,26.77), point(a,2.8,27.4),.061)
drum(brass,1.248,24.77,24.83)
drum(brass,1.248,26.81,26.87)
revolve(iron, [(1.18,27.01), (2.68,27.33), (3.38,27.33), (3.38,27.49), (0,27.49)])
drum(zinc,3.42,27.46,27.58)
rail(3.21,27.58,1.01,24)

level = '05 Lantern room'
drum(iron,2.32,27.58,28.12,16)
drum(brass,2.36,28.09,28.18,16)
revolve(glass, [(2.21,28.18), (2.21,30.29)],16,smooth=False)
for i in range(16):
    a = i*tau/16
    slab(iron,a,2.214,29.17,.092,.146,2.29)
    slab(zinc,a,2.288,29.17,.047,.028,2.29)
    slab(cap,a+pi/16,2.292,27.81,.81,.049,.36)
    for z in (28.23, 30.13):
        slab(brass,a,2.24,z,.153,.17,.106)
drum(iron,.52,28.16,30.36)
for i in range(12):
    z = 28.32+i*.146
    revolve(lens, [(.53,z), (.87,z+.055), (.92,z+.105), (.56,z+.146)],48)
for z in (28.25, 29.2, 30.108):
    drum(brass,.97,z,z+.072,48)
level = '06 Copper cupola'
drum(iron,2.44,30.24,30.41,32)
drum(brass,2.57,30.39,30.46,32)
profile = [(2.78,30.46), (2.78,30.55), (2.47,30.64), (2.2,31.01),
           (1.66,31.44), (.92,31.77), (.33,31.91), (.24,32.18)]
revolve(cap, profile,64)
for i in range(16):
    a = i*tau/16
    for p,q in zip(profile[1:],profile[2:]):
        bar(iron, point(a,*p), point(a,*q),.044)
drum(brass,.31,32.14,32.24,24)
drum(iron,.106,32.23,33.57,16)
revolve(brass, [(.09,32.38),(.205,32.48),(.209,32.59),(.09,32.72)],24)
drum(brass,.059,33.55,33.99,12)

for (name, mat), faces in groups.items():
    collection = bpy.data.collections.get(name)
    if not collection:
        collection = bpy.data.collections.new(name)
        scene.collection.children.link(collection)
    verts = {}
    faces_idx = []
    for pts, uv, smooth in faces:
        faces_idx.append([verts.setdefault(tuple(round(v,6) for v in pt),len(verts)) for pt in pts])
    mesh = bpy.data.meshes.new(name + ' - ' + mat.name)
    mesh.from_pydata(list(verts), [], faces_idx)
    mesh.materials.append(mat)
    if mat == brick:
        layer = mesh.uv_layers.new()
    for poly, (_, uv, smooth) in zip(mesh.polygons, faces):
        poly.use_smooth = smooth
        if uv:
            for idx, coord in zip(poly.loop_indices, uv):
                layer.data[idx].uv = coord
    mesh.update()
    obj = bpy.data.objects.new(mesh.name,mesh)
    collection.objects.link(obj)

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.color_type = 'TEXTURE'
            space.region_3d.view_location = (0,0,16.9)
            space.region_3d.view_distance = 48
            space.region_3d.view_rotation = Vector((-8,32,-4)).to_track_quat('-Z','Y')

bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=True)
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_image_format='AUTO')
