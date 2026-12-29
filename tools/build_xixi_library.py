"""Build the Xixi Campus south library in the campus coordinate system (m).

Blender 5.1: blender -b --factory-startup --python-exit-code 1 -P tools/build_xixi_library.py

Plan and heading: OpenStreetMap way 29724404, as placed in src/branches/xixi.js.
Proportions, entrance and fenestration: Zhejiang University campus photo essay
https://www.thepaper.cn/newsDetail_forward_18656595
https://imagepphcloud.thepaper.cn/pph/image/201/662/659.jpg
https://imagepphcloud.thepaper.cn/pph/image/201/662/664.jpg
https://imagepphcloud.thepaper.cn/pph/image/201/662/665.jpg

Elevations are estimated from the south views. The less visible elevations and
roofs are reconstructed. All maps and geometry are generated here. The game
supplies the library inscription, planting, collision boxes and lighting.
"""
from collections import defaultdict
from math import sin, cos, pi, tau, exp
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory
from struct import pack
from zlib import crc32, compress

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
BLEND = ROOT / 'models' / 'XixiLibrary.blend'
GLB = ROOT / 'public' / 'models' / 'xixi-library.glb'
for path in (BLEND, GLB):
    path.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(29724404)
BOTH = (-1, 1)
ROT = .063758
C, S = cos(ROT), sin(ROT)


def world(p):
    """Input u, height, v in the tower frame. North is Blender +Y."""
    x, y, z = p
    return (28 + x*C + z*S, y, 82 - x*S + z*C)


def blender(p):
    x, y, z = world(p)
    return (x, -z, y)


# Generate small, repeating textures without external bitmap dependencies.
# The original 8-bit RGB source is packed into both the blend and GLB.
def packed_image(name, size, pixel):
    def chunk(tag, raw):
        return pack('>I', len(raw)) + tag + raw + pack('>I', crc32(tag+raw))

    data = bytearray()
    for y in range(size):
        data.append(0)
        for x in range(size):
            data.extend(max(0, min(255, round(v))) for v in pixel(x, y))
    png = (b'\x89PNG\r\n\x1a\n' +
           chunk(b'IHDR', pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) +
           chunk(b'IDAT', compress(bytes(data), 9)) + chunk(b'IEND', b''))
    with TemporaryDirectory() as folder:
        file = Path(folder) / (name+'.png')
        file.write_bytes(png)
        image = bpy.data.images.load(str(file))
        image.pack()
        image.filepath = '//'+file.name
    return image


def ceramic(x, y):
    # White glazed facing, subtle butt joints and a deeper horizontal reveal.
    a, b = x % 32, y % 16
    t = (x//32*17 + y//16*11) % 5 - 2
    n = (13*x + 47*y + x*y) % 3 - 1
    tone = 245 + n + t - 45*(b == 0) - 11*(a == 0) + 7*(b == 1)
    return tone + 2, tone + 3, tone


def slate(x, y):
    # Curved, overlapping dark roof pans alternating with raised covers.
    a, b = x % 32, y % 32
    wave = 21 * exp(-((a-5)/3)**2) - 17 * exp(-((a-12)/4)**2)
    tone = 68 + wave + 9*(b == 30) - 19*(b >= 31) - 9*(b < 2) + (x//32+y//32*7) % 6
    return tone - 12, tone, tone + 7


def glazing(x, y):
    # Four elevations of the interior shades. One atlas, no alpha sorting.
    a, b = x % 256, y % 256
    shade = (0, 50, 105, 185)[x//256 + 2*(y//256)]
    edge = min(a, b, 255-a, 255-b)
    if edge < 6:
        return (40, 45, 46) if edge < 4 else (99, 101, 97)
    if b < shade:
        t = 137 - 22*(b % 7 == 0) + 3*(b % 7 == 6)
        return t, t+1, t-6
    t = 83 - .132*b - max(0, 31 - b) - max(0, shade+9 - b)
    t += 4*cos(a*.016) + 2*sin(a*.093)
    return t - 12, t, t+8


def material(name, rough, metal=0, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if image:
        source = tree.nodes.new('ShaderNodeTexImage')
        source.image = image
    else:
        source = tree.nodes.new('ShaderNodeVertexColor')
        source.layer_name = 'Color'
    source.location = (-420, 220)
    tree.links.new(source.outputs['Color'], bsdf.inputs['Base Color'])
    return m


TILE = material('XixiCeramic', .76, image=packed_image('Xixi porcelain', 256, ceramic))
ROOF = material('XixiSlate', .46, .09, packed_image('Xixi pan tiles', 256, slate))
GLASS = material('XixiGlass', .24, .28, packed_image('Xixi glazing', 512, glazing))
TRIM = material('XixiStone', .66)
METAL = material('XixiMetal', .37, .42)
IVORY, CLAY, STONE = 'f3f3eb', 'dcded8', 'a9adb0'
SOFFIT, SLATE, IRON, ZINC = 'ced0c7', '36434a', '343e41', '929da0'
GOLD = 'dcae69'
groups = defaultdict(list)
section = '01 Axial tower'


def surface(style, pts, uv=None):
    if style in (TILE, ROOF, GLASS):
        if uv is None:
            # Repeat at a constant physical size and keep horizontal courses aligned.
            axis = 0 if abs(pts[1][0]-pts[0][0]) > .01 else 2
            uv = [(p[axis]/2.4, p[1]/2.4) for p in pts]
        groups[section, style].append((pts, uv, None))
    else:
        mat, tint = style if isinstance(style, tuple) else (TRIM, style)
        groups[section, mat].append((pts, None, tint))


class Frame:
    """Façade frame: u to the right, v towards an observer outside."""
    def __init__(self, x=0, z=0, nx=0, nz=1):
        self.x, self.z, self.nx, self.nz = x, z, nx, nz

    def p(self, u, h, v=0):
        return self.x+u*self.nz+v*self.nx, h, self.z-u*self.nx+v*self.nz

    def block(self, u, h, v, w, height, depth, style, reveal=None):
        base = [self.p(u+a*w/2, h-height/2, v+b*depth/2)
                for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        top = [(x, y+height, z) for x, y, z in base]
        cap = IVORY if style == TILE else style
        # Adjacent masonry hides the back and either pair of ends.
        if reveal != 'pier':
            surface(cap, top)
            surface(SOFFIT if style == TILE else style, base[::-1])
        indices = {'pier': (0,1,2), 'spandrel': (1,)}.get(reveal, range(4))
        for j in indices:
            surface(style, [base[j-1], base[j], top[j], top[j-1]])

    def plate(self, u, h, v, w, height, style, cell=0):
        pts = [self.p(u+a*w/2, h+b*height/2, v)
               for a, b in ((-1,-1), (1,-1), (1,1), (-1,1))]
        uv = None
        if style == GLASS:
            i, j = cell % 2, 1 - cell//2
            uv = [((i+a)*.5, (j+b)*.5) for a, b in
                  ((.004,.004), (.996,.004), (.996,.996), (.004,.996))]
        surface(style, pts, uv)


site = Frame()
box = site.block


def rod(p, q, radius, style, count=8, end=None):
    a, b = Vector(p), Vector(q)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    ring = [u*cos(i*tau/count)+v*sin(i*tau/count) for i in range(count)]
    lo = [tuple(a+r*radius) for r in ring]
    hi = [tuple(b+r*(end or radius)) for r in ring]
    surface(style, lo[::-1])
    surface(style, hi)
    for i in range(count):
        surface(style, [lo[i-1], lo[i], hi[i], hi[i-1]])


def hipped(x, z, width, depth, eave, rise, crown=False):
    # Rolled hips, shallow overhanging eaves and longitudinal tile courses.
    box(x, eave-.255, z, width-.14, .32, depth-.14, IVORY)
    box(x, eave-.095, z, width, .12, depth, SLATE)
    box(x, eave-.025, z, width+.04, .063, depth+.04, '617075')
    a, b = width/2, depth/2
    length = max(a - b*.83, a*.17)
    for s in BOTH:
        start = (x+s*length, eave+rise, z)
        r = (x+s*a, eave, z+s*b)
        l = (x-s*a, eave, z+s*b)
        t = (x-s*length, eave+rise, z)
        edge = (x+s*a, eave, z-s*b)
        surface(ROOF, [l, r, start, t],
                [(-a/1.76,0), (a/1.76,0), (length/1.76,b/1.76), (-length/1.76,b/1.76)])
        surface(ROOF, [r, edge, start], [(-b/1.76,0), (b/1.76,0), (0,(a-length)/1.76)])
        for q in (r, edge):
            rod(q, start, .126, SLATE)
            box(q[0]-.068*s, eave+.11, q[2], .185, .31, .16, SLATE)
    rod((x-length-.16, eave+rise, z), (x+length+.16, eave+rise, z), .175, '42545a', 10)
    if crown:
        for h, k, r, t in [(0,.42,.43,.26),(.42,1.27,.18,.24),(1.25,1.72,.41,.31),(1.72,1.84,.3,.1)]:
            rod((x,eave+rise+h,z), (x,eave+rise+k,z), r, SLATE, 14, t)


def sash(f, x, y, w, h, cols=1, v=.015, sill=False, grating=False, cell=None):
    # Recessed dark metal windows; physical jambs are formed by wall strips.
    if cell is None:
        cell = rng.choice((0, 0, 0, 0, 1, 1, 2, 3))
    f.plate(x, y, v, w, h, GLASS, cell)
    f.plate(x, y + h*.291, v+.014, w, .061, IRON)
    for k in range(1, cols):
        f.plate(x + w*(k/cols-.5), y, v+.019, .056, h, IRON)
    if sill:
        f.block(x, y-h/2-.031, v+.108, w+.084, .070, .305, 'c0c5c2')
    if grating:
        for i in range(-5, 6):
            f.plate(x+i*w/12, y, v+.095, .029, h, (METAL, ZINC))
        f.plate(x, y-h*.18, v+.098, w, .049, (METAL, ZINC))


def condenser(f, x, y, v):
    # Small outdoor units, including grille, shadow gap and wall brackets.
    f.block(x, y, v+.20, .78, .492, .358, 'd4d8d4')
    f.plate(x+.24, y+.095, v+.386, .16, .063, '5d848d')
    rod(f.p(x-.114, y, v+.371), f.p(x-.114, y, v+.39), .202, '7c8788', 12)
    for i in range(-3, 4):
        f.plate(x-.114, y+.047*i, v+.396, (.202**2-(.047*i)**2)**.5*2, .021, 'bfc4be')
    for t in BOTH:
        f.block(x+t*.27, y-.284, v+.206, .033, .06, .396, (METAL, ZINC))


def grid(f, width, rows, bays, ww, wh, base, limit, recess=.2, detail=False, ac=False):
    """Wall with true window reveals, backed by an inset structural core."""
    pitch = width/bays
    for i in range(bays+1):
        edge = i in (0,bays)
        w = (pitch-ww) * (.5 if edge else 1)
        x = (i*pitch-width/2) * (1-w/width if edge else 1)
        f.block(x, (base+limit)/2, recess/2, w, limit-base, recess, TILE, 'pier')
    for j in range(len(rows)+1):
        lo = rows[j-1]+wh/2 if j else base
        hi = rows[j]-wh/2 if j < len(rows) else limit
        if hi > lo:
            for i in range(bays):
                x = pitch*(i-(bays-1)/2)
                f.block(x, (lo+hi)/2, recess/2, ww, hi-lo, recess, TILE, 'spandrel')
    for j, y in enumerate(rows):
        for i in range(bays):
            x = pitch*(i-(bays-1)/2)
            sash(f, x, y, ww+.01, wh+.01, 3 if ww>1.9 else 2,
                 sill=detail, grating=detail and not j)
            if ac and j > 0 and (i*5 + j*j + i*j) % 11 < 5:
                condenser(f, x+ww*.22, y-wh/2-.52, recess)
        if detail and j:
            f.block(0, y-wh/2-.99, recess+.014, width, .054, .08, CLAY)


def balustrade(f, width, base):
    for y, h in ((.135,.057), (.88,.076)):
        f.block(0, base+y, .08, width, h, .08, (METAL, IRON))
    n = round(width/.198)
    for i in range(n):
        x = (i-(n-1)/2)*width/n
        f.plate(x, base+.51, .079, .034, .74, '505b5c')


def gallery(f, width, bays, floor, top, deep):
    for i in range(bays):
        x = (i-(bays-1)/2)*width/bays
        sash(f, x, (floor+top)/2, width/bays-.73, top-floor-.49, 3, cell=0)
    for i in range(bays+1):
        x = (i-bays/2)*(width-.43)/bays
        f.block(x, (floor+top)/2, deep-.22, .43, top-floor, .45, TILE)
    f.block(0, floor-.12, deep*.51, width+.22, .24, deep+.53, STONE)
    f.block(0, floor-.205, deep+.31, width+.48, .188, .35, SLATE)
    f.block(0, floor-.44, deep+.155, width+.22, .29, .64, IVORY)
    balustrade(Frame(*f.p(0,0,deep-.11)[::2],f.nx,f.nz), width, floor)

# The centre screen has three large bays, each divided into three lights.
box(0, 14.82, 0, 21.24, 29.68, 24.02, TILE)
box(0, .272, 0, 21.64, .61, 24.57, STONE)
levels = [7.51 + i*2.8 for i in range(7)] + [28.04]
for s in BOTH:
    front = Frame(0, 12.01*s, 0, s)
    for t in BOTH:
        for x, w in ((7.45, 1.52), (9.90, 1.8)):
            front.block(x*t, 15.055, .121, w, 29.11, .242, TILE)
        for i, y in enumerate([2.64, 5.08] + levels):
            sash(front, 8.605*t, y, .952, 1.81, sill=True, cell=0)
        for i, (lo, hi) in enumerate(zip([.55, 3.54, 5.98]+[h+.90 for h in levels],
                                         [1.74,4.18]+[h-.90 for h in levels]+[29.61])):
            front.block(8.605*t, (lo+hi)/2, .12, .81, hi-lo, .24, TILE)
    for t in (-3,-1,1,3):
        front.block(t*2.148, 17.67, .297, .56, 24.02, .594, TILE)
        front.block(t*2.148, 17.67, .61, .385, 24.02, .04, IVORY)
    for i in range(-1, 2):
        mid = i*4.296
        for t in BOTH:
            front.block(mid+t*.676, 17.67, .144, .421, 24.02, .288, TILE)
        for j, y in enumerate(levels):
            # Keep each triplet on the same circuit at night.
            room = (0, 1, 0, 0, 2, 3, 0, 0)[(j * 3 + i + s) % 8]
            for col in (-1,0,1):
                sash(front, mid+col*1.37, y, .973, 2.065, cell=room)
        if s<0:
            sash(front, mid, 2.76, 2.69, 2.42, 3)
        for lo, hi in zip([5.64]+[h+1.025 for h in levels], [h-1.025 for h in levels]+[29.61]):
            front.block(mid, (lo+hi)/2, .104, 3.752, hi-lo, .208, TILE)
            front.block(mid, hi-.04, .135, 3.756, .083, .27, CLAY)
    side = Frame(s*10.62, 0, s, 0)
    # Side portions concealed by the reading rooms do not need lower windows.
    grid(side, 24.02, levels[5:], 8, 1.52, 1.97, 19.75, 29.64, .177)
    for i, y in enumerate([2.64, 5.08]+levels[:5]):
        for z in (8.24, 10.45):
            sash(side, -s*z, y, 1.24, 1.81, 2, sill=True)
    for t in BOTH:
        box(s*10.69, 14.98, t*11.86, .233, 29.12, .79, TILE)
box(0, 29.54, 0, 21.92, .28, 24.8, SOFFIT)
hipped(0, 0, 25.34, 28.015, 30.05, 1.7)

section = '02 Upper lantern'
box(0, 32.465, 0, 12.91, 4.63, 16.11, TILE)
for s in BOTH:
    front = Frame(0, s*8.055, 0, s)
    grid(front, 12.91, [32.97], 9, .886, 2.85, 30.715, 34.695, .235)
    for i in (-3,-1,1,3):
        front.block(i*2.102, 32.975, .207, .469, 3.477, .418, TILE)
    grid(Frame(6.455*s, 0, s, 0), 16.11, [33.01], 7, 1.264, 2.68, 31.05, 34.695)
hipped(0, 0, 16.82, 19.39, 35.1, 1.36, True)

# Original wing offsets from the registered footprint at (26.53, 82.32).
dx, dz = (26.53-28)*C-(82.32-82)*S, (26.53-28)*S+(82.32-82)*C
for s in BOTH:
    section = '03 West galleries' if s<0 else '04 East galleries'
    outer = dx+43.7*s
    start, end = 10.60*s, outer-s*7.644
    w, x = abs(end-start), (start+end)/2
    # The connecting blocks meet their end pavilions at a recessed joint.
    z = dz-2.2
    box(x, 8.11, z, w, 16.24, 15.4, TILE)
    box(x, .236, z, w+.12, .526, 15.89, STONE)
    box(x, 18.18, z-.575, w, 4.58, 14.245, TILE)
    grid(Frame(x, z+7.7), w, [1.97, 5.21, 8.45, 11.69, 14.93],
         7, 2.231, 1.96, .5, 16.198, detail=True, ac=True)
    grid(Frame(x, z-7.7, 0, -1), w, [1.97, 5.21, 8.45, 11.69, 14.93, 18.31],
         7, 2.06, 1.91, .5, 20.4)
    gallery(Frame(x, z+6.5475), w, 7, 16.73, 20.315, 1.436)
    for t in BOTH:
        box(x, 20.04, z+t*7.834, w, .54, .403, TILE)
    hipped(x, z, w+1.628, 18.67, 20.7, 1.42)
    section = '05 West pavilion' if s<0 else '06 East pavilion'
    z = dz-.4
    box(outer, 10.075, z, 15.31, 20.20, 20.1, TILE)
    box(outer, .234, z, 15.79, .526, 20.59, STONE)
    for t in BOTH:
        front = Frame(outer, z+10.05*t, 0, t)
        grid(front, 15.31, [1.97, 5.21, 8.45, 11.69, 14.93, 18.31],
             4, 2.146, 1.961, .5, 20.1, detail=t>0, ac=t>0)
        for k in (-1.5,-.5,.5,1.5):
            front.block(3.8275*k + 1.464, 10.24, .228, .243, 19.505, .123, TILE)
    grid(Frame(outer+s*7.655, z, s, 0), 20.1, [1.97, 5.21, 8.45, 11.69, 14.93, 18.31],
         5, 2.16, 1.96, .5, 20.1)
    for t in BOTH:
        for k in BOTH:
            box(outer+7.57*t, 10.17, z+10.021*k, .55, 19.72, .467, TILE)
    box(outer, 16.388, z, 16.96, .297, 21.83, IVORY)
    box(outer, 16.603, z, 17.048, .184, 22.04, SLATE)
    hipped(outer, z, 17.587, 22.19, 20.61, .94)
    box(outer, 22.027, z-.491, 14.524, 3.993, 17.407, TILE)
    gallery(Frame(outer, z+8.2125), 14.524, 4, 20.884, 24.041, 1.374)
    grid(Frame(outer, z-9.1945, 0,-1), 14.524, [22.47], 4, 2.113, 1.99, 20.822, 24.11)
    for t in BOTH:
        grid(Frame(outer+t*7.262, z-.491, t, 0), 17.407, [22.47],
             5, 1.976, 2.01, 20.82, 24.11)
    hipped(outer, z, 16.95, 21.217, 24.44, 1.416)

section = '07 Stone stairs and planting beds'
# Keep all seven risers behind the north edge of the main carriageway.
for i in range(7):
    high = .21+i*.15
    depth = .316 if i<6 else .352
    v = 16.75 - .316*i
    box(0, (high-.082)/2, v-depth/2-.025, 16.615, high-.082, depth+.05, '9a9d99')
    box(0, high-.041, v-depth/2, 16.615, .082, depth, 'c5c5bc' if i%2 else 'c0c1b9')
    box(0, high-.051, v+.003, 16.585, .024, .021, 'e4e5da')
    for j in range(-4,5):
        box(j*1.825, high+.003, v-.151, .012, .009, .301, STONE)
box(0,.549,13.238,16.6,1.09,2.657,STONE)
for k in range(-5,6):
    box(k*1.507,1.075,13.263,1.502,.07,2.551,'cdcec4' if k%2 else 'c6c7c1')
for s in BOTH:
    box(s*9.45,.657,14.52,2.3,1.331,4.56,TILE)
    box(s*9.45,1.347,14.52,2.351,.117,4.612,IVORY)
    box(s*9.45,1.414,14.52,2.068,.033,4.305,'4e473e')
    for j in range(-7,8):
        site.plate(s*9.45+j*.152,.725,16.806,.012,1.127,STONE)
    box(s*9.45,.163,16.82,2.348,.302,.098,CLAY)

section = '08 Entry doors and fluted piers'
entrance = Frame(0,12.054)
for j in (-1,0,1):
    centre = j*4.206
    entrance.block(centre,2.968,.05,3.34,3.71,.18,'303638')
    for col in (-1,0,1):
        x = centre + col*1.064
        entrance.plate(x, 2.557, .157, .994, 2.658, GLASS, 2)
        entrance.plate(x, 4.358, .157, .994, .773, GLASS, 2)
        entrance.block(x, 2.15, .178, 1.063, .132, .052, '25618b')
        entrance.block(x, 1.227, .18, 1.06, .161, .053, (METAL, ZINC))
        u = x + (-.378 if col==1 else .378)
        rod(entrance.p(u,1.941,.252), entrance.p(u,2.56,.252), .025, (METAL, GOLD))
        for h in (1.975, 2.525):
            entrance.block(u,h,.212,.043,.052,.099,(METAL,GOLD))
    for col in (-1.5,-.5,.5,1.5):
        entrance.block(centre+col*1.064,2.973,.162,.079,3.669,.093,(METAL,'5d534e'))
    entrance.block(centre,3.932,.162,3.3,.071,.1,(METAL,'5d534e'))
for j in (-3,-1,1,3):
    x = j*2.103
    entrance.block(x,3.24,.136,.79,4.25,.278,TILE)
    box(x,3.291,14.981,.593,4.395,.597,TILE)
    box(x,1.097,14.981,.662,.67,.664,'c7c6bd')
    box(x,.824,14.981,.717,.116,.714,'9a9d99')
    box(x,5.359,14.981,.68,.145,.66,CLAY)
    for k in range(-3,4):
        box(x+k*.081,3.335,15.283,.013,3.856,.012,'acaca6')
    for i in range(6):
        box(x,1.574+i*.601,15.293,.592,.022,.021,'8b8f8c')
for j in (-1,1):
    entrance.block(j*2.1,2.624,.306,.361,.786,.063,(METAL,'ad7947'))
    for i in range(4):
        entrance.plate(j*2.1,2.821-i*.108,.346,.209,.027,SLATE)

section = '09 Portal canopy and glazed tile cover'
box(0,5.507,13.898,15.406,.331,3.626,CLAY)
box(0,5.857,13.992,17.016,.487,4.517,TILE)
box(0,5.609,13.992,17.094,.084,4.564,IVORY)
box(0,5.312,14.987,13.227,.331,.581,TILE)
hipped(0,14.035,17.221,4.659,6.32,.596)
# Glazed drip rolls with darker end discs and a small round ornament.
for i in range(-38,39):
    x = i*.221
    rod((x,6.327,16.437),(x,6.899,14.231),.095,'4a5959',7)
    rod((x,6.319,16.396),(x,6.319,16.487),.104,'303e43',9)
    site.plate(x,6.319,16.491,.057,.057,'657678')
for i in (-1,1):
    x = i*5.537
    box(x,6.496,16.282,.403,.343,.319,SLATE)
    rod((x,6.59,16.39),(x,6.59,16.532),.187,'586468',11)
    rod((x,6.59,16.529),(x,6.59,16.55),.106,SLATE,9)
for i in range(-2,3):
    x = i*2.891
    box(x,5.336,13.996,.92,.055,.419,SLATE)
    box(x,5.308,13.996,.831,.03,.317,'f9ecc9')
# The right-to-left calligraphy is added in Three at (0,5.18,15.48).
box(0,5.18,15.338,3.283,1.172,.177,'2f1e19')
box(0,5.18,15.432,3.189,1.105,.019,(METAL,'805c38'))
box(0,5.18,15.45,3.131,1.042,.018,'36211b')

def make_mesh(name, mat, faces, collection):
    coords, indices, loops = [], [], {}
    for points, _, _ in faces:
        poly = []
        for p in points:
            if p not in loops:
                loops[p] = len(coords)
                coords.append(blender(p))
            poly.append(loops[p])
        indices.append(poly)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(coords, [], indices)
    mesh.materials.append(mat)
    mesh.update()
    if mat in (TILE, ROOF, GLASS):
        uvs = mesh.uv_layers.new(name='UVMap')
        for poly, (_, uv, _) in zip(mesh.polygons, faces):
            for idx, v in zip(poly.loop_indices, uv):
                uvs.data[idx].uv = v
    else:
        layer = mesh.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        colors = {}
        for poly, (_, _, tint) in zip(mesh.polygons, faces):
            if tint not in colors:
                colors[tint] = [k/255 for k in bytes.fromhex(tint)]+[1]
            for idx in poly.loop_indices:
                layer.data[idx].color_srgb = colors[tint]
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)


# Editable architectural groups in Blender. Batch by material only after saving.
for (name, mat), faces in groups.items():
    collection = bpy.data.collections.get(name)
    if not collection:
        collection = bpy.data.collections.new(name)
        scene.collection.children.link(collection)
    make_mesh(name+' - '+mat.name, mat, faces, collection)

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = 'MATERIAL'
            view.region_3d.view_location = blender((0, 16, 0))
            view.region_3d.view_distance = 121
            view.region_3d.view_rotation = Vector((-31, 109, -22)).to_track_quat('-Z', 'Y')

bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for mat in (TILE,ROOF,GLASS,TRIM,METAL):
    batch = [f for (_,m), faces in groups.items() if m == mat for f in faces]
    make_mesh(mat.name, mat, batch, scene.collection)
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_image_format='AUTO')
print('Library GLB', GLB.stat().st_size, 'bytes')
