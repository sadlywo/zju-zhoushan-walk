"""Zhoushan, south entrance, memorial and north gate. Dimensions in metres.

blender -b --factory-startup --python-exit-code 1 -P tools/build_zhoushan_gates.py

Reference for the south entrance and the axial arch, campus architects UAD
https://www.uad.com.cn/case_detail/19.html
The north gate is an interpretation fitted to the existing playable plan.
All masonry textures are generated here. Chinese outlines use the same local
font lookup as tools/build_zhijiang_clock.py. No reference image is embedded.
"""
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_zhijiang_clock as kit

kit.setup()
kit.paint.name = 'Harbour | painted trim'
ROOT = kit.ROOT
S = (-1, 1)
random = Random(1897)
south = kit.collection('01 | South gate and name stone')
memorial = kit.collection('02 | Qiushi arch')
north = kit.collection('03 | North gate')
east = kit.collection('04 | East gate')
lead = '313640'
steel = '596773'
ceramic = '434751'
shadow = '5f5850'
bone = 'e7e1d3'
bead = 'b1aba0'
navy = '263945'
bronze = kit.finish('Gilt | cast bronze', 'dda650', .31, .38)
glass = kit.finish('Glass | security booth', '304552', .19, .25)
lamp = kit.finish('Warm | amber LED', 'ffe7b0', .32)


def finish(f, name, group, origin, a=0):
    x, z = origin
    return kit.link(f.mesh(name), group, (x, -z, 0), a)


def granite():
    r = np.random.default_rng(1897)
    y, x = np.indices((256, 256))
    flakes = r.normal(0, 8, x.shape) + 4*np.sin(x*tau/64 + 1.4*np.sin(y*tau/64))
    clouds = 3*np.sin((x+y)*tau/128) + 4*np.sin((x-y)*tau/256)
    grain = np.where(flakes < -14, flakes*1.8, flakes) + clouds
    m = kit.packed('Gate limestone', np.array([221, 217, 208]) + grain[..., None])
    kit.texture_sizes[m] = (1.9, 1.9)
    return m


def brick():
    # About 40 courses between the stone plinth and pier cap. A stretcher is
    # just under half a metre wide, courses wrapping continuously at corners.
    r = np.random.default_rng(1998)
    y, x = np.indices((512, 512))
    row, dy = divmod(y, 16)
    col, dx = divmod((x+32*(row % 2)) % 512, 64)
    v = r.normal(0, 10, (32, 8))[row, col] + r.normal(0, 6.2, x.shape)
    edge = np.where((dy == 2) | (dx == 2), 17, np.where((dy == 15) | (dx == 63), -21, 0))
    base = np.dstack((162+v, 85+.76*v, 63+.68*v))+edge[..., None]
    joint = np.clip(1.25-np.minimum(dx, dy)*.76 + r.normal(0, .055, x.shape), 0, 1)
    mortar = np.array([220, 204, 182])+v[..., None]*.55
    m = kit.packed('Gate fired brick', base*(1-joint[..., None])+mortar*joint[..., None])
    kit.texture_sizes[m] = (3.84, 3.84)
    return m


stone = granite()
clay = brick()


def inscription(f, group, text, gap, size, h, v, material, relief):
    # Planar glyphs become solid castings. Boundary edges are shared by
    # exactly one front triangle, including the counterforms of the glyphs.
    for i, ch in enumerate(text):
        glyph = kit.lettering(group, ch, 1, (0, 0, 0), 0)
        mesh = glyph.data
        verts = [tuple(p.co)[:2] for p in mesh.vertices]
        xx, yy = zip(*verts)
        s = size / max(max(xx)-min(xx), max(yy)-min(yy))
        ox, oy = (max(xx)+min(xx))/2, (max(yy)+min(yy))/2
        cx = (i-(len(text)-1)/2)*gap
        front = [(cx+(x-ox)*s, h+(y-oy)*s, v+relief) for x, y in verts]
        border = {}
        for tri in mesh.polygons:
            indices = list(tri.vertices)
            if tri.normal.z < 0:
                indices.reverse()
            f.face(material, *(front[j] for j in indices))
            for a, b in zip(indices, indices[1:]+indices[:1]):
                if (b, a) in border:
                    del border[b, a]
                else:
                    border[a, b] = True
        for a, b in border:
            f.face('8f642d' if material == bronze else shadow,
                   front[b], front[a], (*front[a][:2], v), (*front[b][:2], v))
        bpy.data.objects.remove(glyph, do_unlink=True)
        bpy.data.meshes.remove(mesh)


def name_stone():
    f = kit.Assembly()
    f.box('91897b', 0, 1.369, 1.063, 20.54, 2.24, .08)
    w = 20.52 / 9
    for i in range(-4, 5):
        x = i*w
        f.box(stone, x, 1.397, 1.118, w-.017, 2.215, .142)
        f.box(bone, x, 2.503, 1.081, w-.015, .022, .235)
        f.box('a69d90', x, .347, 1.18, w-.012, .155, .093)
    for s in S:
        f.box(stone, s*10.63, 1.158, .938, .685, 1.87, .363)
        f.box(bone, s*10.63, 2.115, .942, .708, .062, .396)
        for i in range(2):
            f.box(stone, s*(11.49+i*1.03), .81, .582, 1.014, 1.191, .225)
            f.box('c7bfb2', s*(11.49+i*1.03), 1.431, .087, 1.024, .056, 1.26)
    # Four raised figures each occupy their own stone slab.
    inscription(f, south, '浙江大学', 2*w, 1.476, 1.436, 1.185, bronze, .073)
    for i in range(-10, 11):
        f.box('898784', 1.22*i, .219, 4.164, 1.216, .254, .167)
        f.box(stone, 1.22*i, .354, 4.164, 1.214, .049, .172)
    for i in (-3, -1, 1, 3):
        x = i*w
        f.box(steel, x, .378, 1.65, .883, .125, .22)
        f.box(lamp, x, .446, 1.64, .772, .016, .157)
    finish(f, 'Name wall | split granite and cast characters', south, (-3, 288))


def stepped(f, x, y, z, w, d, rings):
    for dy, grow, thickness, tone in rings:
        f.box(tone, x, y+dy, z, w+grow, thickness, d+grow)


def piers():
    f = kit.Assembly()
    for s in S:
        x = s*14
        f.box(clay, x, 3.727, 0, 2.29, 4.88, 2.29)
        stepped(f, x, 0, 0, 2.29, 2.29, [
            (.203, .624, .39, 'a29d96'), (.654, .614, .491, stone),
            (.94, .65, .11, bead), (1.01, .692, .056, shadow),
            (1.09, .714, .136, stone), (1.193, .729, .072, bone),
            (1.277, .285, .108, 'bcb5aa'),
            (6.195, .23, .105, shadow), (6.308, .425, .136, stone),
            (6.426, .462, .111, bone), (6.52, .223, .093, bead),
            (6.734, .56, .35, stone), (6.974, .615, .144, bone),
            (7.079, .54, .076, 'bab6ae')])
        # An inset fan of stone stretchers cut in a triangular pattern.
        for face in (0, pi):
            f.orient(face, 0, x)
            f.face('c69a62', (-.63, 6.128, 1.201), (0, 5.052, 1.201), (.63, 6.128, 1.201))
            for i in range(7):
                u = (i-3)*.157
                top = 6.118
                low = 5.109+abs(u)*1.72
                f.face(bronze, (u-.067, top, 1.216), (u*.83, low, 1.216),
                       (u+.067, top, 1.216))
            f.orient()
        for j in (0, 3):
            bx = s*(15.5+j*1.55)
            turned(f, bx, 0, 4.8, [(.165, .018), (.163, .118), (.133, .159),
                                    (.109, .374)], '224b99', 10)
            for i in range(3):
                f.rod('e8ebe9' if i%2 == 0 else '245fab', (bx, .359+i*.152, 4.8),
                      (bx, .509+i*.152, 4.8), .114, 10)
            f.rod('355eb9', (bx, .804, 4.8), (bx, .879, 4.8), .116, 10)
    finish(f, 'Brick gateway piers | stone courses and fan inlay', south, (-3, 288))


def turned(f, x, y, z, profile, material, n=16):
    for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
        def p(angle, r, h):
            return x+r*cos(angle), y+h, z+r*sin(angle)
        for i in range(n):
            a, b = tau*i/n, tau*(i+1)/n
            f.face(material, p(a, r0, h0), p(a, r1, h1), p(b, r1, h1), p(b, r0, h0))


def tiled_hip(f, w, d, y, rise):
    # Raised ceramic rolls, round drip ends, hip caps and the central finial.
    # The existing tile plane stays below these rolls as the pan layer.
    spin = pi/2 if w < d else 0
    w, d = max(w, d), min(w, d)
    edge, side = w/2, d/2
    ridge = edge - .83*side
    for j in range(4):
        f.orient(spin + j*pi/2)
        half, span = (edge, side) if j % 2 == 0 else (side, edge)
        fall = span if j % 2 == 0 else edge-ridge
        count = round(half/.131)
        f.box('232833', 0, y-.112, span+.022, 2*half+.074, .243, .097)
        f.box('59606a', 0, y-.221, span+.051, 2*half+.077, .034, .076)
        f.box('8a857c', 0, y-.354, span+.021, 2*half+.08, .073, .052)
        for i in range(count):
            u = ((i+.5)*2/count-1)*half
            frac = min(1, (half-abs(u))/(edge-ridge if j % 2 == 0 else side))
            if frac < .03:
                continue
            color = random.choice(('3c414b', '484e59', '444952', '4f5158'))
            # Five edges follow the exposed half-circle. Hidden bottoms
            # would just intersect the underlying tiled roof.
            r = .084
            def p(k, t):
                a = k*pi/5
                return u+r*cos(a), y+.028+rise*t+r*sin(a), span-fall*t
            for k in range(5):
                f.face(color, p(k, -.02), p(k, frac), p(k+1, frac), p(k+1, -.02))
            f.rod('31343b', (u, y, span+.058), (u, y, span+.129), .093, 8)
            f.rod('5c6067', (u, y, span+.125), (u, y, span+.138), .063, 8)
    f.orient(spin)
    for s in S:
        for q in S:
            f.rod(lead, (s*(edge+.152), y+.066, q*(side+.17)), (s*ridge, y+rise+.15, 0), .148, 10)
            f.rod('616670', (s*(edge+.122), y+.174, q*(side+.144)), (s*ridge, y+rise+.25, 0), .068, 8)
        f.rod(ceramic, (s*ridge, y+rise+.235, 0), (s*ridge, y+rise+.529, 0), .187, 12)
    f.rod('474c53', (-ridge-.364, y+rise+.306, 0), (ridge+.364, y+rise+.306, 0), .156, 10)
    turned(f, 0, y+rise+.32, 0, [(.247, 0), (.226, .16), (.127, .225), (.125, .34),
                                 (.234, .574), (.224, .694), (.146, .792), (.03, .818)], '373b43')
    f.orient()


def downlight(f, x, h, v):
    f.rod('5d5548', (x, h+.055, v), (x, h, v), .137, 12)
    f.rod(lamp, (x, h, v), (x, h-.023, v), .108, 12)


def guardhouses():
    roof = kit.Assembly()
    tiled_hip(roof, 8.45, 7.5, 4.26, 1.7)
    g = roof.mesh('Sentry roof | ceramic rolls and carved finial')
    f = kit.Assembly()
    for hand in S:
        kit.link(g, south, (-3+hand*24.6, -288, 0))
    # Reference brick side walls and pale stone door trim follow the actual
    # collision hull. Sliding doors and the entrance lightbox remain visible.
    for s in S:
        f.orient(s*pi/2)
        f.box(clay, 0, 2.088, 3.321, 5.52, 3.128, .098)
        f.box(stone, 0, .303, 3.36, 5.562, .604, .154)
        f.box(bone, 0, .626, 3.38, 5.594, .063, .17)
        f.box(shadow, 0, .695, 3.369, 5.55, .062, .121)
        # Pale stone reveals, a dark sash, awning lights and a deep sill.
        for q in S:
            f.box(stone, q*1.48, 2.04, 3.424, .179, 2.646, .21)
            f.box(bone, q*1.356, 2.04, 3.444, .068, 2.437, .168)
            f.box(steel, q*.427, 2.08, 3.468, .059, 2.23, .077)
        f.box(stone, 0, 3.278, 3.438, 3.184, .166, .232)
        f.box('989b99', 0, 3.153, 3.431, 2.761, .089, .147)
        f.box(bone, 0, .812, 3.438, 3.242, .162, .346)
        f.box(glass, 0, 2.036, 3.427, 2.622, 2.301, .034)
        f.box(navy, 0, 2.696, 3.463, 2.674, .071, .073)
        f.box(steel, 0, 1.105, 3.456, 2.679, .065, .059)
        f.box(stone, 0, 3.749, 3.649, 6.22, .156, .243)
        for j in range(-9, 10):
            f.box('a05641' if j % 2 else '8c4f40', j*.163, 3.523, 3.393, .15, .247, .129)
        downlight(f, 0, 3.739, 3.874)
        f.orient()
    for s in S:
        for x in (1.96, 2.822):
            f.box(stone, s*x, 2.1, 3.075, .143, 2.815, .204)
            f.box('f1e9df', s*(x-.065), 2.1, 3.176, .063, 2.864, .037)
        f.box(stone, s*2.387, 3.51, 3.087, 1.031, .14, .275)
        f.box(stone, s*2.392, .43, 3.066, 1.054, .846, .282)
        f.box(bone, s*2.39, .852, 3.064, 1.103, .112, .317)
        downlight(f, s*1.465, 3.752, 3.421)
        # Pivoting CCTV barrel and small sun hood on the stone return.
        f.rod(steel, (s*2.713, 3.322, 3.195), (s*2.713, 3.379, 3.5), .039)
        f.rod(bone, (s*2.713, 3.43, 3.413), (s*2.656, 3.328, 3.804), .091, 12)
        f.rod(navy, (s*2.656, 3.328, 3.804), (s*2.652, 3.318, 3.839), .073, 12)
        f.box(bone, s*2.685, 3.456, 3.621, .224, .037, .496)
    f.box(clay, 0, 2.042, -2.776, 6.685, 3.173, .132)
    f.box(stone, 0, .316, -2.769, 6.773, .632, .273)
    f.box(glass, 0, 2.028, -2.878, 4.392, 1.844, .121)
    for i in range(-3, 4):
        f.box(steel, i*.73, 2.04, -2.942, .077, 1.924, .086)
    for y in (1.037, 2.433, 3):
        f.box(bone if y != 2.433 else steel, 0, y, -2.938, 4.678, .098, .139)
    mesh = f.mesh('South gatehouses | brick returns, sash and security')
    for hand in S:
        kit.link(mesh, south, (-3+hand*24.6, -288, 0))


def strip(f, points, width, z, color):
    # A shallow continuous carved moulding, with a darker lower bevel.
    edges = []
    for i, (u, h) in enumerate(points):
        a, b = points[max(0, i-1)], points[min(len(points)-1, i+1)]
        angle = np.arctan2(b[1]-a[1], b[0]-a[0])
        edges.append([(u-sin(angle)*width*j, h+cos(angle)*width*j, z+rise)
                      for j, rise in [(-1, 0), (-.53, width*.53), (.53, width*.53), (1, 0)]])
    for a, b in zip(edges, edges[1:]):
        for i, mat in enumerate(('a49e92', color, 'f0eadd')):
            f.face(mat, a[i], b[i], b[i+1], a[i+1])


def frieze(f, y):
    f.box('bab3a6', 0, y, 1.609, 10.41, .603, .116)
    for i in range(-5, 6):
        x = i*.932
        f.box(stone, x, y, 1.654, .925, .567, .072)
        p = []
        for j in range(16):
            t = 1.6*pi*j/15
            r = .19-.0083*j
            p.append((x-.097+r*sin(t-.58), y+r*cos(t-.58)))
        strip(f, p, .04, 1.691, bone)
        strip(f, [(x-.428, y-.178), (x-.265, y-.237), (x+.047, y-.219),
                  (x+.229, y-.056), (x+.364, y+.14), (x+.46, y+.196)], .041, 1.691, bone)
        strip(f, [(x+.163, y-.197), (x+.318, y-.119), (x+.467, y+.054)], .029, 1.691, bone)
    for s in S:
        f.box('d4ccbb', 0, y+s*.318, 1.657, 10.523, .074, .157)
        f.box(stone, 0, y+s*.379, 1.616, 10.565, .053, .274)


def arch():
    f = kit.Assembly()
    # The route between the two pairs of shafts is kept entirely open.
    for s in S:
        x = s*5.65
        for z in (-1, 1):
            f.box(stone, x, 4.233, z, .863, 8.436, .921)
            stepped(f, x, 0, z, .86, .92, [
                (.299, .197, .542, 'b4aea3'), (.499, .248, .157, stone),
                (.762, .137, .371, stone), (.973, .237, .114, bead),
                (1.092, .191, .107, stone), (5.777, .153, .067, bead),
                (5.905, .206, .162, stone), (6.794, .173, .109, bone),
                (8.626, .213, .22, stone), (8.805, .294, .142, bone),
                (8.937, .176, .125, bead), (9.34, -.115, .854, stone),
                (9.796, -.094, .086, bone)])
            for q in S:
                f.box(bone, x+q*.315, 3.429, z*1.481, .066, 4.605, .077)
                f.box('b8b3ab', x+q*.224, 3.429, z*1.48, .021, 4.605, .046)
                f.box(bone, x+q*.449, 3.474, z+s*.236, .048, 4.47, .053)
            f.box(stone, x, 3.425, z*1.468, .438, 4.534, .059)
        for side in S:
            f.orient(0 if side == 1 else pi)
            for j in range(5):
                f.box(stone, x+s*(.995-j*.113), 8.097-j*.172, 1.578, .746, .177, .197)
                f.box(bone, x+s*(.995-j*.113), 8.03-j*.172, 1.683, .759, .038, .055)
            f.orient()
    for a in (0, pi):
        f.orient(a)
        frieze(f, 6.61)
        # The original top beam overhangs the lower carving by 40 cm.
        f.orient(a, .406)
        frieze(f, 8.4)
        f.orient(a)
        f.box(stone, 0, 7.523, 1.541, 10.485, 1.005, .154)
        f.box('c1bcae', 0, 7.53, 1.629, 5.91, .957, .058)
        f.box(stone, 0, 7.53, 1.668, 5.796, .895, .042)
        inscription(f, memorial, '求是创新', 1.227, .698, 7.534, 1.686, '615750', .053)
        f.box(stone, 0, 8.791, 1.955, 15.054, .205, .114)
        f.box('bcb5a8', 0, 8.903, 1.891, 15.099, .075, .28)
        # Backing for the high beam on the courtyard side.
        f.box(stone, 0, 7.519, 1.1, 10.524, 1.88, .682)
        for x in (-4.76, 4.76):
            downlight(f, x, 6.245, 1.118)
    f.orient()
    f.box(stone, 0, 8.818, 0, 15.264, .249, 4.093)
    f.box('e1dacd', 0, 8.985, 0, 15.326, .09, 4.117)
    finish(f, 'Qiushi arch | paired cloud relief friezes', memorial, (-4, 215))


NORTH_ORIGIN = 151.185, -302.195
ANGLE = -.797


def north_link(mesh, u=0, v=0):
    # Same frame as northPoint() in src/northGate.js.
    x, z = NORTH_ORIGIN
    return kit.link(mesh, north, (x+u*cos(ANGLE)+v*sin(ANGLE), -z+u*sin(ANGLE)-v*cos(ANGLE), 0), ANGLE)


def north_sentry():
    f = kit.Assembly()
    tiled_hip(f, 5.06, 6.69, 3.97, 1.1)
    north_link(f.mesh('North security kiosk | roof'))
    f = kit.Assembly()
    for j in range(4):
        f.orient(j*pi/2)
        half, span = ((1.88, 2.68) if j % 2 == 0 else (2.68, 1.88))
        w = (half-.21)/2
        for i in range(-2, 2):
            x = (i+.5)*w
            f.box(glass, x, 1.866, span+.022, w-.065, 1.604, .029)
            for k in (-1, 1):
                f.box('778589', x+k*(w/2-.029), 1.855, span+.043, .026, 1.635, .074)
            f.box('bec1bd', x, 2.456, span+.069, w-.037, .049, .063)
            if j % 2:
                f.box('56666c', x-.104, 1.738, span+.066, .023, .247, .113)
        f.box('a5a7a3', 0, 1.024, span+.102, 2*half+.11, .109, .257)
        f.box('c8c2b4', 0, 2.7, span+.05, 2*half-.31, .096, .116)
        for u in S:
            downlight(f, u*(half-.557), 3.481, span+.457)
        if j % 2:
            f.box(clay, 0, 3.059, span+.083, 2*half-.14, .673, .157)
            f.box('b5a681', 0, 3.11, span+.176, 3.73, .52, .165)
            f.box(navy, 0, 3.11, span+.249, 3.621, .443, .048)
            for i in range(-23, 24):
                f.box('4d5960', i*.074, 3.11, span+.297, .017, .393, .085)
        else:
            for i in S:
                f.box(lamp, i*1.472, 3.074, span+.319, .043, .523, .028)
    north_link(f.mesh('North kiosk | sliding windows and grilles'))


def north_lanes():
    roof = kit.Assembly()
    tiled_hip(roof, 5.13, 4.26, 3.65, .62)
    g = roof.mesh('Pedestrian channels | rolled tile shelter')
    f = kit.Assembly()
    for s in S:
        mid = 12.17*s
        north_link(g, mid)
        for pos, high in ((9.21, 5.08), (15.13, 4.52)):
            x = pos*s
            f.box(clay, x, (high+.806)/2, 0, 1.327, high-1.271, 1.344)
            stepped(f, x, 0, 0, 1.337, 1.348, [
                (.478, .283, .919, stone), (1.023, .201, .178, bone),
                (high-.258, .172, .133, '978c7b'),
                (high-.061, .337, .178, stone),
                (high+.089, .379, .148, bone),
                (high+.253, .181, .183, stone)])
            for k in S:
                f.box(lamp, x, 2.367, k*.875, .231, .923, .051)
                for j in S:
                    f.box(lead, x+j*.137, 2.371, k*.88, .041, 1.097, .122)
                    f.box(navy, x, 2.37+j*.503, k*.884, .389, .098, .229)
                for j in range(-1, 2):
                    f.box(lead, x, 2.373+j*.247, k*.919, .319, .037, .052)
        for end in S:
            for i in (-1, 0, 1):
                downlight(f, mid+i*1.34, 2.948, end*1.232)
            for i in (-2.01, -.67, .67, 2.01):
                x = mid+i
                f.box(navy, x, 1.133, end*.697, .17, .283, .049)
                f.box(glass, x, 1.15, end*.732, .143, .218, .027)
                f.box('5ae4bc', x, 1.076, end*.749, .091, .017, .012)
                f.box('184238', x, .847, end*.903, .167, .144, .015)
                for k in S:
                    f.rod('47f8bc', (x+k*.047, .821, end*.921),
                          (x, .876, end*.921), .012, 5)
            # Cast iron panels and gilded collars terminate the low wall.
            x = s*21.2
            for j in (-1, 1):
                f.box('978774', x, 1.336+j*.739, end*(.491 if end < 0 else .382), 10.39, .063, .054)
        for j in range(-4, 5):
            f.box(stone, x+j*1.184, 2.284, 0, 1.178, .093, 1.017)
            f.box('978f7e', x+j*1.184, .287, 0, 1.178, .423, 1.087)
        f.orient(pi, 0, x)
        f.box('9c9485', 0, 1.36, .535, 10.451, 1.53, .081)
        for i in range(-4, 5):
            f.box(stone, i*1.156, 1.36, .579, 1.143, 1.536, .082)
        inscription(f, north, '浙江大学' if s < 0 else '舟山校区', 2.312, .966, 1.36,
                    .613, bronze, .054)
        f.orient()
        for k in range(19):
            x = (27.2+.452*k)*s
            f.box('b69759', x, 1.825, 0, .076, .073, .078)
            f.rod(steel, (x, 1.916, -.022), (x, 1.916, .022), .052, 6)
        # Raised vehicle barrier and card reader, retaining the original
        # clearance for cars passing the central island.
        x, v = s*2.82, s*1.68
        for end in S:
            f.box('202529', x, .692, v+end*.292, .422, .765, .032)
            f.box('6a747d', x, .69, v+end*.313, .37, .692, .023)
            f.box(glass, x, .779, v+end*.338, .258, .291, .04)
            for j in range(4):
                f.box('36464c', x, .419+j*.044, v+end*.332, .24, .019, .018)
        f.rod(steel, (x, 1.256, v-.173), (x, 1.256, v+.173), .148, 12)
        f.rod('d3cdbc', (x, 1.256, v-.192), (x, 1.256, v+.192), .089, 12)
    north_link(f.mesh('North lanes | pier lanterns, readers and metalwork'))


def east_sentry():
    # Face the vehicle approaches on either side of the existing traffic
    # island. All four eaves fit over the stone base in perimeter.js.
    f = kit.Assembly()
    tiled_hip(f, 6.92, 5.32, 4, 1.15)
    for i in range(4):
        f.orient(i*pi/2)
        span, v = (1.95, 2.62) if i % 2 else (2.60, 1.95)
        # Timber soffit with recessed downlights, articulated drip course.
        for j in range(5):
            f.box('6c4931' if j%2 else '89634a', 0, 3.642, v+.122+j*.108, 2*span+.794, .092, .103)
        for j in S:
            downlight(f, j*span*.53, 3.563, v+.317)
            f.box(lead, j*(span-.062), 1.881, v+.10, .175, 1.636, .067)
            f.box(bronze, j*(span-.062), 1.881, v+.14, .063, 1.612, .026)
        for y, h, d, mat in [(1.033,.047,.194,stone),(2.247,.046,.087,navy),
                             (2.606,.081,.168,steel),(2.66,.038,.237,bronze),
                             (3.406,.039,.305,bronze)]:
            f.box(mat, 0, y, v+d*.48, 2*span+.172, h, d)
        for j in range(-4,5):
            f.box('746b58', j*span*.217, 2.424, v+.05, .031, .36, .107)
        if i % 2:
            # Bronze corners around the bilingual signs.
            for s in S:
                f.box(bronze,s*1.857,3.024,v+.22,.043,.654,.026)
                f.box(lamp,s*1.423,3.044,v+.223,.064,.398,.038)
        else:
            # Security intercom and grille.
            f.box(navy,0,1.472,v+.126,.368,.739,.168)
            f.box(steel,0,1.472,v+.212,.317,.683,.014)
            f.rod(glass,(0,1.687,v+.22),(0,1.687,v+.253),.081,12)
            f.rod(lamp,(0,1.276,v+.22),(0,1.276,v+.254),.052,12)
            for j in range(4):
                f.box(lead,0,1.422+j*.032,v+.224,.212,.016,.011)
    f.orient()
    for s in S:
        v = 20*s
        f.box(clay,0,2.178,v,1.164,2.75,1.162)
        stepped(f,0,0,v,1.178,1.178,[
            (.872,.196,.184,stone),(3.461,.14,.236,stone),(3.562,.093,.044,bronze)])
        for side in S:
            f.box(lamp,side*.717,2.33,v,.027,.982,.293)
            for j in S:
                f.box(lead,side*.718,2.33,v+j*.174,.082,1.139,.039)
            for j in range(-2,3):
                f.box(navy,side*.74,2.33+j*.241,v,.049,.039,.375)
    finish(f, 'East entrance | security island and lanterns', east, (426,9))


if __name__ == '__main__':
    name_stone()
    piers()
    guardhouses()
    arch()
    north_sentry()
    north_lanes()
    east_sentry()
    for mesh in bpy.data.meshes:
        if mesh.validate(verbose=True):
            raise ValueError('Invalid faces in '+mesh.name)
    kit.save(ROOT/'models/ZhoushanGates.blend', ROOT/'public/models/zhoushan-gates.glb',
             (-3, -288, 3.4), 43, (8, 48, -8))
