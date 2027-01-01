"""Detailed architectural shell for Zhoushan Library and Student Centre.

Blender 5.1: blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/build_zhoushan_library.py
The twelve-bay brick elevation is based on the south approach in the UAD
photographs. The timber pavilion is an interpretation of Ningsi Pavilion.
https://www.uad.com.cn/case_detail/19.html
https://www.thepaper.cn/newsDetail_forward_18656595
Heights and joinery are visual estimates. All textures here are procedural.
The four playable wings, doors, stairs and pavilion foundations are supplied
by architecture.js, libraryBase.js and librarySteps.js at runtime.
"""
from collections import defaultdict
from math import atan2, cos, pi, sin, sqrt, tau
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import zlib

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RISE = 4.2
PAVILION_X = 4.30
FLOOR = 4.85
H = 7 * FLOOR + .48
SIDES = (-1, 1)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def tile(name, rgb):
    """Make a portable lossless tile without external texture paths."""
    def chunk(kind, block):
        return struct.pack('>I', len(block)) + kind + block + struct.pack('>I', zlib.crc32(kind + block))
    data = np.clip(rgb, 0, 255).astype('uint8')
    h, w, _ = data.shape
    header = struct.pack('>2I5B', w, h, 8, 2, 0, 0, 0)
    raw = b''.join(b'\0' + row.tobytes() for row in data)
    with TemporaryDirectory() as temp:
        path = Path(temp) / (name + '.png')
        path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
                         chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
        img = bpy.data.images.load(str(path))
        img.pack()
        img.filepath_raw = '//' + path.name
        return img


def noise_tile():
    # Staggered 240 mm stretcher bond, sanded arrises and recessed lime mortar.
    rng = np.random.default_rng(1897)
    n = 512
    y, x = np.mgrid[:n, :n] + .5
    row = (y // 16).astype(int)
    x = (x + 32 * (row % 2)) % n
    col = (x // 64).astype(int)
    grain = rng.normal(0, 1, (n, n))
    s, t = x % 64, y % 16
    mask = np.minimum(np.minimum(s, 64 - s), np.minimum(t, 16 - t)) + grain * .15
    fired = rng.uniform(-12, 11, (32, 8))[row, col]
    tone = np.clip((mask - .76) / 1.3, 0, 1)
    clay = [166, 84, 65] + (fired + 4.5 * grain)[:, :, None]
    mortar = [154, 124, 108] + (4 * grain)[:, :, None]
    albedo = mortar + (clay - mortar) * tone[:, :, None]
    albedo += np.where((t > 1.2) & (t < 2.2), 8, 0)[:, :, None]
    dy, dx = np.gradient(tone * .68 + grain * .017)
    normal = np.stack([-dx, dy, np.ones_like(dx)], axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return tile('LibraryFiredClay', albedo), tile('LibraryMortarDepth', 127.5 * (1 + normal))


def veined_stone():
    rng = np.random.default_rng(621)
    y, x = np.mgrid[:256, :256]
    warp = np.sin(tau * x / 128) * .42 + np.cos(tau * y / 32) * .3
    veins = np.cos(tau * y / 64 + warp + x * tau / 256) ** 22
    grain = rng.normal(0, 5, y.shape) + 9 * veins
    grain -= 35 * (rng.uniform(size=y.shape) < .011)
    return tile('LibraryBushHammeredStone', [196, 183, 166] + grain[:, :, None])


def material(name, color, rough=.7, metal=0, texture=None, bump=None, scale=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*(pow(i / 255, 2.2) for i in bytes.fromhex(color)), 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if texture:
        mat['metres_per_tile'] = scale
        diffuse = mat.node_tree.nodes.new('ShaderNodeTexImage')
        diffuse.location = (-430, 285)
        diffuse.image = texture
        mat.node_tree.links.new(diffuse.outputs['Color'], shader.inputs['Base Color'])
    if bump:
        bump.colorspace_settings.name = 'Non-Color'
        image = mat.node_tree.nodes.new('ShaderNodeTexImage')
        image.location = (-680, -70)
        image.image = bump
        normal = mat.node_tree.nodes.new('ShaderNodeNormalMap')
        normal.location = (-385, -40)
        mat.node_tree.links.new(image.outputs['Color'], normal.inputs['Color'])
        mat.node_tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
    return mat


clay, bump = noise_tile()
BRICK = material('Library · terracotta', 'ffffff', .9, 0, clay, bump, 2.0)
STONE = material('Library · limestone', 'ffffff', .77, 0, veined_stone(), scale=1.28)
GRANITE = material('Library · flamed granite', '806f63', .88)
PALE = material('Library · chamfered nosing', 'd4cbbc')
REVEAL = material('Library · fired reveal', '8c4d40')
JOINT = material('Library · control joint', '573c36')
METAL = material('Library · anodised bronze', '403c3c', .41, .48)
BRASS = material('Library · brass', 'cba16c', .33, .43)
COPPER = material('Library · rainwater system', '765443', .42, .4)
CEDAR = material('Library · oiled cypress', '8e4e2b', .68)
OAK = material('Library · timber lintels', '643629', .7)
TEAK = material('Library · joinery', 'b07649', .66)
SLATE = material('Library · under tile', '2c343c', .81)
TILE = material('Library · grey barrel tile', '515761', .48)
RIDGE = material('Library · ceramic crest', '3a4350', .44)
LAMP = material('WarmLibrary · light diffuser', 'ffe8bb', .32)
GLASS = material('GlassLibrary · clerestory', '617b88', .23, .18)
GLAZE = material('Library · glazed crest', '355b64', .34)
SHADE = material('Court · deep foliage', '294b2b', .94)
LEAVES = [material('Court · leaf ' + color, color, .78)
          for color in ('42703c','699443','98af57')]
PETALS = [material('Court · blossom ' + color, color, .7)
          for color in ('dc637b','fff1cb')]
for plant_mat in LEAVES + PETALS:
    plant_mat.use_backface_culling = False

# Coordinates below match the game's X, height and south-positive Z axes.
# Batch by architectural assembly and physical material, not by individual part.
groups = defaultdict(lambda: defaultdict(lambda: ([], [])))


def frame(name, x=0, z=0, rot=0, base=RISE):
    global assembly, point
    assembly = name
    c, s = cos(rot), sin(rot)
    def transform(u, y, v):
        return (x + c*u + s*v, -z + s*u - c*v, base + y)
    point = transform


def shape(mat, coords, faces):
    verts, polys = groups[assembly][mat]
    n = len(verts)
    verts.extend(point(*p) for p in coords)
    polys.extend(tuple(n + i for i in face) for face in faces)


BOX = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 4, 7, 3), (5, 1, 2, 6),
       (3, 7, 6, 2), (0, 1, 5, 4)]


def box(mat, x, y, z, w, h, d, faces=BOX):
    a, b = x - w/2, x + w/2
    c, e = y - h/2, y + h/2
    pts = [(i, j, k) for k in (z - d/2, z + d/2) for i, j in ((a,c), (b,c), (b,e), (a,e))]
    shape(mat, pts, faces)


def screen(mat, left, right, low, high, v):
    shape(mat, [(left,low,v), (right,low,v), (right,high,v), (left,high,v)], [(0,1,2,3)])


def tube(mat, start, end, r, sides=8, top=None, cap=False):
    a, b = Vector(start), Vector(end)
    axis = (b - a).normalized()
    right = axis.orthogonal().normalized()
    up = axis.cross(right)
    pts = [p + rad*(right*cos(j*tau/sides) + up*sin(j*tau/sides))
           for p, rad in ((a,r), (b,r if top is None else top)) for j in range(sides)]
    faces = [(i, (i+1)%sides, (i+1)%sides+sides, i+sides) for i in range(sides)]
    if cap:
        faces.extend((tuple(reversed(range(sides))), tuple(range(sides, 2*sides))))
    shape(mat, pts, faces)


def rainscreen(width, entrance, outer, end=False, east_portal=None):
    # The frame sits 65 mm clear of the original brick piers. The cap and
    # cheeks run back into the opening and leave all 7 rows of glass in place.
    n = round((width - 9) / 4.67)
    pitch = (width - 9) / n
    opening = pitch * .683
    half = width/2 + (1.275 if end else 0)
    face = 1.26 if outer else 1.213
    head = H + (3.12 if outer else .84)
    for j in range(7):
        y = j * FLOOR
        low, high = (y+.76 if j else .04), y + 4.155
        prev = -half
        for i in range(n):
            u = pitch * (i - (n-1)/2)
            a, b = u-opening/2, u+opening/2
            # The east stair and its courtyard exit replace two ground-floor
            # window bays. Remove their sills and returns as well as the pier.
            if not j and east_portal and a < east_portal[1] and b > east_portal[0]:
                if prev < east_portal[0]:
                    screen(BRICK, prev, east_portal[0], low, high, face)
                prev = east_portal[1]
                continue
            if j == 0 and entrance and abs(u) < 12.15:
                if u < -9:
                    screen(BRICK, prev, -13, low, high, face)
                    prev = 13
                continue
            screen(BRICK, prev, a, low, high, face)
            prev = b
            # Cut brickwork returns down to the powder coated window trim.
            near = .39 if not j else .24
            for side in SIDES:
                edge = u+side*opening/2
                box(REVEAL, edge+side*.029, (low+high)/2, (near+face)/2,
                    .058, high-low, face-near, (BOX[2 if side == 1 else 3],))
            box(JOINT, u, high+.024, (near+face)/2, opening, .048, face-near, (BOX[5],))
            box(COPPER, u, low+.012, (near+face)/2, opening-.012, .026,
                face-near+.042, (BOX[4],BOX[1]))
            if outer:
                box(METAL, u, high-.061, near+.113, opening-.05, .118, .234, (BOX[1],BOX[5]))
                box(METAL, u, low-.026, face+.011, opening+.054, .063, .061, (BOX[1],BOX[5]))
            if (i*7 + j*3) % 8 == 2 and outer and j:
                # A row of partially opened bottom-hung vents, on selected bays.
                floor = y + 1.178
                x = u + pitch * .079
                ww = pitch * .131
                shape(GLASS, [(x+s*ww/2,floor+t*.632,near+.117+t*.156)
                              for s,t in ((-1,0),(1,0),(1,1),(-1,1))], [(0,1,2,3),(0,3,2,1)])
                box(METAL, x, floor+.637, near+.271, ww+.057, .047, .055)
                for side in SIDES:
                    xx = x+side*ww/2
                    tube(METAL, (xx,floor,near+.117), (xx,floor+.653,near+.273), .022, 4)
        screen(BRICK, prev, half, low, high, face)
        screen(BRICK, -half, half, high, y + FLOOR + .76 if j != 6 else head, face)
    if east_portal:
        left, right = east_portal
        for s, edge in zip(SIDES, (left, right)):
            box(REVEAL, edge+s*.043, 2.073, face*.5, .086, 4.146, face+.023)
            box(BRASS, edge+s*.028, 2.073, face+.025, .056, 4.146, .073)
        box(METAL, (left+right)/2, 4.088, face*.5, right-left, .134, face+.036)
        box(LAMP, (left+right)/2, 4.016, face*.74, right-left-.48, .019, .071)
    if not outer:
        return
    # The outer brick leaf is cantilevered beyond the podium. Close its
    # underside, leaving the entire portico clear between the entry jambs.
    spans = ((-half, -11.33), (11.33, half)) if entrance else ((-half, half),)
    if east_portal:
        left, right = east_portal
        spans = ((-half, left), (right, half))
        # Recess the sill under the playable landing instead of leaving a lip.
        box(STONE, (left+right)/2, -.099, .625, right-left, .114, 1.36)
    for l, r in spans:
        box(STONE, (l+r)/2, -.063, .625, r-l, .186, 1.36)
        box(COPPER, (l+r)/2, -.183, 1.222, r-l, .057, .133)
    # Keep the upper corners square, as in the view from the gate.
    if not end:
        box(BRICK, 0, H+1.51, .36, width+.01, 3.18, 1.2, (BOX[0],))
    for y, h, t, m in ((head-.15,.045,.08,JOINT), (head,.11,.14,COPPER), (head+.069,.046,.19,METAL)):
        box(m, 0, y, .4+t/2, 2*half+.04, h, 1.75+t)
    for s in SIDES:
        xx = s*(width/2 - .82)
        screen(JOINT, xx-.019, xx+.019, .045, head-.205, face+.007)


def end_face(side):
    frame('01 · Perimeter brickwork', 0, side*34, 0 if side == 1 else pi)
    rainscreen(65, True, True, end=True)
    # Cap the perimeter from the roof side.
    box(BRICK, 0, H+1.51, .1, 67.32, 3.18, 1.2, (BOX[0],))
    for s in SIDES:
        box(REVEAL, s*13.044, 2.085, .53, .094, 4.138, 1.46)
        box(STONE, s*11.787, 2.07, .24, 2.41, 4.14, .43)
        for j in range(9):
            box(GRANITE, s*11.787, .24+j*.44, .466, 2.36, .016, .028, (BOX[1],))
    frame('01 · Perimeter brickwork', 0, 14 if side == 1 else -16, pi if side == 1 else 0)
    rainscreen(65, True, False)
    frame('02 · Copper and cedar porticos', 0, side*34, 0 if side == 1 else pi)
    canopy()
    frame('02 · Copper and cedar porticos', 0, 14 if side == 1 else -16, pi if side == 1 else 0)
    canopy()


def side_face(side):
    angle = side*pi/2
    # Both frames are centred at world Z = -1. Their horizontal axes point
    # in opposite directions, with a common opening at world Z = 0..9 m.
    east = side == 1
    for pos, width, x in ((24,20,32.5),(-1,29.9,32),(-25,18,32.5)):
        frame('01 · Perimeter brickwork', x*side, pos, angle)
        rainscreen(width, False, True, east_portal=(-10, -1) if east and pos == -1 else None)
        for s in SIDES:
            # Overlapping original end pilasters require a deeper return at
            # the side wing expansion joints.
            if s*side == (-1 if pos > 0 else 1) and pos != -1:
                box(BRICK, s*(width/2+.638), 18.77, 1.09, 1.275, 37.512, .34)
            elif pos == -1:
                box(BRICK, s*(width/2-.50), 18.766, 1.462, 1.18, 37.51, .606)
                box(METAL, s*(width/2-.98), 18.75, 1.81, .14, 37.46, .12)
        for u in (-width*.5+2.3, width*.5-2.3):
            tube(COPPER, (u,-.317,1.435), (u,H+2.6,1.435), .102, 10, cap=True)
            # Recess the lower section against the existing stone plinth.
            offset = .63 if pos == -1 else .13
            tube(COPPER, (u,-.317,1.435), (u,-.94,offset), .111, 10)
            tube(COPPER, (u,-.919,offset), (u,-4.19,offset), .111, 10, cap=True)
            box(METAL, u, H+2.4, 1.42, .42, .53, .42)
            for j in range(8):
                box(METAL, u, 1.3+j*4.85, 1.4, .265, .06, .30)
    frame('01 · Perimeter brickwork', 16*side, -1, -angle)
    rainscreen(29.9, False, False, east_portal=(1, 10) if east else None)


def canopy():
    # Leave the existing text and the sliding glass doors fully visible.
    box(COPPER, 0, 5.198, 3.936, 19.3, .24, .206)
    box(BRASS, 0, 5.283, 4.056, 19.39, .037, .075)
    box(METAL, 0, 5.112, 4.058, 19.39, .05, .061)
    box(LAMP, 0, 4.048, 3.761, 18.52, .032, .045)
    for s in SIDES:
        x = s*8.82
        for side in SIDES:
            box(COPPER, x+side*.249, 2.158, 3.295, .044, 2.98, .07)
        for y in (3.56, 3.675, .714):
            box(BRASS, x, y, 3, .663, .062, .662)
        box(LAMP, x, 2.452, 3.4, .16, .50, .012)
        box(COPPER, s*9.327, 4.561, 1.905, .074, .973, 3.79)
        box(BRASS, s*9.374, 4.575, 1.905, .03, .68, 3.75)
        for j in range(8):
            box(METAL, s*9.4, 4.573, .34+j*.451, .041, .70, .052)
    # The underside reads from the plaza and from the portico's deep shade.
    for j in range(21):
        box(CEDAR if j%4 else TEAK, 0, 3.982, .273+j*.166, 18.08, .049, .131, (BOX[1],BOX[5],BOX[0]))
    for j in range(-3,4):
        x = j * 2.325
        box(METAL, x, 3.912, 2.08, .432, .086, .432)
        box(BRASS, x, 3.86, 2.08, .361, .042, .361)
        box(LAMP, x, 3.83, 2.08, .309, .03, .309)
    for s in SIDES:
        # Beaded bronze crease and stone joints hug the projecting pier.
        for k in range(6):
            box(METAL, 7.5*s, 4.036, .42 + k*.5, .036, .092, .081)


def podium(side):
    frame('03 · Granite steps', 0, 0, 0 if side == 1 else pi, 0)
    landing = (RISE + .023)/2
    # Slotted stainless drains at both ends. Two narrow inlaid lines replace
    # centre handrails so the game retains its full twenty metre clear flight.
    for y, z in ((RISE, 39.03), (landing, 46.19), (landing, 44.391)):
        box(METAL, 0, y+.0038, z, 20.35, .005, .112, (BOX[4],))
        for i in (-1, 0, 1):
            box(GRANITE, 0, y+.008, z + i*.034, 20.36, .005, .015, (BOX[4],))
        for j in range(-12, 13):
            box(BRASS, .815*j, y+.012, z, .014, .005, .112, (BOX[4],))
    for s in SIDES:
        x = s*10.84
        # Shaped stone cheek walls follow the same two flights and landings
        # as librarySteps.js. No geometry is added to the walking path.
        def profile(z):
            flight = max(0, min(1, (z-39.2)/5.04)) + max(0, min(1, (z-46.36)/5.04))
            return RISE - flight*(RISE-.023)/2 + .229

        for a, b, n in ((34.18,39.2,4), (39.2,44.24,4), (44.24,46.36,2), (46.36,50.613,4)):
            for i in range(n):
                start = a + (b-a)*i/n + .012
                end = a + (b-a)*(i+1)/n - .012
                z = (start+end)/2
                h = min(profile(start), profile(end))
                # Fill with equal-height courses and a sloped closing course.
                for j in range(max(1, int(h/.571))):
                    bottom = .571*j + .014
                    top = bottom + .553 if j < int(h/.571)-1 else 10
                    strip = [(s*11.408, y, z1) for z1,y in (
                        (start,bottom), (start,min(profile(start), top)),
                        (end,min(profile(end), top)), (end,bottom))]
                    shape(STONE, strip, [(0,1,2,3) if s == 1 else (0,3,2,1)])
                box(GRANITE, s*11.379, .144, z, .092, .278, end-start+.018)
        # Terminating pier: recessed amber lens and two bronze grilles.
        box(LAMP, x, 1.173, 51.414, .983, .098, .032)
        for k in range(-3,4):
            box(BRASS, x+.129*k, 1.176, 51.435, .018, .113, .018)
        for i in range(4):
            box(GRANITE, x, .239+i*.23, 51.437, 1.042, .012, .019)
        for j in range(2):
            for i in range(14):
                h = RISE-(i+j*14)*((RISE-.023)/28)
                z = 39.2+j*7.16+i*.36
                box(BRASS, 8.02*s, h+.0054, z+.132, .052, .004, .248, (BOX[4],))
                if i%3 == 1:
                    box(METAL, x-s*.555, h+.092, z+.177, .048, .171, .184)
                    box(LAMP, x-s*.583, h+.094, z+.177, .016, .108, .126)
        for k in range(2):
            y = RISE if k == 0 else landing
            z = 38.55 if k == 0 else 45.22
            # Tactile warning dots at the accessible margins.
            for i in range(15):
                for j in range(3):
                    tube(BRASS, (s*(8.45+.095*i), y+.001, z+j*.095),
                         (s*(8.45+.095*i), y+.013, z+j*.095), .032, 8, .027, cap=True)
    if side == 1:
        # Lower secondary entrance to Zhihai lies under the west half.
        box(COPPER, -21.8, 4.121, 37.465, 21.52, .077, .092)
        for s in SIDES:
            box(LAMP, -21.8+s*7.61, 3.634, 37.376, 5.798, .041, .029)
            for j in range(6):
                box(BRASS, -21.8+s*(4.74+j*1.08), 3.84, 37.361, .035, .302, .059)
            for u in (5.16,9.86):
                for v in (-1,1):
                    box(METAL, -21.8+s*u+v*.105, 2.39, 36.906, .037, .672, .088)
                box(LAMP, -21.8+s*u, 2.39, 36.94, .146, .578, .048)
        for j in range(5):
            u = 13.62+j*4.08
            box(BRASS,u, 3.29, 34.32, 3.276, .047, .11)
            box(METAL,u, 2.813, 34.33, 3.27, .053, .082)
    else:
        for s in SIDES:
            for i in range(3,8):
                box(STONE, s*(i*4.4-2.2), 2.1, 34.062, 3.96, 3.22, .13)


def radial(r, y, a):
    return Vector((r*sin(a), y, r*cos(a)))


def roof_patch(theta):
    da = pi/4
    def profile(t, u):
        radius = 5.64*(1-t)+.2*t
        # Upturned ceramic hips rise above a subtly concave tiled surface.
        height = 3.99 + 1.8*t + 1.48*t*t + .34*(1-t)**3*(2*u-1)**4
        return radial(radius, height, theta).lerp(radial(radius, height, theta+da), u)
    def roof_grid(mat, nx, ny, pos):
        shape(mat, [pos(j/ny, i/nx) for j in range(ny+1) for i in range(nx+1)],
              [(a,a+1,a+2+nx,a+1+nx) for j in range(ny) for i in range(nx) for a in [j*(nx+1)+i]])
    roof_grid(SLATE, 16, 8, profile)
    # Half-round cover tiles taper and follow the raked surface.
    count = 15
    for k in range(1,count):
        def tile_row(t, u):
            center = profile(t, k/count)
            radius = .076*(1-.83*t)
            across = radial(radius*cos(u*pi), 0, theta+da/2+pi/2)
            return center - across + Vector((0, radius*sin(u*pi)+.007, 0))
        roof_grid(TILE,4,7,tile_row)
        end = profile(0, k/count)
        tube(TILE, end - radial(.038,0,theta+da/2), end+radial(.037,0,theta+da/2), .075, 10, cap=True)
    for k in range(8):
        a, b = profile(k/8,0), profile((k+1)/8,0)
        tube(RIDGE, a, b, .139, 10, cap=True)
    a = profile(0,0)
    tube(RIDGE, a, a+radial(.37,.177,theta), .16, 10, .087, cap=True)
    tube(RIDGE, a+radial(.32,.116,theta), a+radial(.46,.39,theta), .096, 10, .043, cap=True)
    # Exposed purlins and a curved fascia below the eaves.
    for k in range(16):
        a, b = profile(0,k/16), profile(0, (k+1)/16)
        delta = Vector((0, -.17, 0))
        shape(OAK, [a,b,b+delta,a+delta], [(0,3,2,1),(0,1,2,3)])
        tube(TEAK, a+delta,b+delta, .045,6)
        if not k%2:
            tube(CEDAR, profile(0,k/16)+delta, profile(.38,k/16)+Vector((0,-1.148,0)), .088, 6, cap=True)
    # Eave return above the timber ceiling.
    for k in range(8):
        q, r = k/8, (k+1)/8
        down = Vector((0,-.166,0))
        shape(OAK,[profile(0,q)+down,profile(0,r)+down,
                   radial(5.25,3.65,theta).lerp(radial(5.25,3.65,theta+da),r),
                   radial(5.25,3.65,theta).lerp(radial(5.25,3.65,theta+da),q)],[(0,3,2,1)])


def pavilion():
    # Centre, octagonal setting out and eight post axes follow libraryBase.js.
    for j in range(8):
        a = j*tau/8
        frame('04 · Ningsi timber pavilion', PAVILION_X,-5)
        roof_patch(a)
        tube(OAK, radial(3.6, 3.05, a), radial(3.6,3.05,a+pi/4), .157,8)
        tube(TEAK, radial(3.6, 3.27, a), radial(3.6,3.27,a+pi/4), .099,8)
        for r,y in ((6.045,.122),(5.698,.243),(5.343,.364)):
            # Bright granite edging, following the existing three risers.
            tube(PALE, radial(r,y-.026,a),radial(r,y-.026,a+pi/4),.031,6)
        frame('04 · Ningsi timber pavilion', PAVILION_X,-5, a)
        for y,h,r,m in ((.46,.19,.308,STONE),(.59,.101,.27,GRANITE),(.686,.114,.227,PALE),
                        (.785,.071,.201,BRASS),(2.807,.066,.182,BRASS),(2.91,.132,.206,CEDAR)):
            tube(m, (0,y-h/2,3.6),(0,y+h/2,3.6),r,16,cap=True)
        # The existing tapered posts remain as the structural core.
        tube(CEDAR, (0,.657,3.6), (0,3,3.6), .196, 16, .176)
        for k in range(3):
            y = 3.045+k*.178
            box(OAK if k == 1 else CEDAR, 0,y,3.63+k*.179, .34+.238*k,.149,.37+.108*k)
            box(TEAK,0,y+.093,3.64+k*.211,.217,.094,.617+.161*k)
            for s in SIDES:
                box(CEDAR,s*(.148+k*.114),y+.082,3.694+k*.17,.146,.176,.303)
        tube(CEDAR,(0,3.323,3.52),(0,3.994,5.47),.148,8)
        # Mortised fretwork and a suspended lantern under each hip.
        for s in SIDES:
            tube(CEDAR,(s*.096,2.545,3.579),(s*.729,3.034,3.302),.066,6)
            tube(TEAK,(s*.308,2.756,3.48),(s*.308,3.08,3.48),.041,6)
        tube(METAL,(0,3.187,4.18),(0,3.635,4.18),.019,6)
        for y,r,h,m in ((3.115,.182,.074,METAL),(2.932,.138,.3,LAMP),(2.76,.165,.05,BRASS)):
            tube(m,(0,y-h/2,4.18),(0,y+h/2,4.18),r,8,cap=True)
        for s in SIDES:
            box(OAK,s*.115,2.923,4.262,.021,.327,.022)
    frame('04 · Ningsi timber pavilion',PAVILION_X,-5)
    for y,h,r,q,m in ((3.603,.096,5.288,5.288,OAK),(3.512,.105,3.611,3.611,CEDAR),
                      (3.449,.08,1.712,1.943,TEAK),(3.386,.061,1.533,1.533,GLAZE),
                      (3.324,.09,.401,.519,BRASS),(7.28,.136,.401,.32,RIDGE),
                      (7.448,.239,.146,.132,BRASS),(7.628,.21,.209,.269,TILE),
                      (7.831,.197,.27,.112,RIDGE),(8.076,.308,.11,.02,BRASS)):
        tube(m,(0,y-h/2,0),(0,y+h/2,0),r,8 if y < 5 else 16,q,cap=True)
    for i in range(24):
        a = i*tau/24
        tube(TEAK,radial(.329,3.316,a),radial(1.481,3.353,a),.039,5)
        tube(OAK,radial(1.614,3.429,a),radial(3.286,3.437,a),.067,5)


def court():
    frame('05 · Court paving',PAVILION_X,-5)
    for j in range(48):
        a, b = tau*j/48, tau*(j+1)/48
        for ring, w, mat in ((6.52,.068,BRASS),(6.64,.459,GRANITE),(7.23,.063,BRASS)):
            shape(mat, [radial(r,.011,t) for r,t in ((ring,a),(ring+w,a),(ring+w,b),(ring,b))],[(0,1,2,3)])
    for i in range(-6,7):
        box(GRANITE, i*2.08-PAVILION_X,.004,4, .018,.006,26, (BOX[4],))
        box(GRANITE, -PAVILION_X,.004,i*2.03+4, 27,.006,.018, (BOX[4],))


def planter(side, end):
    # 1.84 × 4.10 m including the seat. The long axis runs north–south,
    # with the seat on the inner edge, clear of the pavilion and both doors.
    frame('05 · Court paving', side*12.4, end*8, 0 if side > 0 else pi)
    rng = np.random.default_rng(2105 + 7*side + end)
    box(GRANITE,.26,.236,0,1.22,.468,4.018)
    box(JOINT,.26,.486,0,1.21,.05,4.012)
    for s in SIDES:
        for i in range(4):
            z = (i-1.5)*1.025
            box(STONE,.26+.59*s,.288,z,.095,.339,1.011)
            box(PALE,.26+.588*s,.513,z,.144,.088,1.021)
        box(STONE,.26,.288,2.003*s,1.155,.339,.079)
        box(PALE,.26,.513,1.978*s,1.027,.088,.144)
    # Teak battens, dark powder-coated brackets and recessed anchor bolts.
    for i in range(5):
        x = -.872+.105*i
        box(TEAK if i%2 else CEDAR,x,.418,0,.096,.084,3.976)
        for z in (-1.729,0,1.729):
            tube(METAL,(x,.457,z),(x,.464,z),.012,6,cap=True)
    for z in (-1.729,0,1.729):
        box(METAL,-.61,.34,z,.546,.08,.087)
        box(METAL,-.782,.161,z,.067,.306,.078)
        box(GRANITE,-.782,.037,z,.177,.074,.156)
        tube(METAL,(-.766,.105,z),(-.481,.322,z),.026,6)

    # Dense clipped evergreen crowns with individual folded leaves. Every
    # shrub has a slightly different outline, leaf pitch and colour mix.
    for j in range(7):
        cx = .34 + rng.uniform(-.061,.061)
        cz = .525*(j-3)
        r = rng.uniform(.297,.367)
        h = rng.uniform(.343,.493) + (.169 if j in (1,4) else 0)
        def surface(a,t):
            return Vector((cx+r*cos(a)*cos(t),.537+h*sin(t),cz+r*sin(a)*cos(t)))
        rings = [surface(i*tau/12,k*.455) for k in range(4) for i in range(12)]
        faces = [(k*12+i,k*12+i+12,k*12+(i+1)%12+12,k*12+(i+1)%12)
                 for k in range(3) for i in range(12)]
        shape(SHADE,rings,faces+[tuple(range(47,35,-1))])
        for k in range(121):
            a = 2.4*k
            t = np.arcsin((k+rng.random())/121)
            p = surface(a,t)
            b = a+rng.uniform(-.85,.85)
            v = radial(rng.uniform(.061,.127)*cos(t),rng.uniform(.018,.098)+.047*sin(t),b)
            w = radial(rng.uniform(.034,.064),.009,b+pi/2)
            # A bent midrib catches sunlight from either side of the court.
            mid = p + .52*v
            shape(LEAVES[int(rng.choice(3,p=[.52,.34,.14]))],
                  [p-.21*v,mid-w,mid+Vector((0,.026,0)),mid+w,p+v],
                  [(0,1,2),(0,2,3),(1,4,2),(2,4,3)])
    # Cascading flowering border on the side facing the seating.
    for j in range(28):
        x = -.125+rng.uniform(-.072,.055)
        z = .13*(j-13.5)
        height = rng.uniform(.752,.918)
        for k in range(8):
            a = k*tau/8 + j*.42
            tip = radial(.131,height-.07,a)
            base = Vector((x,.505,z))
            p = Vector((x,0,z)) + tip
            cross = radial(.039,0,a+pi/2)
            mid = base.lerp(p,.51)
            shape(LEAVES[1+k%2],[base,mid-cross,p,mid+cross],[(0,1,2,3)])
        flower = Vector((x,height,z))
        tube(SHADE,(x,.548,z),flower,.009,5)
        for k in range(5):
            a = k*tau/5 + j
            span = radial(.029,0,a+pi/2)
            c = flower+radial(.041,.023,a)
            shape(PETALS[(j//3+end*side)%2],
                  [flower,c-span,flower+radial(.071,.014,a),c+span],[(0,1,2,3)])
        tube(BRASS,flower,flower+Vector((0,.025,0)),.014,6,.017,cap=True)


def plant_room(x,z,yaw):
    frame('06 · Roof services', x,z,yaw,RISE+H)
    # Match the existing stair headhouse. Protect intake with slatted covers.
    box(STONE,0,2.544,0,5.31,.129,6.28)
    box(METAL,0,2.622,0,5.47,.055,6.39)
    for s in SIDES:
        box(GRANITE,1.197*s,1.47,3.021,2.231,1.821,.124)
        for k in range(14):
            box(METAL,1.197*s,.714+.111*k,3.131,2.025,.06,.113)
    for i in range(3):
        xx = -5.02
        zz = -1.87+i*1.859
        box(GRANITE,xx,.536,zz,1.135,.289,1.301)
        box(PALE,xx,1.14,zz,1.281,.988,1.476)
        tube(METAL,(xx,1.63,zz),(xx,1.697,zz),.523,16,cap=True)
        for j in range(-4,5):
            box(STONE,xx+.102*j,1.708,zz,.03,.025,2*sqrt(.276-(j*.102)**2))
        tube(COPPER,(xx+.543,.89,zz),(0,.89,zz),.063)
        for s in SIDES:
            box(METAL,xx+.631*s,1.12,zz,.068,.793,1.224)


def roof_deck():
    frame('06 · Roof services')
    # Separation strips and the inner lightwell flashing sit over the four
    # flat slabs. Retain the original central sky opening and maintenance core.
    for x,z,w,d in ((0,24,64.3,19.29),(0,-25,64.3,17.29),(-24,-1,15.29,29.28),(24,-1,15.29,29.28)):
        box(STONE, x,H+.416,z,w,.045,d,(BOX[4],))
        for sx in range(1, int(w/3)):
            box(GRANITE, x + w*(sx/int(w/3)-.5),H+.441,z,.04,.009,d,(BOX[4],))
        for sz in range(1, int(d/3)):
            box(GRANITE, x,H+.442,z+d*(sz/int(d/3)-.5),w,.013,.04,(BOX[4],))
    for s in SIDES:
        for x,z,w,d in ((s*15.41,-1,1.444,28.93),(0,s*15-1,32.28,1.416)):
            box(COPPER,x,H+.876,z,w,.082,d)
            box(METAL,x,H+.949,z,w+.12,.065,d+.12)


def assemble():
    for name, mats in groups.items():
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        for mat, (verts, faces) in mats.items():
            mesh = bpy.data.meshes.new(mat.name)
            mesh.from_pydata(verts, [], faces)
            mesh.materials.append(mat)
            mesh.update()
            if scale := mat.get('metres_per_tile'):
                uv = mesh.uv_layers.new(name='Metre projection')
                for polygon in mesh.polygons:
                    up = max(range(3), key=lambda axis: abs(polygon.normal[axis]))
                    for i in polygon.loop_indices:
                        x,y,z = mesh.vertices[mesh.loops[i].vertex_index].co
                        uv.data[i].uv = ((y if up == 0 else x)/scale, (y if up == 2 else z)/scale)
            obj = bpy.data.objects.new(name[:2] + ' ' + mat.name, mesh)
            group.objects.link(obj)


for s in SIDES:
    end_face(s)
    side_face(s)
    podium(s)
    for end in SIDES:
        planter(s,end)
pavilion()
court()
roof_deck()
for x,z,yaw in ((15.6,24,0),(-15.6,-25,pi),(27.84,-1,0),(-20.16,-1,0)):
    plant_room(x,z,yaw)
assemble()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'models/ZhoushanLibrary.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/zhoushan-library.glb'),
                          export_format='GLB', export_yup=True, export_cameras=False,
                          export_lights=False, export_animations=False, export_extras=False)
