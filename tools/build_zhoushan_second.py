"""Blender 5 · build the second set of Zhoushan architectural assemblies.

Run blender -b --factory-startup -P tools/build_zhoushan_second.py.
Game coordinates are in metres, Y up. Each asset has its own editable mesh
and paint layer, and can be instanced with a single draw call in Three.js.
"""
import bpy
import math
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
paint = bpy.data.materials.new("Enamel")
paint.use_nodes = True
nodes = paint.node_tree.nodes
attribute = nodes.new("ShaderNodeVertexColor")
attribute.layer_name = "Tint"
attribute.location = (-380, 160)
paint.node_tree.links.new(attribute.outputs['Color'], nodes["Principled BSDF"].inputs["Base Color"])
nodes["Principled BSDF"].inputs['Roughness'].default_value = .52
vertices, faces, colors = [], [], []
objects = []
navy, frame, metal, steel, paper, ivory = 0x142939, 0x354b55, 0x839da3, 0xb1c2c3, 0xece8db, 0xf5f5ef
ink, sea, blue, teal, gold, orange, red = 0x13222a, 0x154b5c, 0x216593, 0x469897, 0xeab455, 0xe57e3c, 0x9d4233
oak, walnut, ash = 0xbb8d60, 0x714333, 0xd4b68b


def face(indices, color):
    faces.append(indices)
    colors.append(tuple(((color >> bit) & 255) / 255 for bit in (16, 8, 0)) + (1,))


def shell(rings, color, ends=True):
    # Points advance anticlockwise when viewed from the final ring.
    start = len(vertices)
    count = len(rings[0])
    for ring in rings:
        vertices.extend((x, -z, y) for x, y, z in ring)
    if ends:
        face(list(range(start, start+count))[::-1], color)
    for i in range(len(rings)-1):
        for j in range(count):
            a = start + i*count
            b, c = a+j, a+(j+1) % count
            face((b, c, c+count, b+count), color)
    if ends:
        first = start + count*(len(rings)-1)
        face(list(range(first, first+count)), color)


def prism(x, y, z, w, h, d, color, r=0):
    r = min(w*.47, d*.47, r)
    contour = []
    for u, v in [(1, 1), (1, -1), (-1, -1), (-1, 1)]:
        if r == 0:
            contour.append((x + u*w/2, z + v*d/2))
        else:
            cx, cz = x+u*(w/2-r), z+v*(d/2-r)
            a = (1-(u > 0))*2 + (u*v < 0)
            for j in range(4):
                angle = (1 - a - j/3) * math.pi/2
                contour.append((cx+math.cos(angle)*r, cz+math.sin(angle)*r))
    shell([[(u, y+dy, v) for u, v in contour] for dy in (-h/2, h/2)], color)


def rod(a, b, radius, color, n=12):
    axis = (Vector(b) - Vector(a)).normalized()
    u = axis.orthogonal().normalized() * radius
    v = axis.cross(u)
    circle = [u*math.cos(math.tau*i/n)+v*math.sin(math.tau*i/n) for i in range(n)]
    shell([[Vector(p)+q for q in circle] for p in (a, b)], color)


def column(x, y, z, r, h, color, n=16):
    rod((x, y-h/2, z), (x, y+h/2, z), r, color, n)


def save(name, x, z):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    tint = mesh.color_attributes.new("Tint", "BYTE_COLOR", "CORNER")
    for poly, color in zip(mesh.polygons, colors):
        for i in poly.loop_indices:
            tint.data[i].color_srgb = color
    mesh.update()
    mesh.materials.append(paint)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = (x, -z, 0)
    objects.append(obj)
    vertices.clear()
    colors.clear()
    faces.clear()


# Maritime collections · oak library stacks with brass rails and engraved
# reference bands. The top row is deliberately incomplete to reveal the back.
prism(0, .085, 0, 2.52, .17, .52, walnut, .039)
for x in (-1.22, 0, 1.22):
    prism(x, 1.2, 0, .064, 2.25, .49, oak, .02)
prism(0, 1.25, -.215, 2.43, 2.26, .052, walnut)
for j in range(6):
    y = .2 + j*.348
    prism(0, y, 0, 2.464, .038, .463, ash, .012)
    for k in (-1, 1):
        rod((k*.61-.55, y+.057, .226), (k*.61+.55, y+.057, .226), .009, gold, 7)
        for i in range(14 - (3 if j == 5 else 0)):
            x = k*.61 + (i-6.5)*.079
            c = (j*3+i+2*(k+1)) % 8
            h = [.239, .291, .268, .28][(i//3+j) % 4]
            prism(x, y+.02+h/2, .034, .074, h, .312, (sea, teal, red, navy, paper, blue, walnut, gold)[c])
            prism(x, y+.02+h*.8, .192, .059, .013, .005, ink if c == 4 else paper)
            if c in (1, 2, 3):
                prism(x, y+.103, .192, .04, .043, .005, ivory)
prism(0, 2.315, 0, 2.58, .144, .537, oak, .045)
prism(0, 2.25, .27, 2.43, .014, .009, gold)
save('Stacks', -4, 0)

# Smart lectern and dual-screen AV rack.
for x in (-.58, .58):
    prism(x, .5, 0, .129, 1, .75, oak, .054)
prism(0, .504, .21, 1.08, .82, .21, sea, .042)
prism(0, 1.014, 0, 1.46, .099, .81, ash, .064)
for i in range(5):
    prism(0, .21+i*.055, .32, .94, .021, .023, frame)
prism(.21, 1.137, -.124, .088, .22, .083, steel)
prism(.21, 1.326, -.11, .643, .389, .074, ink, .026)
prism(.21, 1.33, -.07, .61, .333, .013, blue)
for j in range(5):
    prism(.21, 1.071, .14+j*.032, .519, .02, .026, frame)
rod((-.46, 1.04, -.18), (-.46, 1.457, .045), .012, navy)
rod((-.46, 1.44, .035), (-.46, 1.488, .067), .032, frame)
for i in range(7):
    prism(-.52+.041*i, 1.08, .207, .029, .028, .052, (red, gold, teal)[i % 3])
save('Lectern', 0, 0)

# Split-beam optical analyser with sample carousel and optical train.
prism(0, .075, 0, 1.82, .15, .758, navy, .06)
prism(0, .24, 0, 1.8, .23, .74, ivory, .045)
prism(0, .4, -.18, 1.799, .12, .38, metal, .04)
for i in range(12):
    prism(.46+i*.028, .23, .372, .015, .115, .015, ink)
for i in range(4):
    rod((.055*i-.06, .23, .371), (.055*i-.06, .23, .39), .018, (red, orange, teal, blue)[i])
prism(-.51, .229, .37, .47, .176, .031, sea, .01)
for i in range(18):
    h = .022 + .093*math.exp(-.084*(i-9)**2)
    prism(-.68+.019*i, .161+h*.5, .389, .012, h, .008, 0x82efcb)
for x in (-.695, .698):
    prism(x, .613, -.081, .345, .52, .493, ivory, .031)
    prism(x, .737, .17, .24, .091, .012, blue)
    rod((x, .69, -.1), (x*.681, .69, -.1), .095, frame, 24)
    rod((x, .69, -.1), (x*.649, .69, -.1), .06, blue, 24)
for x in (-.33, .33):
    column(x, .55, -.1, .022, .213, metal)
    rod((x-.019, .69, -.1), (x+.019, .69, -.1), .099, steel, 24)
    rod((x-.021, .69, -.1), (x+.021, .69, -.1), .071, teal, 24)
column(0, .488, .074, .241, .115, frame, 32)
for i in range(12):
    a = math.tau*i/12
    x, z = .176*math.sin(a), .074+.176*math.cos(a)
    for y, h, r, color in [(.576, .064, .037, steel), (.676, .148, .029, (teal, blue, gold, sea)[i%4]),
                           (.762, .033, .031, ivory)]:
        column(x, y, z, r, h, color)
save('Optics', 3, 0)

# Ensuite vanity · tap, splashback, towel ladder and mirror.
prism(0, .42, 0, 1.072, .84, .555, oak, .044)
prism(0, .878, 0, 1.15, .083, .616, ivory, .04)
for i in range(3):
    prism(0, .195+.233*i, .284, .993, .224, .034, ash, .014)
    prism(0, .268+.233*i, .307, .507, .024, .041, frame, .011)
prism(0, .974, .05, .743, .142, .42, ivory, .128)
prism(0, 1.045, .05, .683, .004, .36, steel, .111)
column(0, 1.047, .044, .036, .009, frame)
column(0, 1.051, -.213, .024, .283, metal)
rod((0, 1.19, -.213), (0, 1.19, -.02), .023, steel)
column(0, 1.178, -.019, .024, .058, metal)
prism(0, 1.774, -.266, 1.064, 1.03, .082, frame, .02)
prism(0, 1.774, -.224, .997, .97, .012, 0xb3d4e0)
prism(0, 2.343, -.179, .91, .066, .204, ivory, .017)
for i in (0, 1):
    x = .442*(i*2-1)
    column(x, 1.025, -.121, .053, .212, (teal, gold)[i])
    column(x, 1.147, -.121, .036, .034, steel)
save('Vanity', -2, 2)

# Galley return counter · perforated waste chutes and stacks of trays.
prism(0, .46, 0, 2.382, .92, .67, steel, .061)
for i in range(3):
    x = (i-1)*.762
    prism(x, .469, .347, .72, .766, .06, metal, .013)
    prism(x, .74, .38, .394, .06, .035, navy)
    if i < 2:
        column(x, .926, 0, .249, .022, ivory, 32)
        column(x, .941, 0, .23, .017, ink, 32)
    else:
        for j in range(8):
            prism(x, .944+j*.029, 0, .58, .022, .436, (teal, paper)[j % 2], .048)
for x in (-1.14, 1.14):
    rod((x, .75, -.26), (x, 1.76, -.26), .033, frame)
for j in range(4):
    rod((-1.175, .914, .382+j*.056), (1.175, .914, .382+j*.056), .021, metal)
prism(0, 1.626, -.26, 2.384, .333, .081, sea)
save('TrayReturn', 1, 2)


# A small Zhoushan harbour launch, chine hull, wheelhouse, stern net drum,
# life belt, braced mast, running lights, rubber fenders and bow rails.
def hull(y, w, length):
    return [(x*w, y, z*length) for x, z in [(0, 1.03), (.65, .865), (.93, .52), (1, .12),
            (.991, -.68), (.84, -.95), (-.84, -.95), (-.991, -.68), (-1, .12), (-.93, .52), (-.65, .865)]]


shell([hull(-.91, 1.22, 4.18), hull(.18, 1.941, 5.72)], red)
shell([hull(.18, 1.941, 5.72), hull(.986, 2.136, 5.84)], sea)
shell([hull(.986, 2.136, 5.84), hull(1.114, 2.15, 5.88)], navy)
shell([hull(1.114, 2.122, 5.816), hull(1.167, 2.126, 5.821)], ash)
prism(0, 1.81, .854, 3.146, 1.36, 3.639, ivory, .222)
prism(0, 2.893, 1.333, 2.976, 1.372, 2.68, paper, .166)
for i in range(4):
    prism(-1.012 + .675*i, 3.017, 2.679, .612, .71, .044, navy, .021)
prism(0, 3.644, 1.305, 3.248, .175, 3.062, blue, .177)
prism(0, 3.757, 1.305, 3.097, .088, 2.883, ivory, .171)
for s in (-1, 1):
    for j in range(3):
        prism(s*1.487, 3.017, .587+.738*j, .044, .715, .66, navy, .021)
        rod((s*1.548, 1.897, .076+.738*j), (s*1.597, 1.897, .076+.738*j), .208, frame, 24)
    for i in range(5):
        z = -3.453+1.57*i
        rod((s*1.957, .68, z), (s*2.234, .68, z), .36, ink, 24)
        rod((s*2.234, .68, z), (s*2.249, .68, z), .212, sea, 24)
        rod((s*2.049, 1.43, z), (s*2.235, .956, z), .032, paper)
    column(1.272*s, 3.928, 2.41, .12, .247, red if s < 0 else teal)
    rod((s*1.072, 3.771, .448), (0, 5.998, .41), .034, metal)
    rod((s*1.48, 1.171, -3.367), (s*.741, 2.618, -3.367), .085, frame)
for i in range(24):
    a, b = i*math.pi/12, (i+1)*math.pi/12
    rod((.45*math.cos(a), 1.841+.45*math.sin(a), 2.742),
        (.45*math.cos(b), 1.841+.45*math.sin(b), 2.742), .087, ivory if i % 6 == 0 else orange)
rail = hull(1.91, 2.028, 5.58)
for i, p in enumerate(rail):
    rod(p, rail[i-1], .032, steel)
    rod(p, (p[0], 1.14, p[2]), .031, metal)
column(0, 5.16, .406, .079, 3.76, ivory)
rod((-1.354, 6.067, .414), (1.354, 6.067, .414), .065, metal)
column(0, 6.424, .413, .274, .29, paper)
column(0, 7.083, .41, .071, .226, gold)
rod((-1.12, 2.354, -3.367), (1.12, 2.354, -3.367), .434, teal, 24)
for i in range(19):
    x = -1.074+i*.119
    rod((x-.026, 2.354, -3.367), (x+.026, 2.354, -3.367), .677 if i % 6 == 0 else .453, frame if i % 6 == 0 else sea)
save('Launch', 10, 0)

# Port unloading crane, slewing base, counterweight, latticed jib and tackle.
column(0, .173, 0, 1.44, .346, navy, 32)
column(0, 1.614, 0, .828, 2.934, gold, 24)
column(0, 3.118, 0, 1.04, .448, frame, 32)
prism(0, 3.745, 0, 2.387, .845, 4.067, gold, .114)
prism(0, 4.563, -1.334, 2.08, 1.39, 1.914, frame, .061)
prism(-.943, 5.012, .684, 1.363, 1.924, 1.877, gold, .098)
prism(-.944, 5.265, 1.625, 1.174, 1.046, .032, navy)
for s in (-1, 1):
    prism(-.942+s*.674, 5.266, .728, .046, 1.015, 1.515, navy)
    x = s*.441+.392
    rod((x, 4.099, .393), (x, 8.516, -.938), .098, gold)
    rod((x, 5.191, -1.86), (x, 8.516, -.938), .104, gold)
    rod((x, 8.516, -.938), (x, 10.984, 10.965), .034, frame)
    for y in (4.156, 5.18):
        rod((x, y, .49), (x, y+5.82, 11.418), .079, orange)
    for i in range(12):
        y, z = 4.156+i*.485, .49+i*.91
        rod((x, y+(i % 2)*1.024, z), (x, y+.485+((i+1) % 2)*1.024, z+.91), .054, gold)
        if s == 1:
            rod((-.046, y, z), (.824, y, z), .052, gold)
    rod((x, 10.94, 11.362), (.382, 6.64, 11.362), .027, frame)
prism(.382, 6.486, 11.362, .52, .57, .497, red, .061)
rod((.382, 6.36, 11.36), (.382, 5.767, 11.36), .077, ink)
rod((.382, 5.767, 11.36), (.382, 5.888, 11.71), .077, ink)
save('HarbourCrane', 16, -3)

# Distinctive glass-door display case for a street convenience store.
prism(0, 1.005, 0, 1.883, 2.01, .715, frame, .046)
prism(0, 1.11, .354, 1.795, 1.675, .007, ivory)
prism(0, 2.074, 0, 1.912, .235, .756, teal, .034)
for j in range(5):
    y = .291+j*.316
    prism(0, y, .447, 1.813, .051, .237, steel)
    for i in range(12):
        x = -.791+i*.143
        c = (i//3+j) % 5
        column(x, y+.136, .437, .054, .223, (orange, teal, blue, red, gold)[c], 8)
        column(x, y+.127, .437, .055, .063, ivory, 8)
        column(x, y+.253, .437, .037, .021, metal, 8)
for x in (-.894, 0, .894):
    prism(x, 1.107, .564, .043, 1.719, .048, ink)
    rod((x+.018, .82, .623), (x+.018, 1.394, .623), .018, steel)
save('Fridge', 4, 2)

# Archive the open model library with a useful overview, then export local
# object coordinates for placement relative to each floor in the game.
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_distance = 33
        area.spaces.active.region_3d.view_location = (6, 0, 2)
        area.spaces.active.shading.color_type = 'VERTEX'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'models/ZhoushanSecond.blend'), compress=True)
for obj in objects:
    obj.location = (0, 0, 0)
    obj.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/zhoushan-second.glb'),
                          export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE',
                          export_active_vertex_color_when_no_material=True, export_yup=True)
