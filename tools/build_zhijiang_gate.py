"""Zhijiang southwest entrance on the uphill approach from Zhijiang Road.

blender -b --factory-startup --python-exit-code 1 -P tools/build_zhijiang_gate.py

The wall inscription is the historical one, not the current campus name.
https://info.xcar.com.cn/201902/news_2035518_3.html
https://bbs.youxiake.com/y/1017680.html
The right-hand planting and open barrier arrangement are interpretations.
"""
from math import sin, cos, pi, tau
from pathlib import Path
from random import Random
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_zhijiang_clock as kit

kit.setup()
ROOT = kit.ROOT
wall = kit.collection('01 | Retaining wall and inscription')
pillar = kit.collection('02 | Eagle column')
entry = kit.collection('03 | Open gates')
garden = kit.collection('04 | Ivy and shrubs')
rand = Random(1911)
steel, ivory, grey, red = '6b7b7d', 'e6e2d5', '959c9a', 'bf422a'


def stone(name, color, scale, streaks=False):
    rng = np.random.default_rng(63)
    y, x = np.indices((256, 256))
    noise = rng.normal(0, 11, x.shape)
    noise += 7*np.sin(tau*x/32 + 1.9*np.sin(tau*y/32))
    noise += 6*np.sin(tau*(x+y)/64)
    if streaks:
        noise -= np.maximum(0, np.cos(tau*x/64) + np.sin(tau*x/16) - .88)*22
    mat = kit.packed(name, np.asarray(color)+noise[..., None])
    kit.texture_sizes[mat] = (scale, scale)
    return mat


granite = stone('Weathered rose granite', (174, 146, 123), 1.82, True)
quarry = stone('Slate rubble', (97, 102, 96), 1.4)
gneiss = stone('Dark rubble', (79, 82, 78), 1.26)
marble = stone('Flamed pink stone', (185, 156, 141), 2.12)


def sphere(f, center, radius, mat, n=12):
    x, y, z = center
    def p(i, j):
        u, v = tau*i/n, pi*(j/8-.5)
        return x+radius*cos(u)*cos(v), y+radius*sin(v), z+radius*sin(u)*cos(v)
    for i in range(n):
        for j in range(8):
            pts = [p(i, j), p(i, j+1), p(i+1, j+1), p(i+1, j)]
            if j == 0:
                pts.pop()
            if j == 7:
                pts.pop(1)
            f.face(mat, *pts)


def retaining_wall(x, w, h):
    f = kit.Assembly()
    f.box('525750', x, (h-1)/2, -.084, w, h+1, .811)
    for s in (-1, 1):
        f.orient(0 if s > 0 else pi, .409, x, .084)
        for row in range(round(h/.38)+1):
            z = row*.375-.29
            start = -w/2
            while start < w/2-.01:
                end = min(w/2, start+rand.uniform(.42, .85))
                if end > w/2-.28:
                    end = w/2
                f.box(rand.choice((quarry, gneiss)), (start+end)/2, z, 0,
                      end-start-.017, .356, rand.uniform(.076, .16))
                start = end
    f.orient()
    f.box('595e48', x, h-.087, -.084, w+.062, .16, 1.03)
    f.box('777b50', x, h+.016, -.084, w+.106, .069, 1.067)
    kit.link(f.mesh('Mossed stone parapet'), wall)


def marker():
    f = kit.Assembly()
    x = -8.57
    f.box('67584a', x, 1.879, .384, 3.72, 2.22, .336)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            f.box(granite, x+i*1.24, 1.88+j*.74, .596, 1.232, .731, .194)
    kit.link(f.mesh('Nine granite panels'), wall)
    inscription = kit.Assembly()
    for line, size, h in (('浙江大學', .374, 2.332), ('之江學院', .55, 1.519)):
        for i, ch in enumerate(line):
            label = kit.lettering(wall, ch, size, (0, 0, 0), 0)
            mesh = label.data
            for tri in mesh.polygons:
                inscription.face('392f25', *((x+(i-1.5)*.758+mesh.vertices[j].co.x,
                                              h+mesh.vertices[j].co.y, .699) for j in tri.vertices))
            kit.bpy.data.objects.remove(label, do_unlink=True)
            kit.bpy.data.meshes.remove(mesh)
    kit.link(inscription.mesh('浙江大學 之江學院'), wall)


def eagle_column():
    f = kit.Assembly()
    x = -5.942
    f.orient(x=x)
    for h, r in ((.042, .665), (.16, .605), (.268, .512)):
        f.rod(gneiss, (0, h-.104, 0), (0, h+.058, 0), r, 28)
    f.rod('75655c', (0, .225, 0), (0, 4.631, 0), .364, 32)
    for i in range(7):
        f.rod(marble, (0, .32+.611*i, 0), (0, .918+.611*i, 0), .38, 32)
    f.rod('796957', (0, 6.19, 0), (0, 6.434, 0), .361, 24)
    f.box('66544b', 0, 4.548, 0, .941, .104, .941)
    f.box('79685e', 0, 6.222, 0, 1.912, .098, 1.912)
    # Four flared panels with a relief cut in stepped feather courses.
    for i in range(4):
        f.orient(i*pi/2, x=x)
        def p(u, h, lift=0):
            return u, 4.547+h, .464+.278*h+lift
        f.face('816f63', p(-.464, 0), p(.464, 0), p(.934, 1.69), p(-.934, 1.69))
        def relief(points):
            # Keep the normal facing out regardless of which wing is drawn.
            winding = sum(a*d-b*c for (a, b), (c, d) in zip(points, points[1:]+points[:1]))
            if winding < 0:
                points = list(reversed(points))
            f.face(ivory, *(p(u, h, .048) for u, h in points))
            for j, q in enumerate(points):
                b = points[j-1]
                f.face('ae9c87', p(*b), p(*q), p(*q, .048), p(*b, .048))
        wing = [(.103, .494), (.239, .555), (.303, .659), (.195, .665),
                (.225, .734), (.376, .757), (.46, .867), (.294, .871),
                (.328, .946), (.505, .962), (.59, 1.093), (.386, 1.101),
                (.43, 1.19), (.625, 1.2), (.713, 1.349), (.481, 1.349),
                (.53, 1.439), (.778, 1.459), (.891, 1.628), (.407, 1.628),
                (.304, 1.596), (.103, 1.22)]
        head = [(.077, 1.48), (.217, 1.521), (.082, 1.609), (.006, 1.603), (-.056, 1.554)]
        relief([(0, .132), (.149, .395)] + wing + head +
               [(-u, h) for u, h in reversed(wing)] + [(-.149, .395)])
    kit.link(f.mesh('Qiushi eagle capital and column'), pillar)


def folding_gate(side):
    f = kit.Assembly()
    x = side*5.11
    f.box(steel, x, .616, 0, .421, 2.846, .624)
    f.box(grey, x, 1.984, 0, .457, .153, .66)
    f.rod('4b4b4a', (x, 2.031, 0), (x, 2.119, 0), .132)
    sphere(f, (x, 2.251, 0), .178, kit.lamp)
    f.box('a0a08c', x, 1.484, .345, .373, .789, .062)
    f.box('354c47', x, 1.615, .383, .204, .21, .023)
    for h in (.64, .88):
        f.box('dab66b', x, h, .323, .402, .091, .028)
    # Retracted scissor barrier, leaving the centre eight metres clear.
    for i in range(5):
        u = side*(4.086+i*.194)
        f.box(steel, u, .206, 0, .12, .131, .63)
        for k in (-1, 1):
            f.box(ivory, u, .785, k*.234, .046, 1.076, .066)
            f.rod('272d2c', (u, .11, k*.239), (u, .11, k*.304), .093, 10)
            if i < 4:
                for s in (-1, 1):
                    f.rod(grey, (u, .79+s*.46, k*.287),
                          (u+side*.194, .79-s*.46, k*.287), .021, 5)
                f.rod(brass, (u+.097*side, .79, k*.303), (u+.097*side, .79, k*.327), .037)
        f.box(red, u, 1.326, 0, .091, .159, .572)
    kit.link(f.mesh('Retracted rolling gate'), entry)


def foliage():
    f = kit.Assembly()
    colors = ('344a31', '52763b', '66803e', '25543a', '738348')
    # Folded leaves add depth along the coping and the granite panel edges.
    def leaf(u, h, v, a, length):
        r = length*.31
        tip = (u+cos(a)*length, h-.124, v+sin(a)*length)
        mid = (u+cos(a)*length*.46, h-.024, v+sin(a)*length*.46)
        pts = [(mid[0]+s*r*sin(a), h-.062, mid[2]-s*r*cos(a)) for s in (-1, 1)]
        c = rand.choice(colors)
        f.face(c, (u, h, v), pts[0], tip, mid)
        f.face(c, mid, tip, pts[1], (u, h, v))
    for i in range(440):
        u = rand.uniform(5.58, 10.22)
        v = rand.uniform(-.36, .226)
        h = 1.52 + rand.uniform(.0, .49)+.152*sin(u*3.2)-abs(v)*.48
        if i % 4 == 0:
            f.rod('493f2a', (u, 1.306, v), (u, h, v), .015, 4)
        for j in range(4):
            leaf(u, h, v, j*pi/2+rand.uniform(-.54, .54), rand.uniform(.152, .305))
    for i in range(32):
        x = rand.uniform(-10.44, -6.4)
        n = rand.randint(4, 8) if x < -6.82 else rand.randint(7, 18)
        for j in range(n):
            leaf(x+sin(j*.87)*.053, 3.224-j*.047, .388+min(.338, .053*j),
                 rand.uniform(0, pi), rand.uniform(.092, .194))
    kit.link(f.mesh('Ledge planting'), garden)


brass = 'a79370'
retaining_wall(-8.44, 4.12, 3.098)
retaining_wall(-5.877, 1.0, .234)
retaining_wall(7.938, 5.125, 1.278)
marker()
eagle_column()
for side in (-1, 1):
    folding_gate(side)
foliage()
kit.save(ROOT/'models/ZhijiangGate.blend', ROOT/'public/models/zhijiang-gate.glb',
         (-1.52, 0, 2.4), 18, (-4, 19, -3))
