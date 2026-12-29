"""Detailed Zhoushan tank halls and gym, registered to the walkable shells.

blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/build_zhoushan_halls.py

Campus architectural vocabulary and research facilities
https://www.uad.com.cn/case_detail/19.html
https://www.zjucce.zju.edu.cn/zh-cn/zhoushangxiaoqu.html
https://atc.zju.edu.cn/about/detail-18.html

The equipment, technical galleries and reliefs are interpretations. Doors,
tanks, the rotating bridge, basketball court and static collision stay in JS.
"""
from collections import defaultdict
from functools import lru_cache
from math import pi, sin, cos, tau, floor
from pathlib import Path
import json
import struct
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'src/osm.json').read_text(encoding='utf-8'))
BLEND = ROOT / 'models/ZhoushanHalls.blend'
GLB = ROOT / 'public/models/zhoushan-halls.glb'
BOTH = (-1, 1)
# Match the colour coding of the games inside the three tank halls.
DESIGNS = {
    '圆池馆': ('Turning basin', 'MANOEUVRING BASIN', 0x1f6385, 'basin'),
    '水声馆': ('Anechoic tank', 'UNDERWATER ACOUSTICS', 0x314666, 'echo'),
    '近海馆': ('Wave flume', 'COASTAL ENGINEERING', 0x19736e, 'waves'),
    '体育馆': ('Gymnasium', 'UNIVERSITY GYMNASIUM', 0x833e32, 'gym'),
}
LIME, LINEN, REVEAL = 0xe2dbce, 0xccc0ab, 0x8b7b6b
BRONZE, COPPER, BRASS = 0x584134, 0x98705a, 0xd5a762
STEEL, IRON, INK, PANEL = 0x576568, 0x303a42, 0x20282e, 0xb6b8b5
RUST = 0x934436
LIGHT, GLASS = 'Warm', 'Glass'
CUBE = [(0, 3, 2, 1), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7),
        (2, 3, 7, 6), (0, 1, 5, 4)]
corners = [(x, y, z) for z in BOTH for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]


@lru_cache(None)
def linear(rgb):
    return tuple(((rgb >> i & 255)/255)**2.2 for i in (16, 8, 0)) + (1,)


def material(name, color, rough=.75, metal=0, tint=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = linear(color)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if tint:
        n = nt.nodes.new('ShaderNodeVertexColor')
        n.layer_name = 'Finish'
        nt.links.new(n.outputs['Color'], p.inputs['Base Color'])
    return m


class Zone:
    """Dimensions are in front elevation coordinates, x right, y up, z out."""
    def __init__(self, b):
        self.name, self.label, self.color, self.symbol = DESIGNS[b['name']]
        self.data = defaultdict(lambda: ([], [], []))
        self.x, self.z = b['x'], b['z']
        self.w, self.d = b['w'], b['d']
        self.angle = b['angle'] + (pi if self.symbol == 'echo' else 0)
        self.collection = bpy.data.collections.new(b['name']+' · '+self.name)
        bpy.context.scene.collection.children.link(self.collection)
        self.frame()

    def frame(self, side=0, exterior=False):
        angle = self.angle + side*pi/2
        self.c, self.s = cos(angle), sin(angle)
        self.width, self.depth = (self.d, self.w) if side % 2 else (self.w, self.d)
        self.offset = self.depth/2 if exterior else 0

    def transform(self, x, y, z):
        v = z + self.offset
        return self.x+x*self.c+v*self.s, -self.z+x*self.s-v*self.c, y

    def shape(self, color, coords, polygons, surface='Stone'):
        key = color if color in (LIGHT, GLASS) else surface
        points, faces, colors = self.data[key]
        n = len(points)
        points.extend(self.transform(*v) for v in coords)
        faces.extend(tuple(n + i for i in face) for face in polygons)
        if key not in (LIGHT, GLASS):
            colors.extend([linear(color)]*len(coords))

    def box(self, color, x, y, z, w, h, d, material='Stone'):
        points = [(x+sx*w/2, y+sy*h/2, z+sz*d/2) for sx, sy, sz in corners]
        self.shape(color, points, CUBE, material)

    def tube(self, color, a, b, r, n=8):
        start, end = Vector(a), Vector(b)
        v = (end-start).normalized()
        p = v.orthogonal().normalized()*r
        q = v.cross(p)
        offsets = [p*cos(tau*i/n)+q*sin(tau*i/n) for i in range(n)]
        pts = [center + delta for center in (start, end) for delta in offsets]
        faces = [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)]
        faces += [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        self.shape(color, pts, faces, 'Metal')

    def arc(self, color, x, y, z, r, stroke, a=0, b=tau, n=44, roof=False):
        points, faces = [], []
        for i in range(n+1):
            u = a+(b-a)*i/n
            for rad, h in ((r-stroke/2,0), (r+stroke/2,0), (r+stroke/2,stroke), (r-stroke/2,stroke)):
                dx, dy = rad*cos(u), rad*sin(u)
                points.append((x+dx, y+h, z-dy) if roof else (x+dx, y+dy, z+h))
            if i:
                for j in range(4):
                    k = 4*(i-1)+j
                    t = 4*(i-1)+(j+1)%4
                    faces.append((k,k+4,t+4,t))
        self.shape(color, points, faces, 'Metal')

    def label_mesh(self, text, x, y, z, height, maxwidth):
        # Blender's bundled vector font, converted to geometry before export.
        f = bpy.data.curves.new('Wayfinding', 'FONT')
        f.body, f.align_x, f.align_y = text, 'CENTER', 'CENTER'
        f.size, f.space_character, f.resolution_u = height, 1.25, 3
        obj = bpy.data.objects.new('Inscription', f)
        self.collection.objects.link(obj)
        bpy.context.view_layer.update()
        fac = min(1, maxwidth/max(.001,obj.dimensions.x))
        mesh = obj.to_mesh()
        pts = [(x+v.co.x*fac, y+v.co.y*fac, z+v.co.z) for v in mesh.vertices]
        # Mapping from the font plane to the front elevation preserves winding.
        self.shape(LIGHT, pts, [tuple(p.vertices) for p in mesh.polygons])
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(f)

    def finish(self, materials):
        for key, (points, faces, colors) in self.data.items():
            mesh = bpy.data.meshes.new(self.name+' · '+key)
            mesh.from_pydata(points, [], faces)
            mesh.update()
            assert not mesh.validate(verbose=True), self.name+' invalid geometry'
            if colors:
                attr = mesh.color_attributes.new(name='Finish', type='BYTE_COLOR', domain='POINT')
                attr.data.foreach_set('color', [v for c in colors for v in c])
                mesh.color_attributes.active_color = attr
            mesh.materials.append(materials[key])
            obj = bpy.data.objects.new(mesh.name, mesh)
            self.collection.objects.link(obj)
            print(obj.name, len(points), 'vertices', len(faces), 'faces')


def medallion(f):
    """Raised brass linework on blue-green enamel. One symbol per entrance."""
    base = 9.02
    f.tube(BRONZE, (0,base,.91), (0,base,1.066), 1.43, 64)
    f.tube(f.color, (0,base,1.06), (0,base,1.085), 1.336, 64)
    f.arc(BRASS, 0,base,1.086,1.327,.047,n=64)
    f.arc(BRASS, 0,base,1.087,1.21,.017,n=64)

    def stroke(x1,y1,x2,y2,r=.032):
        f.tube(BRASS, (x1,base+y1,1.123), (x2,base+y2,1.123), r, 6)

    if f.symbol == 'gym':
        f.arc(BRASS,0,base,1.09,.914,.07)
        for s in BOTH:
            a = pi if s < 0 else 0
            f.arc(BRASS,-1.21*s,base,1.09,.83,.058,a-.817,a+.817,n=18)
        stroke(-.91,0,.91,0)
        stroke(0,-.91,0,.91)
    elif f.symbol == 'echo':
        for s in BOTH:
            a = pi if s < 0 else 0
            for i in range(3):
                f.arc(BRASS,0,base,1.09,.39+.264*i,.072,a-.852,a+.852,n=14)
        f.tube(BRASS,(0,base,1.089),(0,base,1.18),.148,24)
    else:
        if f.symbol == 'basin':
            stroke(-.48,-.11,.47,-.11,.055)
            stroke(-.48,-.11,-.69,.10,.052)
            stroke(.47,-.11,.68,.10,.052)
            stroke(-.69,.10,.68,.10,.052)
            stroke(-.06,.10,-.06,.87)
            stroke(-.06,.87,.44,.26)
            stroke(.44,.26,-.06,.26)
            stroke(-.52,.26,-.06,.71)
            stroke(-.52,.26,-.06,.26)
        for i in range(2 if f.symbol == 'basin' else 5):
            y = (-.355 if f.symbol == 'basin' else .56)-i*.282
            for j in range(26):
                def pt(t):
                    return (t-13)*.061, y+.087*sin(t*tau/13)
                stroke(*pt(j),*pt(j+1))


def entry(f):
    B = f.box
    f.frame(exterior=True)
    # Recessed atrium above the existing clearance and Chinese nameplate.
    B(INK,0,8.45,.446,14.22,8.13,.13)
    for i in range(-4,5):
        x = i * 1.542
        for j in range(3):
            B(GLASS,x,6.379+2.15*j,.543,1.474,2.089,.048)
        B(BRONZE,x+.771,8.528,.657,.088,6.67,.31)
        B(COPPER,x+.771,8.528,.819,.036,6.67,.024)
    for y in (5.315,7.452,9.607,11.74):
        B(IRON,0,y,.62,13.94,.076,.18)
    for s in BOTH:
        # Return the frame to the wall without posts in the walkable area.
        x = s*7.45
        B(REVEAL,x,8.342,.72,1.02,8.03,1.49)
        for i in range(9):
            B((LINEN,LIME,0xd4c8b4)[(i+s)%3],x,4.806+i*.868,1.491,1.028,.844,.14)
        for dx in (-.634,.596):
            B(LINEN,x+dx*s,8.39,.7,.134,8.18,1.422)
        B(IRON,x-s*.595,8.64,1.421,.088,6.05,.102)
        B(LIGHT,x-s*.595,8.64,1.48,.048,5.98,.032)
        # Downward continuation on existing canopy columns, above the bases.
        x = s*5.67
        for i in range(7):
            B(LINEN,x, .84+.43*i,3.00,.591,.407,.592)
        for y in (.72,3.597):
            B(BRONZE,x,y,3.0,.649,.067,.646)
            B(BRASS,x,y+.044,3,.631,.022,.625)
        for dx in (-.219,.219):
            B(REVEAL,x+dx,2.177,3.305,.023,2.88,.029)
        B(LIGHT,x,2.46,3.407,.134,.445,.01)
        # Existing ceiling and horizontal louvers sit below this thin deck.
        for j in range(8):
            B(BRONZE,s*(.411+j*.74),3.966,1.948,.058,.104,3.41)
        for j in range(6):
            B(BRASS,s*(2.22+j*.61),4.58,3.837,.042,.743,.033)
        for j in range(3):
            x = s*(6.46+.372*j)
            f.tube(STEEL,(x,5.46,.824),(x*.747,5.25,3.39),.049)
    B(LIME,0,12.045,1.014,16.38,.526,2.143)
    B(LINEN,0,12.437,.927,16.89,.228,2.34)
    B(BRONZE,0,12.625,.968,17.27,.17,2.41)
    B(COPPER,0,12.756,.976,17.48,.097,2.54)
    for k in range(-10,11):
        B(LINEN,k*.762,11.629,1.66,.177,.302,.69)
    B(BRONZE,0,6.972,1.035,11.84,.938,.598)
    B(f.color,0,6.972,1.337,11.648,.777,.034)
    for y in (6.513,7.431):
        B(BRASS,0,y,1.367,11.965,.061,.05)
    f.label_mesh(f.label,0,6.97,1.374,.594,10.7)
    medallion(f)
    screens(f)


def screens(f):
    """Window screens pick up each facility's subject at pedestrian scale."""
    B = f.box
    for s in BOTH:
        if f.symbol == 'echo':
            for i in range(19):
                x = s*(2.03+i*.251)
                h = 1.26+.82*cos(i*1.96)+.57*sin(i*1.32)
                B(BRONZE,x,9.54,.931,.086,h,.264)
                B(BRASS,x,9.54,1.074,.04,h,.036)
        elif f.symbol == 'basin':
            for j in range(3):
                a = pi if s < 0 else 0
                f.arc(BRASS,0,9.02,1.007,1.824+j*.399,.045,a-.727,a+.727,n=17)
            for x in (3.37,4.91,6.45):
                B(BRONZE,x*s,9.568,.894,.157,4.183,.571)
                B(COPPER,x*s,9.568,1.186,.093,4.183,.043)
        elif f.symbol == 'gym':
            # A broad eave carried on paired projecting brackets.
            for j in range(4):
                x = s*(1.231+j*1.552)
                f.tube(STEEL,(x,11.452,.627),(x,12.322,3.249),.055)
                B(BRONZE,x,12.361,1.902,.169,.162,3.716)
                B(f.color,s*(4.366+j*.58),9.6,.905,.303,3.755-j*.49,.389)
            if s == 1:
                B(IRON,0,12.532,2.536,17.63,.19,2.537)
                B(COPPER,0,12.598,3.84,17.834,.343,.085)
        else:
            for j in range(3):
                for i in range(18):
                    def wave(t):
                        return (s*(1.762+t*.262),8.85+j*.594+.278*sin(t*.508),1.023)
                    f.tube(BRASS,wave(i),wave(i+1),.039,6)


def elevations(f):
    """Shared bay grid with architecture.js. The existing brickwork remains visible."""
    B = f.box
    for side in range(4):
        f.frame(side, True)
        w = f.width
        k = floor((w-3)/4.45+.5)
        spacing = (w-3)/k
        wall = w/2
        # Shadow line, standing metal cap and suspended gutter.
        B(IRON,0,12.525,.275,w+.521,.252,.575)
        B(LINEN,0,12.714,.459,w+.886,.167,.928)
        B(LIME,0,12.871,.575,w+1.114,.148,1.189)
        B(BRONZE,0,13.019,.675,w+1.35,.171,.478)
        B(COPPER,0,13.103,.805,w+1.611,.043,.343)
        B(REVEAL,0,4.333,.22,w+.44,.101,.463)
        for i in range(k+1):
            x = (i-k/2)*spacing
            if side == 0 and abs(x)<8.275:
                continue
            for s in BOTH:
                B(LINEN,x+.136*s,12.294,.613,.155,.317,.951)
            B(LIME,x,12.44,.571,.643,.132,.936)
            # Narrow vertical trim between the two upper storeys.
            B(REVEAL,x,8.205,.239,.493,7.512,.486)
            B(RUST,x,8.207,.486,.355,7.507,.082)
            B(LIME,x,4.586,.35,.697,.164,.744)
            if i % 4 == 0 and (side != 0 or abs(x) > 10.78):
                # Rain head, offset and wall clamps aligned on solid masonry.
                B(INK,x,12.096,.624,.338,.447,.497)
                B(COPPER,x,12.22,.631,.382,.077,.509)
                f.tube(BRONZE, (x,11.898,.622),(x,4.128,.622),.074)
                f.tube(BRONZE, (x,4.162,.624),(x,3.624,.183),.074)
                f.tube(BRONZE, (x,3.652,.182),(x,.16,.182),.074)
                for y in (.42,2.1,4.884,7.239,9.634,11.705):
                    z = .182 if y < 3 else .622
                    B(STEEL,x,y,z-.035,.188,.051,.292)
        for i in range(k):
            x = spacing*(i-(k-1)*.5)
            if not side and abs(x)<8.18:
                continue
            ww = .68*spacing
            # Intermediate spandrel and ribbed external sunshade. Thin metal
            # returns sit just in front of the original window assembly.
            B(LINEN,x,8.277,.258,ww+.275,1.064,.463)
            B(REVEAL,x,8.279,.501,ww-.074,.713,.052)
            B(0xb8ab97,x,8.278,.541,ww-.168,.604,.041)
            for j in range(3):
                if j == 0 and not side and abs(x)<12.15:
                    continue
                y = 2.13 if not j else j*4.05+2.245
                for s in BOTH:
                    B(BRONZE,x+s*ww*.247,y,.364,.052,2.56,.071)
                if j == 0:
                    B(BRONZE,x,y-.703,.349,ww,.041,.067)
                    continue
                if (i+side+j)%3 == 0:
                    B(LIGHT,x,y+.911,.308,ww-.099,.352,.025)
                B(IRON,x,y+1.391,.357,ww+.314,.095,.754)
                B(COPPER,x,y+1.392,.742,ww+.353,.136,.058)
            if (i+side)%4 == 2:
                B(IRON,x,4.068,.407,1.157,.217,.303)
                B(LIGHT,x,4.02,.557,1.035,.076,.042)


def fan(f,x,y,z,r):
    f.tube(INK,(x,y,z),(x,y+.068,z),r,18)
    f.arc(STEEL,x,y+.066,z,r,.044,n=24,roof=True)
    f.tube(PANEL,(x,y+.068,z),(x,y+.15,z),r*.18,8)
    for i in range(6):
        a = tau*i/6
        coords = [(x+r*ri*cos(a+da),y+.079+h,z+r*ri*sin(a+da))
                  for ri,da,h in ((.12,0,0),(.13,.51,0),(.89,.788,.024),(.859,.176,0))]
        f.shape(STEEL,coords,[tuple(reversed(range(4)))],'Metal')
    for i in range(-2,3):
        dx = i*r*.346
        span = (r*r-dx*dx)**.5
        f.box(STEEL,x+dx,y+.125,z,.021,.022,2*span)


def plant(f):
    """Roof hatches, ODU banks, fans and an elevated twin pipe manifold."""
    f.frame()
    B = f.box
    x = f.w*.24
    # The existing 5 x 6 m access hut sits within this ventilated casing.
    B(0xbbb5a9,x,14.046,0,5.165,2.416,6.167)
    B(IRON,x,15.244,0,5.415,.152,6.42)
    B(PANEL,x,15.364,0,5.396,.095,6.31)
    for s in BOTH:
        B(IRON,x+s*1.226,14.021,s*3.097,1.976,1.643,.074)
        for j in range(12):
            B(STEEL,x+s*1.226,13.31+.128*j,s*3.166,1.871,.076,.129)
        B(0x606767,x-s,14.016,s*3.135,1.267,2.25,.113)
        B(PANEL,x-s,14.016,s*3.21,1.125,2.065,.062)
        B(BRONZE,x-s*.61,13.902,s*3.28,.17,.076,.113)
    for i in range(3):
        px = x+4.36
        pz = 2.146*(i-1)
        B(IRON,px,13.055,pz,2.31,.187,1.797)
        B(PANEL,px,13.731,pz,2.202,1.163,1.729)
        B(INK,px+1.123,13.719,pz,.069,.939,1.526)
        for j in range(-4,5):
            B(STEEL,px+1.174,13.72+.102*j,pz,.071,.035,1.453)
        for s in BOTH:
            fan(f,px+.521*s,14.307,pz,.425)
    for s in BOTH:
        z = s*3.626
        f.tube(0x879da1, (x+4.49,13.564,z), (x+4.49,13.564,2.991*s), .088)
        f.tube(0x879da1, (x+4.49,13.564,z), (x,13.564,z), .088)
        f.tube(0x879da1, (x,13.564,z), (x,13.564,s*3.035), .088)
        B(IRON,x+2.95,13.251,z,.119,.668,.295)


def roof(f):
    """Folded lanterns on the tank halls, batten seams on the hip of the gym."""
    f.frame()
    B = f.box
    if f.symbol == 'gym':
        edge, side, rise = (f.w+1.6)/2, (f.d+1.5)/2, 4.4
        ridge = edge-side*.83
        B(STEEL,0,13.258,0,edge*2,.3,side*2)
        B(IRON,0,13.456+rise,0,ridge*2+.49,.252,.497)
        B(PANEL,0,13.615+rise,0,ridge*2+.63,.107,.325)
        for s in BOTH:
            B(BRONZE,0,13.423,s*side,2*edge+.133,.144,.248)
            B(BRONZE,s*edge,13.423,0,.244,.144,2*side+.142)
            for j in range(-69,70):
                x = j*edge/70
                dz = side*max(0,abs(x)-ridge)/(edge-ridge)
                h = rise*(1-dz/side)
                f.tube(STEEL,(x,13.416,s*side),(x,13.416+h,s*dz),.047,5)
            for j in range(-23,24):
                z = j*side/24
                dx = ridge+abs(z)*.83
                f.tube(STEEL,(s*edge,13.419,z),(s*dx,13.419+rise*(1-abs(z)/side),z),.051,5)
        return
    plant(f)
    # Roof ventilation follows the tank hall geometry, including the
    # uninterrupted long axis required by the two flume buildings.
    basin = f.symbol == 'basin'
    rows = (-17,-6.8,6.8,17) if basin else (-6.24,6.24)
    length = 44 if basin else 70
    xmax = length/2
    for z in rows:
        B(IRON,0,13.108,z,length,.261,3.417)
        B(STEEL,0,13.477,z,length-.122,.514,3.186)
        B(INK,0,13.901,z,length-.183,.565,1.088)
        count = round(length/2)
        for s in BOTH:
            B(IRON,0,13.755,z+s*1.609,length+.09,.122,.157)
            B(GLASS,0,13.563,z+s*1.607,length-.245,.32,.046)
            for i in range(count+1):
                x = (i-count/2)*(length-.17)/count
                B(PANEL,x,13.495,z+s*1.662,.101,.525,.106)
                f.tube(PANEL,(x,13.787,z+s*1.637),(x,14.523,z),.065,5)
            pts = [(x,y,k) for x in (-xmax,xmax) for y,k in (
                (13.74,z+s*1.639), (14.48,z))]
            f.shape(GLASS,pts,[(0,2,3,1) if s>0 else (0,1,3,2)])
            B(IRON,s*xmax,13.68,z,.136,.651,3.245)
            faces = [(0,1,2)] if s>0 else [(2,1,0)]
            f.shape(PANEL,[(s*xmax,13.734,z-1.634),(s*xmax,14.469,z),
                           (s*xmax,13.734,z+1.634)],faces)
        B(STEEL,0,14.519,z,length+.23,.128,.241)
    # Short side vents between the raised lanterns and the rain gutter.
    for s in BOTH:
        for i in range(5):
            x = (i-2)*f.w*.176
            z = s*(f.d/2-2.635)
            B(INK,x,13.11,z,1.302,.319,1.023)
            B(PANEL,x,13.324,z,1.382,.135,1.157)
            B(STEEL,x,13.449,z,1.493,.123,1.261)


def services(f):
    """Equipment at clerestory level, clear of overhead cranes and gameplay."""
    B = f.box
    f.frame()
    if f.symbol == 'gym':
        # Acoustic baffles hanging between the existing white court trusses.
        for j in range(-3,3):
            z = f.d/2-28.25+4*j+2
            for side in BOTH:
                for i in range(6):
                    B((0x53697c,0x91a2ae,0xc3ae87)[i%3],side*(2.64+i*2.34),
                      11.683,z,1.868,.668,.139)
            for s in BOTH:
                f.tube(IRON,(-17.59,12.008,z+s*.44),(17.59,12.008,z+s*.44),.046)
        return
    h = f.w/2-.55
    for s in BOTH:
        x = s*(h-1.76)
        length = f.d-3
        # Suspended insulated ventilation mains, joint bands and supply grilles.
        B(0x8c999e,x,9.185,0,.921,.636,length)
        for j in range(1,round(length/2.83)+1):
            z = (j-.5)*length/round(length/2.83)-length/2
            B(STEEL,x,9.184,z,.964,.692,.064)
            B(INK,x,8.853,z+.463,.712,.045,.561)
            for i in range(5):
                B(PANEL,x,8.824,z+.253+i*.103,.706,.037,.043)
            for k in BOTH:
                f.tube(STEEL,(x+.401*k,9.439,z),(x+.401*k,11.648,z),.021,5)
        # Red fire main and galvanized cable tray below the crane beams.
        f.tube(0xb83c2d,(x,8.469,-length/2),(x,8.469,length/2),.067)
        f.tube(0x68767b,(x+.251,8.466,-length/2),(x+.251,8.466,length/2),.091)
        for j in range(round(length/4)):
            z = (j+.5)*length/round(length/4)-length/2
            B(STEEL,x,8.345,z,.828,.078,.074)
            f.tube(STEEL,(x,8.334,z),(x,8.954,z),.031)
            f.tube(0xb83c2d,(x,8.45,z-.31),(x,8.211,z-.31),.04)
            B(BRASS,x,8.205,z-.31,.136,.032,.136)


def compact_attributes():
    """Keep every face, vertex and full float32 position. Pack only directions
    and tints into normalized values read natively by WebGL and GLTFLoader.
    The glTF spec aligns each byte-vector vertex on a 4-byte boundary.
    """
    raw = GLB.read_bytes()
    n, = struct.unpack_from('<I',raw,12)
    doc = json.loads(raw[20:20+n])
    data = raw[28+n:]
    packed = bytearray()
    channels = {}
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            for key, idx in prim['attributes'].items():
                if key in ('COLOR_0','NORMAL'):
                    attr = doc['accessors'][idx]
                    channels[attr['bufferView']] = key, attr
    for i,view in enumerate(doc['bufferViews']):
        start = view.get('byteOffset',0)
        chunk = data[start:start+view['byteLength']]
        if i in channels:
            key, attr = channels[i]
            normals = key == 'NORMAL'
            assert attr['componentType']==5126 and attr['type']=='VEC3'
            src = np.frombuffer(chunk,dtype='<f4').reshape(attr['count'],3)
            values = np.zeros((len(src),4),dtype=np.int8 if normals else np.uint8)
            values[:,:3] = np.rint(src*(127 if normals else 255))
            chunk = values.tobytes()
            view['byteStride'] = 4
            attr.update(componentType=5120 if normals else 5121,normalized=True)
        view.update(byteOffset=len(packed),byteLength=len(chunk))
        packed += chunk
        packed += bytes(-len(packed)%4)
    doc['buffers'][0]['byteLength'] = len(packed)
    for field in ('extensionsUsed','extensionsRequired'):
        doc.setdefault(field,[]).append('KHR_mesh_quantization')
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    GLB.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(packed),len(header),b'JSON') +
                    header + struct.pack('<I4s',len(packed),b'BIN\0') + packed)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    mats = {
        'Stone': material('Hall • granite & render', 0xffffff, .82, 0, True),
        'Metal': material('Hall • cast metal', 0xffffff, .46, .26, True),
        GLASS: material('Glass • tank halls', 0x597989, .225, .27),
        LIGHT: material('Warm • clerestories', 0xffdfa2, .44),
    }
    for building in DATA['buildings']:
        if building['name'] not in DESIGNS:
            continue
        f = Zone(building)
        entry(f)
        elevations(f)
        roof(f)
        services(f)
        f.finish(mats)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.type = 'MATERIAL'
                space.overlay.show_overlays = False
                space.region_3d.view_location = (-231,-117,7)
                space.region_3d.view_distance = 42
                space.region_3d.view_rotation = Vector((.26,-1,.21)).to_track_quat('-Z','Y')
    for file in (BLEND,GLB):
        file.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB',
                              export_yup=True, export_materials='EXPORT',
                              export_vertex_color='MATERIAL')
    compact_attributes()
    print('Output sizes', BLEND.stat().st_size, GLB.stat().st_size)


if __name__ == '__main__':
    main()
