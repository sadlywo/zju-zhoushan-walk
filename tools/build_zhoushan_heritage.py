"""Zhejiang Zhoushan campus heritage details in game world coordinates.

    blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/build_zhoushan_heritage.py

These additive meshes fit the existing playable Qizhen lighthouse, sculpted
stone, and Dinghai site, including the opening for the sliding museum door.
The tiled limewashed house follows the description in Zhejiang Online,
https://zjnews.zjol.com.cn/dsxx/sgd/202105/t20210501_22470567.shtml
Ornament, fittings and dimensions are interpretations for the game.
"""
from collections import defaultdict
from math import cos, pi, sin, tau
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import zlib

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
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


# Coordinates below match the game's X, height and south-positive Z axes.
# Batch by architectural assembly and physical material, not by individual part.
groups = defaultdict(lambda: defaultdict(lambda: ([], [])))


def frame(name, x=0, z=0, rot=0, base=0):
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


def weathered(name, rgb, grain, scale, grain_axis=False):
    rng = np.random.default_rng(1897)
    y, x = np.mgrid[:192, :192]
    veins = np.sin(tau*y/64)*1.4 + np.sin(tau*x/96)
    if grain_axis:
        # Weathered fibres and narrow, dark open grain.
        relief = np.sin(tau*x/8 + veins)
        v = relief * 6 - 17 * (relief > .91) + 8*np.sin(x*tau/48)
    else:
        v = 5*np.sin(tau*x/96 + veins)*np.cos(tau*y/192) - 25*(rng.random(y.shape) < .027)
    v += rng.normal(0, grain, y.shape)
    return material('Heritage · ' + name, 'ffffff', .84,
                    texture=tile(name, rgb + v[:,:,None]), scale=scale)


def roofing():
    # Transverse laps between the handmade tiles. Raised longitudinal ribs
    # and visible starter courses are separate meshes along all four eaves.
    rng = np.random.default_rng(1938)
    y, x = np.mgrid[:256, :256]
    row = y // 32
    v = rng.normal(0, 4.0, y.shape) + rng.normal(0, 5., (8,8))[row, x // 32]
    v -= np.exp(-(y%32)/2.5) * 30 + 12*np.cos(tau*x/32)
    grad = np.exp(-(y%32)/2.) * 72
    nx = 49*np.sin(tau*x/32)
    normal = np.stack([128 + nx, 128 + grad, 255 - grad*.33], -1)
    return material('Heritage · tile laps', 'ffffff', .63,
                    texture=tile('Ceramic', [69, 78, 82] + v[:,:,None]),
                    bump=tile('TileHeight', normal), scale=2.24)


LIME = weathered('Limewash', [231,225,208], 4.1, 1.5)
WOOD = weathered('Cypress', [99,57,39], 3, 1.22, True)
ROCK = weathered('Granite', [136,130,119], 11, .91)
CLAY = weathered('FiredBrick', [165,81,56], 7, .78)
DARK = material('Heritage · walnut stain','472d25')
TEAK = material('Heritage · rubbed edges','965d39')
RIDGE = material('Heritage · glazed verge','39454c', .39)
SLATE = material('Heritage · grey tiles','5c686e', .62)
TILE = roofing()
JOINT = material('Heritage · pointing','49433c', .92)
BRONZE = material('Heritage · verdigris','406663', .49, .42)
BRASS = material('Heritage · brass','d7a25a', .32, .53)
STEEL = material('Heritage · blued steel','253848', .41, .55)
NICKEL = material('Heritage · marine hardware','a7b8be', .32, .6)
LAMP = material('WarmHeritage · opal glass','ffe7ad', .29)
CREAM = material('Heritage · enamel','ebd9ae', .43)
GLASS = material('GlassHeritage · old panes','4c5f64', .21, .13)
FERN = material('Heritage · lily turf','527035')
LEAF = material('Heritage · new blades','91a947')
PETAL = material('Heritage · pinks','f8969b', .7)


def disc(mat, x, y, z, radius, height, sides=24, top=None):
    tube(mat, (x,y,z), (x,y+height,z), radius, sides, top, True)


def radial(a, radius, y, offset=0):
    return (radius*sin(a)+offset*cos(a),y,radius*cos(a)-offset*sin(a))


def revolve(mat, profile, sides=96, gap=0, slots=0):
    for j in range(sides):
        a = gap + j*(tau-2*gap)/sides + slots
        b = gap + (j+1)*(tau-2*gap)/sides - slots
        points = [radial(t,r,h) for r,h in profile for t in (a,b)]
        faces = [(k,k+1,k+3,k+2) for k in range(0,len(points)-2,2)]
        if slots and len(profile)>2:
            faces.extend((tuple(range(0,len(points),2)),tuple(range(len(points)-1,0,-2))))
        shape(mat, points, faces)


TX, TZ, GROUND = 128.27, 144.76, 30


def tower(a=0):
    frame('01 Qizhen Hill',TX,TZ,a,GROUND)


def portal():
    tower()
    # Existing opening is two metres wide with a nameplate at y=3.1.
    # The stone plinth and flat arch stop short of it.
    revolve(ROCK, [(4.31,.1), (4.387,.11), (4.387,.27), (4.316,.355)],
            36, .321, .0029)
    revolve(CREAM, [(4.205,3.72), (4.263,3.75), (4.263,3.84), (4.182,3.887)],
            48, slots=.0022)
    revolve(CLAY,[(4.166,3.138),(4.218,3.186),(4.218,3.411),(4.166,3.458)],
            72,.324,.002)
    for i in range(11):
        x = (i-5)*.277
        bottom = 3.432 if i != 5 else 3.396
        top = 3.609 if i != 5 else 3.653
        box(CREAM if i%2 else ROCK,x,(top+bottom)/2,4.405,.264,top-bottom,.155)
    box(BRASS,0,3.747,4.335,3.39,.043,.063)
    box(ROCK,0,3.68,4.319,3.49,.112,.392)
    for s in SIDES:
        tower()
        for h in [.42,2.79,3.27]:
            box(CREAM,1.246*s,h,4.204,.422,.055,.168)
        tower(s*.506)
        # Bracket, reflector, bulb, rain cap and round grille.
        box(STEEL,0,2.33,4.166,.175,.438,.101)
        tube(BRASS,(0,2.452,4.179),(0,2.62,4.538),.031,10)
        disc(STEEL,0,2.502,4.54,.05,.158,12)
        disc(STEEL,0,2.437,4.54,.223,.143,16,.064)
        disc(BRASS,0,2.411,4.54,.228,.03,16)
        disc(LAMP,0,2.112,4.54,.128,.296,16,.154)
        disc(STEEL,0,2.061,4.54,.069,.067,16,.161)
        for j in range(6):
            a=j*tau/6
            tube(STEEL,(.145*cos(a),2.107,4.54+.145*sin(a)),
                 (.174*cos(a),2.417,4.54+.174*sin(a)),.011,6)


def tower_lobby():
    # The existing lobby floor starts 100 mm above the hill. Keep the E
    # interaction and sight lines from the entry to the lift clear.
    tower()
    for r in (1.631,1.808):
        revolve(BRASS,[(r+.022,.114),(r-.022,.114)],64)
    disc(BRASS,0,.102,0,.157,.017,24)
    disc(BRONZE,0,.119,0,.111,.005,24)
    for j in range(16):
        tower(j*tau/16)
        for s in SIDES:
            points=[(0,.115,.09),(.098*s,.115,.563),(0,.115,1.483 if j%2==0 else .997)]
            shape(BRONZE if s>0 else ROCK,points,[(2,1,0) if s>0 else (0,1,2)])
        box(BRASS,0,.112,1.718,.042,.011,.123,[BOX[4]])
    tower()
    box(ROCK,0,.116,-2.153,2.573,.026,.437)
    box(BRASS,0,.132,-2.146,2.413,.009,.06)
    for s in SIDES:
        box(STEEL,s*1.139,1.412,-2.116,.12,2.601,.236)
        box(BRASS,s*1.136,1.412,-1.996,.036,2.601,.025)
        box(STEEL,s*1.422,1.748,-2.274,.154,3.086,.14)
        box(BRASS,s*1.422,1.748,-2.195,.046,3.086,.026)
        disc(BRASS,s*1.424,.108,-2.265,.158,.183,12,.14)
    box(BRASS,0,2.657,-2.061,2.388,.046,.197)
    box(STEEL,0,3.28,-2.152,2.984,.098,.267)
    box(NICKEL,1.266,1.32,-2.159,.114,.301,.126)
    for y in (1.246,1.398):
        tube(LAMP,(1.265,y,-2.104),(1.265,y,-2.077),.04,12,cap=True)
    for j in range(12):
        tower(j*tau/12)
        tube(BRONZE,(0,3.352,.68),(0,3.352,3.529),.034,8)
        disc(BRASS,0,3.313,3.528,.063,.126,10)
    tower()
    disc(STEEL,0,3.299,0,.65,.089,32,.717)
    disc(BRASS,0,3.275,0,.587,.038,32)
    disc(LAMP,0,3.219,0,.403,.059,32,.534)


def shaft():
    tower()
    def radius(y):
        return 4.07 - .91*(y-3.94)/19.42
    for y in (4.48, 8.385, 13.065, 17.745, 22.31):
        r = radius(y)
        revolve(CLAY,[(r-.005,y-.04),(r+.037,y+.013),(r+.035,y+.18),(r-.02,y+.211)],
                slots=.00225)
        revolve(JOINT,[(r+.006,y+.188),(r+.006,y+.203)])
    for i in range(4):
        tower(i*pi/2)
        for j in range(4):
            h=5.54+j*4.68
            r=radius(h)
            for sign in SIDES:
                for y in (.145, .625, 1.072):
                    box(CREAM,sign*.45,h+y,r+.159,.112,.061,.028)
                tube(BRASS,(0,h+1.2,r+.119),(sign*.27,h+1.494,r+.119),.018,6)
            box(ROCK,0,h-.18,r+.271,1.22,.087,.052)
    # A lightning conductor on the back, with ceramic spacers and saddles.
    tower(pi*.756)
    tube(BRONZE,(0,.475,4.405),(0,3.939,4.405),.034,9)
    tube(BRONZE,(0,3.939,4.405),(0,4.234,4.218),.034,9)
    tube(BRONZE,(0,4.234,4.218),(0,23.61,3.31),.033,9)
    for j in range(11):
        y=4.864+1.768*j
        r=radius(y)
        tube(CREAM,(0,y,r-.009),(0,y,r+.14),.073,10,cap=True)
        disc(BRASS,0,y-.043,r+.157,.056,.086,10)


def gallery():
    tower()
    # The bronze azimuth scale sits flush on the existing 24.64 m walkway.
    for r in (1.43, 3.272, 3.62):
        revolve(BRASS,[(r+.031,24.657),(r-.031,24.657)],96)
    for i in range(96):
        a=tau*i/96
        tower(a)
        major=i%4==0
        box(BRASS if major else STEEL,0,24.653,3.452,.058 if major else .023,
            .012,.246 if major else .119, [BOX[4]])
        if major:
            box(JOINT,0,24.649,2.325,.016,.008,1.684,[BOX[4]])
        if i%12==0:
            tip = 1.71 if i%24==0 else 2.14
            for s in SIDES:
                points=[(0,24.666,tip),(.173*s,24.666,2.72),(0,24.666,2.94)]
                shape(BRONZE if s>0 else BRASS,points,[(2,1,0) if s>0 else (0,1,2)])
    for i in range(32):
        tower(i*tau/32)
        # Hex bolts sunk into each anchor plate.
        box(STEEL,0,24.666,3.94,.212,.049,.201)
        for s in SIDES:
            disc(NICKEL,.082*s,24.676,3.894,.021,.047,6)
        box(BRASS,0,24.387,4.068,.181,.101,.051)
        tube(STEEL,(0,24.388,4.083),(0,24.388,4.126),.036,6,cap=True)
    for i in range(12):
        tower(i*tau/12)
        for y in (24.94,25.83,26.716):
            tube(BRASS,(0,y,1.179),(0,y,1.258),.031,6,cap=True)
        box(STEEL,0,25.337,1.233,.373,.547,.059)
        for j in range(5):
            box(BRONZE,0,25.145+.094*j,1.271,.31,.043,.059)
        box(STEEL,0,27.288,2.32,.267,.084,.65)
        if i%2==0:
            disc(BRASS,0,27.206,2.317,.148,.066,16)
            disc(LAMP,0,27.162,2.317,.117,.048,16)
    # A low brass repeater dial on the south side of the lamp pedestal.
    tower()
    for mat,z,r in ((BRONZE,1.324,.501),(BRASS,1.352,.465),(CREAM,1.365,.41)):
        tube(mat,(0,25.485,z-.163),(0,25.485,z),r,48,cap=True)
    def hand(angle, start, end, width, z):
        p = lambda r:(r*sin(angle),25.485+r*cos(angle),z)
        tube(STEEL,p(start),p(end),width,6,cap=True)
    for j in range(60):
        hand(tau*j/60,.297 if j%5==0 else .346,.387,.012 if j%5==0 else .005,1.377)
    hand(-pi*.33,-.047,.216,.025,1.39)
    hand(pi*.33,-.031,.332,.017,1.397)
    tube(BRASS,(0,25.485,1.372),(0,25.485,1.427),.044,12,cap=True)


def lantern():
    tower()
    # The middle of the lamp chamber stays open for the moving beam at 29.2.
    for y in (28.409,29.932):
        revolve(BRASS,[(2.218,y-.023),(2.24,y-.009),(2.24,y+.014),(2.218,y+.023)],16)
    for j in range(16):
        tower(j*tau/16)
        for y in (28.41,29.94):
            tube(NICKEL,(0,y,2.257),(0,y,2.339),.035,6,cap=True)
        tower((j+.5)*tau/16)
        for s in SIDES:
            tube(BRASS,(s*.319,27.806,2.29),(s*.319,27.806,2.35),.031,6,cap=True)
            tube(STEEL,(s*.391,28.434,2.173),(s*.383,29.92,2.173),.012,5)
        tube(STEEL,(-.375,28.434,2.177),(.375,29.92,2.177),.013,6)
    for j in range(4):
        tower(pi/4+j*pi/2)
        tube(NICKEL,(0,31.338,1.749),(0,33.253,0),.017,7)
        tube(BRASS,(0,33.253,0),(0,33.542,.281),.024,7)
    tower()
    disc(BRASS,0,33.951,0,.062,.408,12,.008)
    disc(BRONZE,0,33.167,0,.149,.087,16)



def stone():
    frame('02 University spirit stone',30.8,150.8)
    # Preserve the bowed face, existing rose border and all carved text.
    # Every kerb stone has a chamfer, an expansion joint and a shallow toe.
    for j in range(36):
        a,b = j*tau/36+.0026,(j+1)*tau/36-.0026
        def course(mat, profile):
            pts = [((1.31+off)*sin(t),h,(3.388+off)*cos(t)) for off,h in profile for t in (a,b)]
            n=len(pts)
            shape(mat,pts,[(k,k+1,k+3,k+2) for k in range(0,n-2,2)] +
                  [tuple(range(0,n,2)),tuple(range(n-1,0,-2))])
        course(ROCK,[(.192,-.014),(.192,.068),(.115,.083),(.115,.139),
                     (.093,.161),(-.02,.161),(-.041,.14),(-.041,.012)])
        course(BRONZE,[(.124,.096),(.124,.115),(.112,.115)])
    # Three shielded in-ground lamps on the viewing side.
    for z in (-1.81,0,1.81):
        x = -1.79 if z==0 else -1.59
        for mat,r,y in ((JOINT,.197,.045),(BRONZE,.178,.061),(LAMP,.139,.076)):
            disc(mat,x,y-.062,z,r,.062,24)
        for j in range(-2,3):
            box(BRONZE,x+.044*j,.083,z,.014,.014,.26-.024*abs(j))
        for j in range(4):
            a = (j+.5)*pi/2
            disc(BRASS,x+.154*cos(a),.056,z+.154*sin(a),.011,.011,6)
    # Separate folded blades and flowers soften the original faceted bushes.
    rng = np.random.default_rng(20171227)
    for k in range(88):
        a = (k+rng.uniform(-.22,.22))*tau/88
        x,z=1.193*sin(a),3.212*cos(a)
        for j in range(6):
            t = tau*(j+rng.random())/6
            height = rng.uniform(.175,.274)
            length = rng.uniform(.09,.174)
            w = rng.uniform(.013,.029)
            def leaf(u,v,h):
                return (x+u*cos(t)-v*sin(t),.109+h,z+u*sin(t)+v*cos(t))
            pts = [leaf(0,0,0),leaf(length*.58,w,height*.76),
                   leaf(length*.58,-w,height*.667),leaf(length,0,height)]
            shape(LEAF if j%3==0 else FERN,pts,[(0,1,2),(1,3,2),(2,1,0),(2,3,1)])
        if k%3:
            continue
        for j in range(5):
            t = tau*j/5
            def petal(u,v,h):
                return (x+u*cos(t)-v*sin(t),.304+h,z+u*sin(t)+v*cos(t))
            pts = [petal(0,0,0),petal(.041,.024,.019),petal(.061,0,.013),petal(.043,-.024,.026)]
            shape(PETAL,pts,[(0,1,2,3),(3,2,1,0)])
        disc(CREAM,x,.306,z,.017,.029,8,.026)



# South-positive front, matching src/osm.json building 543896214.
HX, HZ, WIDTH, DEPTH, ANGLE = 245.14,247.7,26.88,18.76,.002984


def wall_frame(i, roof=False):
    width,depth = (DEPTH,WIDTH) if i%2 else (WIDTH,DEPTH)
    a = ANGLE + pi*i/2
    frame('04 Dinghai roof' if roof else '03 Dinghai memorial',
          HX+sin(a)*depth/2,HZ+cos(a)*depth/2,a)
    return width,depth


def timber_window(x,w,z):
    # Four casements, divided lights and a slatted transom. Existing glazing
    # and reflection materials remain visible behind the timber.
    box(ROCK,x,.631,z-.02,w+.535,.193,.224)
    box(LIME,x,.747,z-.037,w+.619,.067,.346)
    box(WOOD,x,.839,z,w+.406,.115,.151)
    box(WOOD,x,3.497,z,w+.417,.143,.151)
    box(TEAK,x,3.56,z+.094,w+.49,.051,.084)
    box(WOOD,x,3.65,z+.041,w+.557,.163,.248)
    box(DARK,x,2.75,z,w+.25,.096,.121)
    box(WOOD,x,1.257,z,w+.25,.067,.126)
    for j in range(-2,3):
        box(WOOD,x+j*w*.25,2.17,z,.083 if abs(j)<2 else .148,2.674,.12)
        if abs(j)==2:
            box(DARK,x+j*(w*.25+.084),2.16,z-.027,.19,2.765,.203)
    for j in range(8):
        u=x+(j-3.5)*w/8
        box(DARK,u,2.161,z-.018,.038,2.54,.059)
        box(TEAK,u,3.031,z+.024,w/8-.085,.038,.046)
        box(TEAK,u,3.285,z+.024,w/8-.085,.038,.046)
    for s in SIDES:
        tube(BRASS,(x+.136*s,1.42,z),(x+.136*s,1.42,z+.091),.028,8,cap=True)


def elevation(i):
    width,_ = wall_frame(i)
    n = round((width-3)/4.45)
    bay = (width-3)/n
    box(LIME,0,4.018,.11,width+.22,.784,.253)
    box(WOOD,0,4.363,.234,width+.494,.176,.191)
    box(WOOD,0,4.58,.361,width+.78,.264,.668)
    box(TEAK,0,4.75,.684,width+1.421,.127,.13)
    # Continuous plaster behind the existing clerestory piers.
    box(LIME,0,5.494,.096,width+.215,1.463,.236)
    box(DARK,0,6.181,.738,width+1.881,.293,.718)
    box(WOOD,0,6.381,1.013,width+2.179,.215,.227)
    for j in range(n+1):
        u = (j-n/2)*bay
        box(WOOD,u,5.48,.699,.411,1.395,.96)
        box(WOOD,u,4.668,.784,.464,.292,.86)
        box(DARK,u,4.519,.837,.509,.093,.81)
        box(TEAK,u,4.451,.89,.431,.051,.573)
        box(DARK,u,6.022,1.146,.667,.269,.452)
        box(TEAK,u,6.182,1.322,.919,.098,.468)
    # Avoid the physical door opening and the side glass of the museum lobby.
    for s in SIDES:
        x = s*(width/2-.445)
        box(LIME,x,2,.194,1.28,4.067,.287)
        box(WOOD,s*(width/2+.034),2.182,.232,.278,4.204,.324)
        box(ROCK,s*(width/2+.022),.34,.296,.405,.613,.371)
        box(DARK,x,3.817,.297,1.339,.167,.19)
        if i==0:
            x = s*(width/2+10.57)/2
            box(LIME,x,2,.066,width/2-10.57,3.927,.24)
            box(ROCK,x,.35,.201,width/2-10.57,.672,.139)
    if i==0:
        # The glazed entrance remains animated. Joinery conceals the shopfront
        # transoms while leaving the two moving door leaves unobstructed.
        for s in SIDES:
            box(LIME,6.29*s,2.007,.079,8.558,3.917,.079)
            for j in range(2):
                x = s*(4.081+j*4.331)
                box(GLASS,x,2.148,.155,3.143,2.652,.044)
                timber_window(x,3.096,.227)
            box(WOOD,1.998*s,1.964,.212,.151,3.882,.218)
            box(ROCK,1.998*s,.398,.218,.161,.647,.241)
            box(WOOD,6.26*s,2.079,.198,.221,4.082,.233)
            box(ROCK,6.261*s,.365,.202,8.542,.616,.211)
        box(DARK,0,3.677,.261,4.436,.162,.225)
    else:
        box(LIME,0,2,.036,width-.356,3.881,.167)
        box(ROCK,0,.335,.172,width+.165,.689,.262)
        for j in range(n):
            timber_window((j-(n-1)/2)*bay,.68*bay,.361)
    for row in range(3):
        for j in range(-15,16):
            x=(j+.5*(row%2))*.904
            if abs(x)>width/2-.387 or (i==0 and abs(x)<2.483):
                continue
            box(ROCK,x,.133+row*.204,.307,.889,.191,.039,[BOX[1],BOX[2],BOX[3],BOX[4]])


def tiled_slope(width, v, run, rise, ridge, base, count):
    # The roof in makeKit uses an 83% hip. Intersect each curved roll with
    # the hip line so valleys finish at the cap and never pierce a neighbour.
    half = width/2
    def endpoint(x,fraction):
        return (x,base+rise*fraction,v-run*fraction)
    top = [endpoint(x,1) for x in (ridge,-ridge)] if ridge else [endpoint(0,1)]
    shape(TILE,[endpoint(-half,0),endpoint(half,0)]+top,[tuple(range(2+len(top)))])
    box(DARK,0,base-.115,v-.146,width-.018,.21,.242)
    box(SLATE,0,base-.041,v-.055,width+.011,.092,.17)
    box(TEAK,0,base-.185,v-.069,width+.026,.051,.137)
    for k in range(count):
        u=(k+.5)*width/count-half
        fraction=min(1,(half-abs(u))/max(.001,half-ridge))
        p = endpoint(u,0)
        q = endpoint(u,fraction)
        tube(SLATE if k%5 else RIDGE,p,q,.061,8)
        tube(RIDGE,(u,base-.019,v+.048),(u,base+.027,v-.077),.073,10,cap=True)
        if k%3==0:
            box(WOOD,u,base-.246,v-.661,.114,.163,1.14)


def roof():
    halfw,halfd = WIDTH/2 + 2, DEPTH/2 + 2
    ridge = halfw-halfd*.83
    for i in range(4):
        width,_ = wall_frame(i,True)
        run = halfd if i%2==0 else halfw-ridge
        tiled_slope(width+4,2.014,run,DEPTH*.24,ridge if i%2==0 else 0,
                    6.785,round((width+4)/.28))
    frame('04 Dinghai roof',HX,HZ,ANGLE)
    crest = 6.785+DEPTH*.24
    box(RIDGE,0,crest+.105,0,2*ridge+.42,.316,.31)
    box(ROCK,0,crest+.261,0,2*ridge+.513,.078,.366)
    tube(RIDGE,(-ridge-.294,crest+.35,0),(ridge+.294,crest+.35,0),.141,16,cap=True)
    for s in SIDES:
        for t in SIDES:
            p = (s*halfw,6.799,t*halfd)
            q = (s*ridge,crest+.083,0)
            tube(RIDGE,p,q,.174,12,cap=True)
            for j in range(1,27):
                a,b = (Vector(p).lerp(Vector(q), (j+r)/27) for r in (-.039,.039))
                tube(SLATE,a,b,.193,10)
        for j in range(3):
            box(RIDGE,s*(ridge-.162+.142*j),crest+.452+j*.073,0,.233,.121,.249)


def porch():
    wall_frame(0)
    for s in SIDES:
        # Timber casing is wholly inside the footprint of the column plinths.
        x=5.67*s
        box(WOOD,x,2.209,3,.616,3.228,.608)
        for h in (.642,.825,3.473,3.673):
            box(DARK,x,h,3,.752,.106,.746)
            box(TEAK,x,h+.063,3,.769,.025,.763)
        box(ROCK,x,.321,3,.83,.591,.844)
        box(WOOD,x,3.791,3,1.162,.158,1.271)
        box(DARK,x,3.966,3,1.612,.18,1.471)
        for j in range(5):
            box(WOOD,x-s*(.364+.183*j),3.566+j*.062,3,.214,.242,.329)
        # Two warm ribbed pendants flank the entrance, above the route.
        x=4.627*s
        disc(DARK,x,3.515,2.34,.033,.543,12)
        disc(BRASS,x,3.396,2.34,.256,.118,12,.107)
        disc(LAMP,x,2.914,2.34,.188,.499,12,.213)
        for j in range(8):
            a=j*tau/8
            tube(DARK,(x+.198*cos(a),2.923,2.34+.198*sin(a)),
                 (x+.222*cos(a),3.422,2.34+.222*sin(a)),.013,6)
        disc(DARK,x,2.897,2.34,.237,.061,12)
        disc(BRASS,x,2.815,2.34,.072,.092,12,.164)
        box(WOOD,s*4.679,4.588,3.826,2.993,.966,.079)
        for j in range(11):
            box(DARK,s*(3.336+.264*j),4.589,3.889,.076,.686,.118)
        box(BRASS,s*3.1,4.588,3.848,.038,.809,.063)
        box(DARK,s*6.208,4.593,1.912,.149,.98,3.839)
    box(WOOD,0,4.043,3.796,12.573,.189,.268)
    box(WOOD,0,5.112,3.811,12.617,.149,.29)
    for h in (4.16,5.027):
        box(BRASS,0,h,3.89,12.463,.031,.056)
    # Shallow tiled pent roof mounted above the pre-existing sign.
    wall_frame(0,True)
    tiled_slope(13.26,4.196,3.867,.676,6.624,5.355,48)
    for s in SIDES:
        tube(RIDGE,(s*6.628,5.347,4.193),(s*6.628,6.051,.276),.122,12,cap=True)


portal()
tower_lobby()
shaft()
gallery()
lantern()
stone()
for i in range(4):
    elevation(i)
roof()
porch()
assemble()
for screen_area in bpy.data.screens:
    for area in screen_area.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='TEXTURE'
            view.region_3d.view_location=(HX,-HZ,4)
            view.region_3d.view_distance=45
            view.region_3d.view_rotation=Vector((.35,1,-.23)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'models/ZhoushanHeritage.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/zhoushan-heritage.glb'),
                          export_format='GLB', export_yup=True, export_cameras=False,
                          export_lights=False, export_animations=False, export_extras=False)
