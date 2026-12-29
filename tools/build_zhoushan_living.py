"""Rebuild the campus residential and service facades with Blender 5.1.

blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/build_zhoushan_living.py

Scene in metres, X east, Y north, Z up. Match OSM footprints and the openings
of src/architecture.js. Architectural interpretation, including the laundry,
mechanical equipment and shades. The design palette follows the UAD overview
https://www.uad.com.cn/case_detail/19.html
"""
from functools import lru_cache
import json
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_zhijiang_clock as kit

ROOT = kit.ROOT
kit.setup()
kit.paint.name = 'Zhoushan | residence trim'
light = kit.finish('Warm | residence lighting', 'ffebc8', .45)
steel, edge, graphite = '434d51', 'a0a6a1', '2c3439'
cream, sand, trim = 'ebe5d8', 'ccc2af', '979083'
brown, teak, honey = '66402e', '955039', 'ba8052'
teal, pine = '237672', '17474b'
sides = (-1, 1)
rng = Random(4811)
modules = kit.collection('01 | Fittings • linked meshes')
holder = kit.link(None, modules, name='Residence and service fittings')
holder.empty_display_size = .2


def place(f, mesh, u, h, v=0, scale=1):
    obj = kit.link(mesh, modules, f.point(u, h, v), f.a)
    obj.scale.x = scale
    obj.parent = holder


def picket(f, color, x, z, width, depth, bottom, top):
    # Both ends sit inside the rails. Keep four solid sides, omit buried caps.
    section = [(x+i*width/2, z+j*depth/2) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    for i, (u, v) in enumerate(section):
        a, b = section[i-1]
        f.face(color, (a, bottom, b), (u, bottom, v), (u, top, v), (a, top, b))


def disc(f, color, x, y, z, radius, n):
    f.face(color, *[(x+radius*cos(i*tau/n), y+radius*sin(i*tau/n), z) for i in range(n)])


@lru_cache(None)
def balcony():
    """The white slab in the game is the datum at h=0."""
    f = kit.Assembly()
    for y, h, d in ((.125, .055, .046), (.866, .044, .04), (1.01, .06, .072)):
        f.box(steel, 0, y, 1.22, 3.14, h, d)
        for s in sides:
            f.box(steel, s*1.54, y, .64, d, h, 1.16)
    f.box('728085', 0, 1.044, 1.22, 3.13, .018, .066)
    for i in range(-10, 11):
        main = i % 5 == 0
        picket(f, graphite if main else steel, i*.154, 1.22,
               .052 if main else .026, .04, -.01 if main else .128, 1 if main else .868)
    for s in sides:
        for i in range(1, 8):
            picket(f, steel, 1.54*s, 1.22-i*.145, .032, .027, .128, .868)
        # Clothes line on two stainless cantilevers.
        x = 1.30*s
        f.box(steel, x, 2.45, .46, .042, .04, .95)
        f.rod(edge, (x, 2.12, .07), (x, 2.44, .73), .019, 6)
        f.box(edge, x, 2.3, .094, .079, .389, .15)
        f.box(edge, s*1.54, .027, 1.22, .095, .054, .106)
    f.rod('abb5b2', (-1.39, 2.421, .85), (1.39, 2.421, .85), .021)
    f.box(trim, 0, -.152, 1.278, 3.16, .038, .02)
    return f.mesh('Balcony • pickets, returns & laundry rail')


@lru_cache(None)
def condenser():
    f = kit.Assembly()
    f.box('c3c4b8', 0, .35, .635, .84, .57, .347)
    f.box('e8e5d9', 0, .635, .635, .855, .055, .36)
    f.box('d4d2c4', .287, .339, .819, .234, .53, .035)
    for s in sides:
        f.box(steel, .285*s, .049, .626, .098, .098, .4)
    disc(f, '414748', -.12, .345, .812, .241, 24)
    for i in range(6):
        a = tau*i/6
        f.face('697170', *[(-.12+r*cos(a+t), .345+r*sin(a+t), .815)
                           for r, t in ((.042, 0), (.207, .25), (.21, .92), (.043, .46))])
    disc(f, 'aaa99d', -.12, .345, .823, .054, 12)
    for j in range(-5, 6):
        r = (.0576-(.04*j)**2)**.5
        y = .345+.04*j
        f.face('d3d4cb', (-.12-r, y-.006, .838), (-.12+r, y-.006, .838),
               (-.12+r, y+.006, .83), (-.12-r, y+.006, .83))
    for i in range(7):
        f.panel(trim, .204, .368, .175+.029*i, .189+.029*i, .838)
    f.panel('336d89', .238, .37, .482, .528, .84)
    f.rod(cream, (.43, .21, .572), (.523, .21, .572), .036, 6)
    f.rod(cream, (.523, .21, .572), (.523, .21, .061), .036, 6)
    return f.mesh('Condenser • six blade fan and guard')


@lru_cache(None)
def linen(color, tee):
    f = kit.Assembly()
    if tee:
        # Wire hanger, collar, sleeves, shallow curved folds.
        f.rod(steel, (0, .024, 0), (0, -.09, 0), .009, 6)
        for s in sides:
            f.rod(steel, (0, -.09, 0), (.226*s, -.203, 0), .009, 6)
            f.rod(cream, (.108*s, -.143, .007), (0, -.185, .007), .015, 6)
        rim = [(-.097, -.123), (-.257, -.18), (-.363, -.372), (-.244, -.43),
               (-.19, -.336), (-.213, -.812), (.213, -.812), (.19, -.336),
               (.244, -.43), (.363, -.372), (.257, -.18), (.097, -.123), (0, -.178)]
        pts = [(x, y, .018*sin(23*x)+.04*y*y) for x, y in rim]
        for j, p in enumerate(pts):
            f.face(color, (0, -.255, .03), pts[j-1], p)
            f.face(color, (0, -.255, -.029), p, pts[j-1])
    else:
        for i in range(8):
            a = -.28 + i*.07
            def p(x, y):
                return x, y, .03 + .021*sin(28*x) + .042*y*y
            for j, k, c in ((-1.05, -.979, color), (-.979, -.924, cream), (-.924, .02, color)):
                quad = (p(a, j), p(a+.07, j), p(a+.07, k), p(a, k))
                f.face(c, *quad)
        for s in sides:
            f.box(honey, .219*s, 0, 0, .024, .1, .097)
    return f.mesh(('T-shirt ' if tee else 'Bath towel ') + color)


@lru_cache(None)
def planter():
    f = kit.Assembly()
    f.rod('965538', (0, 0, 0), (0, .242, 0), .147, 10)
    f.rod('ba694d', (0, .223, 0), (0, .27, 0), .165, 10)
    f.rod('463426', (0, .266, 0), (0, .272, 0), .146, 10)
    for j in range(15):
        a, r = j*2.4, .081 + .12*(j % 4)/3
        c, s, h = cos(a), sin(a), .86 - 1.7*r
        front = [(0, .25, 0), (r*c-.055*s, h-.1, r*s+.055*c),
                 (r*1.25*c, h, r*1.25*s), (r*c+.055*s, h-.1, r*s-.055*c)]
        f.face(('486749', '7f954f', '587d4c')[j % 3], *front)
    return f.mesh('Terracotta pot • spider plant')


@lru_cache(None)
def shade(style):
    f = kit.Assembly()
    base, finish = {'clinic': (cream, teal), 'canteen': (honey, brown),
                    'link': (trim, steel), 'dorm': (sand, steel)}[style]
    # Slatted overhangs on steel outriggers.
    for s in sides:
        x = s*1.38
        f.box(finish, x, -.027, .49, .055, .075, .963)
        f.rod(finish, (x, -.39, .287), (x, -.04, .869), .026, 6)
        f.box(base, x, -.218, .29, .073, .45, .105)
    for i in range(4):
        f.box(base, 0, .045, .26+i*.193, 3.4, .071, .163)
    f.box(finish, 0, .005, .962, 3.45, .122, .069)
    if style == 'canteen':
        for j in range(4):
            f.box((teak, honey)[j % 2], -1.57+j*.113, -1.39, .489, .057, 2.63, .306)
    if style == 'link':
        for j in range(8):
            f.box(steel, (j-3.5)*.423, -1.365, .479, .043, 2.63, .1)
        f.box(sand, 0, -2.706, .44, 3.45, .096, .264)
    return f.mesh('Sun screen • '+style)


@lru_cache(None)
def awning(cafe=False):
    f = kit.Assembly()
    count, w = (11, 3.54) if cafe else (17, 5.71)
    tone = 'a45330' if cafe else '116653'
    for i in range(count):
        c = tone if i % 2 == 0 else 'ffebc2'
        l, r = w*(i/count-.5), w*((i+1)/count-.5)
        roof = [(l, -.36, 1.1), (r, -.36, 1.1), (r, 0, 0), (l, 0, 0)]
        f.face(c, *roof)
        hem = [(l, -.358, 1.1)] + [
            (l+(r-l)*(.5-.5*cos(j*pi/8)), -.463-.097*sin(j*pi/8), 1.1)
            for j in range(9)] + [(r, -.358, 1.1)]
        f.face(c, *hem)
    for s in sides:
        x = s*(w/2-.057)
        f.rod(edge, (x, -.67, -.03), (x, -.39, 1.09), .023)
        f.rod(steel, (x, -.687, -.044), (x, -.01, -.044), .022)
    f.rod(steel, (-w/2, -.393, 1.078), (w/2, -.393, 1.078), .027)
    return f.mesh('Terracotta shade' if cafe else 'Market • green scalloped awning')


@lru_cache(None)
def exhaust():
    f = kit.Assembly()
    f.box(trim, 0, .15, 0, 1.96, .32, 1.64)
    f.box(steel, 0, .805, 0, 1.73, 1.112, 1.45)
    f.box(edge, 0, 1.397, 0, 1.86, .089, 1.563)
    for j in range(9):
        f.box(edge, 0, .373+.117*j, 0, 1.79, .041, 1.51)
    f.rod(steel, (0, 1.436, 0), (0, 1.46, 0), .63, 20)
    for j in range(-5, 6):
        f.box(edge, 0, 1.469, .102*j, 2*(.392-(.102*j)**2)**.5, .024, .023)
    return f.mesh('Roof • louvered ventilation unit')


def entrance(f, style):
    width = 6.8 if style == 'link' else 12.3
    base, accent = {'clinic': (teal, cream), 'canteen': (brown, honey),
                    'dorm': (brown, sand), 'link': (steel, sand)}[style]
    f.box(base, 0, 5.275, 3.915, width+.6, .089, .115)
    f.box(accent, 0, 5.19, 3.929, width+.51, .04, .09)
    f.box(graphite, 0, 4.065, 1.858, width-.055, .069, 3.714)
    for i in range(12):
        f.box(base if i % 2 else accent, 0, 4.012, .362+i*.26, width-.172, .07, .082)
    for s in sides:
        x = s*(width/2-.48)
        f.box(base, s*(width/2+.185), 5.27, 1.883, .105, .098, 3.968)
        for j in range(8):
            f.box(trim, x, .91+j*.354, 3, .556, .02, .553)
        for j in range(2):
            f.box(base, x, .793+j*2.784, 3, .604, .083, .59)
        for z in (1.24, 3.13):
            for k in (0, 1):
                u = s*(width*.125+.185 + k*width*.16)
                f.rod(steel, (u, 3.94, z), (u, 4.042, z), .134, 12)
                f.rod(light, (u, 3.932, z), (u, 3.954, z), .105, 12)
    if style == 'clinic':
        # Luminous medical marker above the original entrance lettering.
        for s in sides:
            f.box(steel, s*.505, 5.67, 3.345, .067, .93, .091)
        f.rod(cream, (0, 6.503, 3.236), (0, 6.503, 3.506), .971, 40)
        f.rod(teal, (0, 6.503, 3.504), (0, 6.503, 3.554), .871, 40)
        f.box(light, 0, 6.503, 3.588, .414, 1.28, .106)
        f.box(light, 0, 6.503, 3.583, 1.28, .414, .104)
    if style == 'canteen':
        for i in range(-4, 5):
            x = 1.076*i
            f.rod(steel, (x, 3.987, 3.51), (x, 3.786, 3.51), .014)
            f.rod(brown, (x, 3.8, 3.51), (x, 3.256, 3.51), .151, 12)
            f.rod(light, (x, 3.742, 3.51), (x, 3.315, 3.51), .172, 12)
            for j in range(4):
                y = 3.364+j*.113
                f.rod(teak, (x, y, 3.51), (x, y+.017, 3.51), .178, 12)


def downpipe(f, x, bottom, top):
    f.rod('988c7d', (x, bottom, .423), (x, top, .423), .072)
    for j in range(int((top-bottom)/2.83)+1):
        y = bottom+.145+2.81*j
        f.rod(steel, (x, y, .423), (x, y+.059, .423), .084)
        f.box(steel, x, y+.029, .21, .075, .057, .417)
    f.rod('988c7d', (x, top-.03, .423), (x, top+.119, .133), .072)
    f.rod('988c7d', (x, bottom+.04, .423), (x, bottom-.168, .185), .072)


def roof(f, width, depth, top, style):
    x = width*.24
    f.box(steel, x, top+2.533, 0, 5.377, .13, 6.41)
    f.box(sand, x, top+2.625, 0, 5.48, .089, 6.488)
    f.box(steel, x-.884, top+1.4, 3.012, 1.057, 2.047, .049)
    f.box(edge, x-.884, top+1.41, 3.045, .921, 1.991, .056)
    f.box(steel, x-.55, top+1.35, 3.104, .04, .235, .074)
    for s in sides:
        f.box(graphite, x+.9, top+1.65, s*3.04, 1.56, .975, .089)
        for j in range(8):
            f.box(trim, x+.9, top+1.242+j*.12, s*3.096, 1.56, .053, .11)
    if style == 'link':
        return
    rows = 5 if style == 'canteen' else 3
    for sign in sides:
        for j in range(rows):
            u, v = -width*.205 + (j-rows/2)*2.653, sign*2.93
            place(f, exhaust(), u, top+.39, v)
            f.box(edge, u, top+.717, v*.604, .491, .39, abs(v)*.792)
        f.box(trim, -width*.055, top+.724, sign*.427, width*.53, .56, .703)


def dress(f, u, y, bay, side, i, j):
    width = (bay-.23)/3.16
    if j == 1 and side == 0 and abs(u) < 6.26 + bay/2:
        return
    place(f, balcony(), u, y, scale=width)
    sign = 1 if i % 2 else -1
    if j % 2 == 1 or rng.random() > .32:
        place(f, condenser(), u+sign*.931, y+.008)
    if rng.random() < .216:
        place(f, planter(), u-sign*.983, y, .752)
    if rng.random() < .263:
        for k in range(rng.choice((1, 1, 2, 2, 3))):
            color = rng.choice(('394d6d', 'e6e2d7', 'b86a5d', '65978e', '7e9cb1', 'edb469'))
            place(f, linen(color, rng.random() < .644), u+sign*(.74*k-.78), y+2.421, .85)


def facade(f, style, width, side, floors, storey, top, market):
    street = side == 0 or side == 2 and style == 'link'
    dorm = style == 'dorm'
    n = max(2, int((width-3)/(3.45 if dorm else 4.45)+.5))
    bay = (width-3)/n
    window = bay*(.71 if dorm else .68)
    if street:
        entrance(f, style)
    if market:
        for s in sides:
            place(f, awning(), 20.48+s*5.33, 3.094, 1.336)
        f.box('c3d16b', 20.48, 2.975, 1.333, 4.18, .081, .164)
        f.box(light, 20.48, 2.928, 1.333, 3.72, .035, .114)
    c = {'dorm': steel, 'canteen': brown, 'clinic': teal, 'link': steel}[style]
    f.box(c, 0, 4.282, .346, width+.59, .064, .076)
    if style == 'clinic':
        f.box(teal, 0, top+.284, .614, width+1.18, .069, .09)
        f.box(steel, 0, top+2.118, 1.858, width+3.673, .144, .128)
        f.box(trim, 0, top+2.047, 1.858, width+3.715, .046, .146)
        for i in range(n*2):
            f.box(c, (i+.5-n)*bay/2, top+.962, .09, .104, 1.371, .235)
    else:
        f.box(c, 0, top+.437, .095, width+.327, .455, .254)
        f.box(cream, 0, top+.679, .068, width+.487, .076, .406)
        f.box(trim, 0, top-.412, .29, width+.614, .047, .108)
    for s in sides:
        downpipe(f, s*(width/2-1.106), 4.45 if market and s == 1 else .36, top-.51)
    for i in range(n):
        u = (i-(n-1)/2)*bay
        clear = street and abs(u) < (6.45 if style == 'link' else 12.15)
        if not clear and not (market and abs(u-20.48) < 8.91+window/2):
            f.box(c, u, .717, .493, window+.45, .058, .075)
            if style == 'canteen' and side in (0, 2):
                place(f, awning(True), u, 3.734, .463, (window+.55)/3.54)
            else:
                f.box(trim, u, 3.751, .349, window+.491, .076, .273)
        if dorm and side % 2 == 0 and i and i % 2 == 0:
            downpipe(f, u-bay/2, 5.178 if street and abs(u-bay/2)<6.85 else 4.61, top-.51)
        for j in range(1, floors):
            if dorm and side % 2 == 0:
                dress(f, u, j*storey+.625, bay, side, i, j)
                continue
            head = (j+.5)*storey+.22 + (1.025 if dorm else 1.275)
            place(f, shade(style), u, head+.152, scale=(window+.456)/3.45)


def build(b, index):
    name, w, d, a = b['name'], b['w'], b['d'], b['angle']
    if '连廊' in name:
        style, floors, w, d, a = 'link', 2, d, w, a+pi/2
    elif name in ('知味馆', '医务楼'):
        style, floors = ('clinic' if name == '医务楼' else 'canteen'), 3
    else:
        style, floors = 'dorm', 6
        if '北' in name:
            a += pi
    storey = 3.34 if style == 'dorm' else 4.05
    h = floors*storey+.48
    f = kit.Assembly()
    f.orient(a, 0, b['x'], -b['z'])
    if style != 'clinic':
        roof(f, w, d, h, style)
    for side in range(4):
        width, depth = (d, w) if side % 2 else (w, d)
        f.orient(a+side*pi/2, depth/2, b['x'], -b['z'])
        facade(f, style, width, side, floors, storey, h, name == '龙泉南楼' and not side)
    kit.link(f.mesh(name+' | envelope'), kit.collection(f'{index:02} | {name}'))


if __name__ == '__main__':
    buildings = json.loads((ROOT/'src/osm.json').read_text(encoding='utf8'))['buildings']
    selected = [b for b in buildings if b['name'][:2] in ('龙泉', '遵义', '医务', '知味')]
    assert len(selected) == 8
    for i, b in enumerate(selected, 2):
        build(b, i)
    for mesh in bpy.data.meshes:
        if mesh.validate(verbose=True):
            raise ValueError(mesh.name)
    kit.save(ROOT/'models/ZhoushanLiving.blend', ROOT/'public/models/zhoushan-living.glb',
             (96, 286, 8), 40, (-.82, .53, .027))
