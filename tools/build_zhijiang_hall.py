"""Build Zhijiang's main building, 慎思堂 (Severance Hall), in Blender 5.1.

blender -b --factory-startup --python-exit-code 1 --python tools/build_zhijiang_hall.py

The south portico faces local -Y (+Z in the game). Metres are approximate.
Sources for the facade, portico and overall proportions:
https://www.zju.edu.cn/2016/1209/c32811a1515587/pagem.htm
https://m.thepaper.cn/newsDetail_forward_18656595 (photo 201/662/717)
https://z.hangzhou.com.cn/2020/rwwhql/content/content_7734433.htm
The roof footprint follows Esri World Imagery. The hidden elevations and
some decorative details are interpretations. All textures are generated.
"""
from collections import defaultdict
from functools import lru_cache
from math import cos, sin, pi, tau, hypot
from pathlib import Path
from random import Random
import struct
import tempfile
import zlib

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'models/ZhijiangHall.blend'
GLB = ROOT / 'public/models/zhijiang-hall.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(1911)
sides = (-1, 1)


@lru_cache(None)
def color(rgb):
    return tuple((v / 255)**2.2 for v in bytes.fromhex(rgb)) + (1,)


def material(name, tint='ffffff', rough=.8, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color = color(tint)
    bsdf.inputs['Base Color'].default_value = m.diffuse_color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


def texture(name, sample):
    # Embed a seamless RGB swatch directly in both files.
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind+data))
    pixels = bytearray()
    for y in range(256):
        pixels.append(0)
        for x in range(512):
            pixels.extend(max(0, min(255, round(v))) for v in sample(x, y))
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>2I5B', 512, 256, 8, 2, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(pixels, 9)) + chunk(b'IEND', b'')
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / (name+'.png')
        path.write_bytes(data)
        img = bpy.data.images.load(str(path))
        img.pack()
    m = material(name)
    tex = m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location = (-450, 200)
    tex.image = img
    m.node_tree.links.new(tex.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


variation = [rng.randint(-13, 13) for _ in range(512)]


def red_brick(x, y):
    row, v = divmod(y, 16)
    col, u = divmod((x+32*(row % 2)) % 512, 64)
    grain = rng.randint(-6, 6) + 3*sin(tau*(x/128+y/64))
    if u < 2 or v == 0:
        return (188+grain, 137+grain, 111+grain)
    n = variation[row*8+col] + grain + (8 if v == 1 or u == 2 else -15 if v == 15 else 0)
    return (180+n, 78+.85*n, 55+.65*n)


def roof_tile(x, y):
    row, v = divmod(y, 32)
    col, u = divmod(x, 16)
    n = variation[row*32+col] + rng.randint(-4, 4) + 20*cos(tau*u/16) + 6*sin(tau*u/16)
    n += (-45, -25, -11, -5)[v] if v < 4 else 11 if v == 31 else 0
    return (165+n, 82+.82*n, 58+.72*n)


brick = texture('Severance running bond', red_brick)
tile = texture('Severance pantiles', roof_tile)
paint = material('Severance masonry and joinery')
attr = paint.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Tint'
attr.location = (-450, 180)
paint.node_tree.links.new(attr.outputs['Color'], paint.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
lit = material('HallGlass', '526566', .22, .15)
dark = material('CourtyardGlass', '394b50', .26, .12)
lamp = material('HallLantern', 'ffe9bf', .35)
cream, stone, gray, soot = 'ddd5bd', 'c5beae', 'a49f91', '756f64'
oak, cherry, ink, brass = '663329', '863d2e', '312922', 'bf9958'
red, dark_red, light_red = 'ae4e34', '793525', 'c36342'


def group(name):
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    return coll


walls = group('01 / 清水红砖与灰石腰线')
frames = group('02 / 分格窗和拱券')
porch = group('03 / 券门和爱奥尼克门廊')
sculpture = group('04 / 石狮与栏杆')
roof = group('05 / 四坡瓦顶与落水管')


def link(coll, mesh, position=(0, 0, 0), angle=0):
    obj = bpy.data.objects.new(mesh.name, mesh)
    coll.objects.link(obj)
    obj.location = position
    obj.rotation_euler.z = angle
    return obj


class Masonry:
    """Facade coordinates are (right, up, out). One mesh per assembly."""
    def __init__(self, distance=0, angle=0):
        self.faces = defaultdict(list)
        self.d, self.a = distance, angle
        self.c, self.s = cos(angle), sin(angle)

    def point(self, x, h, d):
        return (self.c*x + self.s*(d+self.d), self.s*x - self.c*(d+self.d), h)

    def face(self, m, points, uv=None):
        tint = (1, 1, 1, 1)
        if isinstance(m, str):
            m, tint = paint, color(m)
        self.faces[m].append(([self.point(*p) for p in points], tint, uv))

    def mesh(self, name):
        coords, indices, slots, colors, tex = {}, [], [], [], []
        for slot, (m, polys) in enumerate(self.faces.items()):
            for pts, rgb, uv in polys:
                indices.append([coords.setdefault(tuple(round(n, 6) for n in p), len(coords)) for p in pts])
                slots.append(slot)
                colors.extend(rgb*len(pts))
                tex.extend(uv or [(0, 0)]*len(pts))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(list(coords), [], indices)
        for m in self.faces:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', slots)
        if paint in self.faces:
            tint = mesh.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='CORNER')
            tint.data.foreach_set('color', colors)
        if tile in self.faces or brick in self.faces:
            mesh.uv_layers.new().data.foreach_set('uv', [v for uv in tex for v in uv])
        mesh.update()
        return mesh

    def box(self, m, x, h, d, width, height, depth):
        pts = [(x+i*width/2, h+j*height/2, d+k*depth/2) for k in sides for j in sides for i in sides]
        for ids in ((4,5,7,6), (1,0,2,3), (0,4,6,2), (5,1,3,7), (2,6,7,3), (0,1,5,4)):
            self.face(m, [pts[i] for i in ids])

    def wall(self, left, right, low, high, depth=0):
        if right <= left or high <= low:
            return
        ring = [(left,low), (right,low), (right,high), (left,high)]
        self.face(brick, [(x,y,depth) for x,y in ring], [(x/2.15,y/1.20) for x,y in ring])

    def rod(self, m, start, end, radius, n=8):
        p, q = Vector(start), Vector(end)
        axis = (q-p).normalized()
        u = axis.orthogonal().normalized()*radius
        v = axis.cross(u)
        ring = [u*cos(tau*i/n) + v*sin(tau*i/n) for i in range(n)]
        for i, b in enumerate(ring):
            a = ring[i-1]
            self.face(m, [p+a, p+b, q+b, q+a])
        self.face(m, [q+b for b in ring])
        self.face(m, [p+b for b in reversed(ring)])

    def turned(self, m, x, h, d, profile, n=12):
        rings = [[(x+r*cos(tau*i/n), h+y, d-r*sin(tau*i/n)) for i in range(n)] for y,r in profile]
        for low, high in zip(rings, rings[1:]):
            for i in range(n):
                self.face(m, [low[i-1], low[i], high[i], high[i-1]])
        self.face(m, list(reversed(rings[0])))
        self.face(m, rings[-1])

    def arc(self, m, x, h, d, inner, outer, depth, count, full=False):
        sweep = tau if full else pi
        for i in range(count):
            a, b = i*sweep/count, (i+1)*sweep/count
            tint = m if not isinstance(m, list) else m[i % len(m)]
            def edge(radius, offset):
                return [(x+radius*cos(t), h+radius*sin(t), offset) for t in (a,b)]
            p, q = edge(inner,d), edge(outer,d)
            s, t = edge(inner,d+depth), edge(outer,d+depth)
            self.face(tint, [p[0], s[0], s[1], p[1]])
            self.face(tint, [s[0], t[0], t[1], s[1]])
            self.face(tint, [q[0], q[1], t[1], t[0]])
            if not full and i == 0:
                self.face(tint, [p[0], q[0], t[0], s[0]])
            if not full and i == count-1:
                self.face(tint, [q[1], p[1], s[1], t[1]])


@lru_cache(None)
def casement(cols, level, glass):
    # Local origin at the window sill. The return faces run .23 m back into the wall.
    f = Masonry()
    b = f.box
    width, height = cols*.788, heights[level]
    half = width/2
    for s in sides:
        b(dark_red, s*(half+.028), height/2, -.117, .06, height, .239)
        b(oak, s*(half-.046), height/2, -.141, .092, height, .103)
    b(glass, 0, height/2, -.224, width, height, .03)
    b('783829', 0, height+.027, -.1, width+.1, .059, .22)
    b(gray, 0, -.046, -.025, width+.22, .1, .43)
    b(stone, 0, -.01, .129, width+.26, .067, .15)
    for i in range(1, cols):
        b(cherry, i*.788-half, height/2, -.147, .102, height, .102)
    for h in [.046, height-.046, height*.71]:
        b(oak, 0, h, -.137, width, .092, .099)
    if level < 2:
        b(cherry, 0, .46*height, -.17, width, .042, .055)
        for i in range(cols):
            b(cherry, (i+.5)*.788-half, .36*height, -.17, .033, height*.69, .052)
    if level == 1 and cols == 3:
        # Blind brick tympanum, projecting imposts and two tapered keystones.
        spring = height+.377
        f.arc([red, 'b95d42', 'ad4f3c', light_red], 0, spring, -.005, 1.345, 1.605, .101, 35)
        for s in sides:
            b(red, 1.475*s, spring/2, .04, .26, spring, .105)
            b(stone, 1.475*s, spring, .069, .41, .137, .2)
        for y in (height+.077, spring+1.345):
            f.face(stone, [(-.082,y,.106), (.082,y,.106), (.129,y+.29,.106), (-.129,y+.29,.106)])
        for i in range(-8, 9):
            if i:
                b('ba5b3c' if i % 2 else red, i*.135, height+.191, .021, .125, .301, .044)
    if level == 0 and cols == 3:
        b(dark_red, 0, height+.211, .034, width+.41, .37, .092)
        for i in range(-9, 10):
            b('bd5d41' if i % 2 else red, i*.143, height+.201, .058, .134, .309, .075)
        f.face(gray, [(-.074,height,.113), (.074,height,.113),
                      (.128,height+.463,.113), (-.128,height+.463,.113)])
    return f.mesh(f'格窗 {cols}·{level+1} / {glass.name}')


heights = (2.16, 2.457, 1.69)
sills = (1.82, 5.56, 10.35)
W, D, C, H = 22.2, 7.2, 7.3, 12.92


def fenestration(f, left, right, levels):
    # Cut the rectangular openings directly into the textured brick surface.
    for level, openings in enumerate(levels):
        low = 0 if level == 0 else sills[level]
        high = sills[level+1] if level < 2 else H
        bottom, top = sills[level], sills[level]+heights[level]
        f.wall(left, right, low, bottom)
        f.wall(left, right, top, high)
        last = left
        for x, cols in sorted(openings):
            half = .394*cols
            f.wall(last, x-half, bottom, top)
            last = x+half
            glass = lit if rng.random() < .38 else dark
            link(frames, casement(cols, level, glass), f.point(x, bottom, 0), f.a)
        f.wall(last, right, bottom, top)


def belt(f, left, right, centre=False):
    cx, width = (left+right)*.5, right-left
    b = f.box
    b('837e73', cx, .62, -.03, width+.05, 1.85, .143)
    b('756f66', cx, .117, .054, width+.207, .314, .118)
    blocks = max(2, round(width/1.28))
    for i in range(blocks):
        x = left+(i+.5)*width/blocks
        b(rng.choice(['8c867c', '8a847b', '958d80']), x, .934, .047, width/blocks-.015, 1.304, .043)
        if not centre and i % 4 == 1:
            b(soot, x, .865, .082, .611, .355, .089)
            b(ink, x, .865, .118, .529, .275, .052)
            for j in range(-2,3):
                b('6e665a', x, .865+j*.051, .149, .53, .017, .044)
    b(gray, cx, 1.62, .002, width+.17, .236, .18)
    b(stone, cx, 1.763, .012, width+.21, .096, .2)
    for h in (5.29, 10.17):
        b(soot, cx, h-.085, .016, width+.21, .12, .153)
        b(stone, cx, h+.04, .032, width+.26, .206, .206)
        b(cream, cx, h+.161, .066, width+.32, .075, .244)
    if centre:
        return
    b(dark_red, cx, 12.41, .028, width+.3, .196, .26)
    b(oak, cx, 12.706, .298, width+1.43, .183, .884)
    b('6a3328', cx, 12.818, .664, width+1.51, .206, .205)
    b(red, cx, 12.884, .743, width+1.58, .12, .113)
    count = round(width/.58)
    for i in range(count):
        b('60392c', left+(i+.5)*width/count, 12.549, .344, .156, .16, .753)


def rain_pipe(f, x):
    f.rod(soot, (x,.32,.263), (x,12.146,.263), .078, 10)
    f.rod(soot, (x,12.146,.263), (x,12.81,.71), .078)
    f.rod(soot, (x,.32,.263), (x,.105,.48), .078)
    for y in (1.12, 4.77, 7.5, 10.72):
        f.box('574d40', x, y, .18, .193, .069, .349)


def roundel(f, x):
    f.arc(['bc674a', 'c36a4c', light_red], x, 9.475, -.003, .214, .307, .109, 24, True)
    f.arc(dark_red, x, 9.475, -.004, .178, .22, .068, 20, True)


def elevations():
    for i, name in enumerate(['南', '东', '北', '西']):
        width, offset = (D,W) if i % 2 else (W,D)
        f = Masonry(offset, i*pi/2)
        if i == 0:
            for sign in sides:
                left, right = sorted((sign*C, sign*W))
                tall = [(sign*(9.157+4.87*j), 3) for j in range(3)]
                small = [(sign*(11.61+4.87*j), 1) for j in range(3)]
                fenestration(f, left, right, [tall, tall, tall+small])
                belt(f, left, right)
                for x, _ in small:
                    roundel(f, x)
                rain_pipe(f, sign*7.525)
        else:
            count = 3 if i % 2 else 9
            tall = [(((j+.5)/count-.5)*2*width, 3) for j in range(count)]
            small = [((j/count-.5)*2*width, 1) for j in range(1, count)]
            fenestration(f, -width, width, [tall, tall, tall+small])
            belt(f, -width, width)
            for x, _ in small:
                roundel(f, x)
        if i % 2 == 0:
            for sign in sides:
                rain_pipe(f, sign*(W-.537))
        link(walls, f.mesh(name+'立面 / 红砖与檐口'))


def centre():
    f = Masonry(8.3)
    b = f.box
    outer = [(s*4.854, 2) for s in sides]
    narrow = [(s*2.811, 1) for s in sides]
    clerestory = [(s*.914, 2) for s in sides]
    fenestration(f, -C, C, [[(s*5.045, 1) for s in sides], outer+narrow+[(0, 3)], outer+narrow+clerestory])
    for s in sides:
        belt(f, *sorted((s*4.291, s*C)), centre=True)
        roundel(f, s*2.833)
        ret = Masonry(C, s*pi/2)
        ret.wall(*sorted((-s*8.3, -s*D)), -.222, H)
        link(walls, ret.mesh('中段山墙'))
        for i in range(32):
            width = 1.14 if i % 2 else 1.397
            b(rng.choice([stone, gray, 'bdb7aa']), s*(C-width/2+.038), .191+i*.389, .042, width, .359, .16)
            b(gray, s*(C-.022), .191+i*.389, -.504, .157, .359, 1.127)
        rain_pipe(f, s*(C+.146))
    b(gray, 0, 10.128, .043, C*2, .119, .179)
    b(stone, 0, 10.251, .09, C*2+.185, .137, .211)
    b(soot, 0, 12.158, .066, C*2+.08, .185, .22)
    for j in range(3):
        for i in range(11):
            b(rng.choice([stone, 'b6b09e', 'bdb7ab']), (i-5)*1.336, 12.372+j*.267, .102, 1.318, .25, .254)
    b(gray, 0, 13.02, .122, C*2+.478, .22, .503)
    b(stone, 0, 13.121, .124, C*2+.576, .093, .57)
    link(walls, f.mesh('慎思堂 / 突出中段'))

def doors():
    f = Masonry(8.3)
    b = f.box
    for i in (-1, 0, 1):
        x, w = i*2.414, .64 if i else 1.00
        y = 3.13 if i else 3.345
        h = y-.8
        b(ink, x, y-h/2, .048, w*2+.12, h, .123)
        for s in sides:
            u = x + s*w/2
            b(oak, u, y-h/2, .105, w-.021, h, .135)
            b(cherry, u, 1.114, .153, w-.179, .426, .076)
            b('4b281f', u, 1.114, .176, w-.264, .327, .073)
            b(dark, u, (y+1.265)/2, .164, w-.19, y-1.477, .063)
            b(oak, u, (y+1.265)/2, .21, .049, y-1.477, .055)
            for t in (.33, .66):
                b(oak, u, 1.365+(y-1.45)*t, .206, w-.158, .048, .051)
            if not i:
                p = x+s*.168
                f.rod(brass, (p,1.634,.309), (p,2.136,.309), .021)
                for z in (1.634,2.136):
                    f.rod(brass, (p,z,.149), (p,z,.314), .029)
            b(red, x+s*(w+.149), (y+.8)/2, .076, .224, h, .188)
            b(dark_red, x+s*(w+.073), (y+.8)/2, .166, .123, h, .139)
            b(light_red, x+s*(w+.151), y, .119, .335, .122, .209)
        b(oak, x, y, .143, w*2+.112, .139, .16)
        colors = ['b85a39', 'a74b32', red, 'ae563c']
        f.arc(colors, x, y, .014, w+.049, w+.281, .169, 27)
        f.arc(oak, x, y, .027, w-.053, w+.054, .184, 24)
        f.arc(oak, x, y, .032, w*.39, w*.39+.041, .132, 16)
        for j in range(24):
            pts = [(x+w*cos(k*pi/24), y+w*sin(k*pi/24), .057) for k in (j, j+1)]
            f.face(dark, [(x,y,.057), *pts])
        for j in range(1,6):
            c, s = w*cos(j*pi/6), w*sin(j*pi/6)
            f.rod(oak, (x+c*.415, y+s*.415, .145), (x+c, y+s, .145), .023)
        y += w+.035
        f.face(gray, [(x-.082,y,.184), (x+.082,y,.184), (x+.138,y+.369,.184), (x-.138,y+.369,.184)])
    link(porch, f.mesh('三联券门 / 放射状扇窗'))


def capital(round_base):
    f = Masonry()
    b = f.box
    if round_base:
        f.turned(stone, 0, 0, 0, [(0,.364), (.044,.392), (.105,.392), (.14,.334), (.173,.329),
                                 (.218,.342), (.254,.31), (.293,.299), (3.78,.253), (3.82,.283),
                                 (3.871,.272), (3.91,.261), (3.983,.327), (4.08,.339)], 24)
        b(soot, 0, -.023, 0, .831, .063, .831)
    else:
        b(stone, 0, 1.886, 0, .599, 3.948, .605)
        b(gray, 0, .105, 0, .745, .211, .749)
        b(cream, 0, 1.958, .298, .428, 3.356, .038)
        for s in sides:
            b(gray, s*.244, 1.941, .317, .038, 3.533, .048)
    b(gray, 0, 3.87, 0, .703, .089, .703)
    b(stone, 0, 4.017, 0, .773, .234, .771)
    for s in sides:
        x, h = s*.296, 4.006
        f.rod(gray, (x,h,-.374), (x,h,.388), .144, 20)
        f.arc(cream, x, h, .373, .113, .146, .038, 18, True)
        for j in range(31):
            def scroll(k):
                t = k*tau/18
                r = .115-.00295*k
                return (x+s*r*sin(t), h+r*cos(t), .408)
            f.rod(stone, scroll(j), scroll(j+1), .012, 5)
    for j in range(-2,3):
        f.rod(cream, (j*.071, 3.993, .395), (j*.071, 4.063, .395), .029)
    b(cream, 0, 4.145, 0, .886, .087, .796)
    return f.mesh('涡卷石柱' if round_base else '涡卷方柱')


def lettering():
    curve = bpy.data.curves.new('Portico inscription', 'FONT')
    curve.body = 'SEVERANCE HALL'
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.space_character = 1.23
    curve.resolution_u = 5
    curve.extrude = .013
    curve.materials.append(material('Dark bronze', '322e28', .47, .29))
    obj = link(porch, curve, (0,-11.086,5.339))
    obj.rotation_euler.x = pi/2
    bpy.context.view_layer.update()
    obj.scale = (5.103/obj.dimensions.x, .235/obj.dimensions.y, 1)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


def lion():
    # Simplified guardian lion, on a three-stage square plinth.
    f = Masonry()
    b = f.box

    def oval(m, x, h, d, rx, ry, rz, segments=9):
        def v(i, j):
            t = pi*(i/6-.5)
            p = tau*j/segments
            return (x+rx*cos(t)*cos(p), h+ry*sin(t), d-rz*cos(t)*sin(p))
        for k in range(6):
            for j in range(segments):
                pts = [v(k,j), v(k,j+1), v(k+1,j+1), v(k+1,j)]
                if k in (0,5):
                    pts.pop(1 if k == 0 else 3)
                f.face(m, pts)

    b(soot, 0, .055, 0, .79, .115, .842)
    b(gray, 0, .263, 0, .691, .338, .742)
    b('8c8578', 0, .245, .372, .516, .216, .047)
    b(stone, 0, .445, 0, .762, .078, .82)
    b(gray, 0, .501, 0, .721, .087, .781)
    rock = 'a69e8b'
    oval(rock, 0,.812,-.09,.251,.321,.267)
    oval(rock, 0,.985,.017,.21,.322,.209)
    for s in sides:
        oval(rock, s*.17,.697,-.13,.136,.18,.16)
        oval(rock, s*.119,.802,.156,.081,.268,.082)
        oval(stone, s*.131,.591,.214,.111,.065,.126)
        for j in (-1,0,1):
            oval(rock, s*.131+j*.055,.593,.292,.037,.051,.048, 6)
    oval(rock, 0,1.292,.076,.241,.261,.208)
    for i in range(13):
        t = i*tau/13
        oval('968f80', .222*cos(t),1.289+.219*sin(t),.073,.081,.084,.1, 7)
    oval(soot, 0,1.186,.266,.124,.05,.063)
    oval(rock, 0,1.145,.244,.145,.045,.107)
    for s in sides:
        oval(cream, s*.084,1.303,.269,.047,.038,.038)
        oval(ink, s*.084,1.304,.296,.021,.021,.019, 7)
        oval(rock, s*.086,1.348,.268,.099,.028,.05)
        oval(stone, s*.061,1.232,.307,.082,.041,.059)
        oval(rock, s*.193,1.457,.159,.06,.076,.06)
    oval(soot, 0,1.261,.344,.063,.041,.05)
    return f.mesh('石狮与须弥座')


def portico():
    f = Masonry()
    b = f.box
    b(soot, 0, .361, 9.684, 9.189, .818, 2.859)
    b(gray, 0, .739, 9.689, 9.192, .116, 2.86)
    for i in range(5):
        y, d = .16*(i+1), 12.778-.34*i
        b('8d897e', 0, y-.125, d-.188, 9.174, .233, .413)
        b('aaa696', 0, y-.032, d-.157, 9.171, .064, .35)
        b(stone, 0, y-.019, d+.006, 9.179, .038, .036)
        for j in range(-3,4):
            b('706958', (j+.5*(i % 2))*1.262, y-.023, d-.159, .011, .05, .362)
    for tubular, x in [(True,1.406), (False,3.603)]:
        mesh = capital(tubular)
        for s in sides:
            link(porch, mesh, (x*s, -10.6, .854))
    guardian = lion()
    for s in sides:
        b('827f74', s*4.055,.438,11.766,.978,.642,1.373)
        b(gray, s*4.055,.743,11.823,1.069,.118,1.416)
        b('aea594', s*4.055,.509,12.465,.838,.283,.041)
        link(sculpture, guardian, (s*4.055,-11.549,.804))
    b(soot, 0, 5.005, 9.663, 8.183, .116, 2.877)
    b(gray, 0, 5.118, 9.701, 8.241, .127, 2.887)
    b(stone, 0, 5.313, 9.65, 8.089, .337, 2.827)
    b(soot, 0, 5.502, 9.706, 8.273, .075, 2.891)
    b(gray, 0, 5.566, 9.766, 8.414, .079, 3.006)
    b(cream, 0, 5.642, 9.756, 8.493, .082, 3.121)
    for s in sides:
        b(gray, s*3.713, 5.325, 11.064, .57, .376, .14)
        b(stone, s*3.713, 5.325, 11.142, .421, .231, .063)
    for x in (-2.417,0,2.417):
        f.turned(soot, x, 4.858, 9.38, [(0,.121),(.104,.189)], 12)
        f.turned(lamp, x, 4.742, 9.38, [(0,.031),(.037,.107),(.115,.124)], 12)
    link(porch, f.mesh('石阶与门楣'))
    lettering()

    # Linked balusters keep the GLB small and re-use a single draw in the game.
    spindle = Masonry()
    spindle.turned(stone, 0,0,0, [(0,.093),(.045,.118),(.084,.084),(.129,.069),(.197,.093),
                                  (.24,.093),(.297,.056),(.334,.051),(.378,.081),(.413,.091)], 10)
    mesh = spindle.mesh('石栏瓶柱')
    g = Masonry()
    b = g.box
    for x in [-3.761,-1.406,1.406,3.761]:
        b(gray, x,5.996,10.842,.464,.653,.482)
        b(stone, x,5.997,11.087,.317,.409,.042)
        b(cream, x,6.352,10.836,.553,.087,.557)
    b(gray, 0,5.744,10.842,7.618,.135,.321)
    b(stone, 0,6.263,10.84,7.616,.118,.341)
    b(cream, 0,6.327,10.84,7.675,.057,.392)
    for mid, count in [(-2.582,6), (0,8), (2.582,6)]:
        for i in range(count):
            link(sculpture, mesh, (mid+(i-(count-1)/2)*.294, -10.84, 5.801))
    for s in sides:
        b(gray, s*3.76,5.744,9.562,.316,.135,2.614)
        b(stone, s*3.76,6.263,9.562,.344,.13,2.614)
        for j in range(7):
            link(sculpture, mesh, (s*3.76,-8.598-.296*j,5.801))
    link(sculpture, g.mesh('石栏望柱与扶手'))


def hips():
    w, d, rise = W+.79, D+.79, 3.295
    for i in range(4):
        f = Masonry(0, i*pi/2)
        width, depth = (d,w) if i % 2 else (w,d)
        left, right = (-width,H,depth), (width,H,depth)
        tip = (width-d,H+rise,depth-d)
        pts = [left, right, tip]
        if width > d:
            pts.append((-tip[0],tip[1],tip[2]))
        f.face(tile, pts, [(x/5.65, (depth-z)*hypot(rise,d)/d/2.71) for x,_,z in pts])
        f.rod(dark_red, right, tip, .126)
        f.rod(red, (right[0],H+.066,right[2]), (tip[0],tip[1]+.066,tip[2]), .088)
        if i == 0:
            f.rod(red, tip, pts[-1], .164, 12)
            # Short hipped return over the projecting central bay.
            top = (0,H+rise+.069,0)
            a, b = (-C-.263,H+.244,8.678), (C+.263,H+.244,8.678)
            c, e = (-C-.263,H+.244,7.514), (C+.263,H+.244,7.514)
            f.face(tile, [a,b,top], [(-1.32,0), (1.32,0), (0,3.409)])
            for tris in ([c,a,top], [b,e,top]):
                f.face(tile, tris, [(z/5.65,y/1.03) for _,y,z in tris])
            for p in (a,b):
                f.rod(red, p, top, .119)
            for s in sides:
                f.box(gray, s*(C+.015), 12.984,8.059,.47,.349,1.211)
        link(roof, f.mesh('四坡屋面 %d' % i))


elevations()
centre()
doors()
portico()
hips()

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.region_3d.view_location = (0,-4,6.73)
            space.region_3d.view_distance = 39
            space.region_3d.view_rotation = Vector((-10,42,-7)).to_track_quat('-Z','Y')

for dest in (GLB, SOURCE):
    dest.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=True)
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_gpu_instances=True,
                          export_vertex_color='MATERIAL', export_image_format='AUTO')
