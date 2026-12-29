"""Blender architectural joinery for the six Zhoushan academic courts.

Run: blender -b --factory-startup --python-exit-code 1 -P tools/build_zhoushan_courts.py
Reference: https://www.uad.com.cn/case_detail/19.html (UAD photos 3-7).
The script builds linked pieces, not a flattened copy of the game. Openings,
stairs and the full brick shells remain on the same grid in architecture.js.
"""
import sys
from collections import defaultdict
from math import pi, sin, cos, sqrt
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_zhoushan_halls as helpers
from build_zhoushan_halls import Zone, material, LIGHT, GLASS, BOTH, DATA, ROOT, CUBE

H = 4 * 4.05 + .48
LIME, PEARL, EDGE, SOOT = 0xcfc4af, 0xe9e3da, 0x958677, 0x323438
BRASS, WALNUT, SLATE, CLAY = 0xbe9050, 0x624739, 0x3f454b, 0x974e3c
PALETTE = (0xa25e47, 0x9d5841, 0xa5624e, 0x995443, 0x8c4737, 0xa05340)
PROGRAMS = {
    '行政楼': ('ADMINISTRATION', 0x455951),
    '海工楼': ('OCEAN ENGINEERING', 0x345e6b),
    '港工楼': ('PORT ENGINEERING', 0x536374),
    '海科楼': ('MARINE SCIENCES', 0x336461),
    '智海楼': ('MARINE TECHNOLOGY', 0x264960),
    '教学楼': ('TEACHING CENTRE', 0x67443a),
}


class Detail(Zone):
    """Local +x to the right, +y up and +z towards the viewer."""
    def __init__(self, name):
        self.name = name
        self.data = defaultdict(lambda: ([], [], []))
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)

    def transform(self, x, y, z):
        return x, -z, y

    def beam(self, color, a, b, width, depth):
        dx, dy = b[0]-a[0], b[1]-a[1]
        t = width*.5/sqrt(dx*dx+dy*dy)
        p = [(x-s*dy*t, y+s*dx*t, z+v*depth*.5) for v in BOTH
             for (x, y, z), s in ((a,-1), (b,-1), (b,1), (a,1))]
        self.shape(color, p, CUBE)

    def pieces(self):
        self.finish(MATS)
        meshes = [o.data for o in self.collection.objects]
        for o in list(self.collection.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(self.collection)
        return meshes


def bay():
    f = Detail('清水砖窗间墙 • 4.45 m')
    B = f.box
    # Projecting piers and a deep pale spandrel behind the window frame.
    for side in BOTH:
        u = side*1.706
        B(0x673c33, u, 10.31, .24, .172, 11.48, .36)
        B(CLAY, u, 10.29, .414, .156, 11.42, .065)
        B(0x3e3531, side*1.53, 10.28, .287, .070, 11.48, .073)
    for j in [1, 2, 3]:
        y = 4.05*j + 2.245
        B(SOOT, 0, y+1.353, .311, 3.15, .11, .25)
        for side in BOTH:
            B(0x433d39, side*.805, y, .319, .044, 2.548, .068)
            B(0x403633, side*.82, y-.856, .325, 1.39, .043, .065)
        if j < 3:
            B(PEARL, 0, y+2.002, .239, 3.12, 1.117, .082)
            B(0xb0a697, 0, y+1.464, .283, 3.12, .034, .07)
            for side in BOTH:
                B(0xc2b9aa, side*.762, y+2.002, .283, .012, 1.09, .026)
    # Glazed roof monitor, shadow line, stone brackets and bronze drip edge.
    for i in range(-2, 3):
        B(SLATE, i*.89, H+1.03, .235, .034, 1.48, .18)
    B(0x443732, 0, H+1.91, 1.78, 4.448, .195, .355)
    B(EDGE, 0, H+1.985, 1.97, 4.448, .041, .091)
    for i in range(-4,5):
        B(WALNUT, i*.487, H+1.787, 1.36, .116, .147, 1.04)
    B(0x554031, 0, H+1.678, 1.068, 4.449, .075, .174)
    return f.pieces()


def corbel():
    f = Detail('叠涩石挑梁')
    B = f.box
    for i, size in enumerate([.45, .68, .93, 1.33]):
        B([EDGE,LIME,PEARL,EDGE][i], 0, H+.991+i*.165, .47+size*.45, .32+i*.047, .165, size)
    f.beam(EDGE, (-.17,H+.984,.902), (.17,H+1.448,.902), .048, .07)
    return f.pieces()


def outlet():
    f = Detail('铜落水管与墙箍')
    T = f.tube
    chain = [(0,.52,.74), (0,.78,.525), (0,H-.2,.525),
             (0,H+.55,1.396), (0,H+1.64,1.396)]
    for a,b in zip(chain,chain[1:]):
        T(0x62564b, a,b,.086,12)
    for j in range(6):
        y = .91+2.82*j
        T(0x483f3a,(0,y,.525),(0,y+.098,.525),.104,12)
        f.box(0x584739,0,y+.044,.28,.074,.059,.56)
        for side in BOTH:
            f.box(0x443733,side*.091,y+.046,.472,.076,.057,.069)
    for j in range(4):
        f.box([EDGE,SLATE,WALNUT,BRASS][j],0,H+1.165+j*.145,1.396,.245+j*.087,.156,.236+j*.081)
    return f.pieces()


def lattice():
    # Recessed end screens span the terminal bays of the teaching wings.
    f = Detail('红陶花格 • 通风屏')
    rnd = Random(72)
    for row in range(10):
        for col in range(9):
            x = (col-4)*.316
            y = (row-4.5)*.237
            f.box(rnd.choice(PALETTE), x,y,.367,.309,.112,.126)
            if col != 8:
                f.box(rnd.choice(PALETTE), x+.158,y+.119,.361,.146,.119,.122)
    for side in BOTH:
        f.box(0x713c30, side*1.453,.054,.32,.078,2.51,.236)
    return f.pieces()


def crest():
    f = Detail('青瓦滴水及筒瓦 • 4.45 m')
    for i in range(16):
        u = (i-7.5)*4.45/16
        f.tube(0x45464b,(u,H+2.218,1.973),(u,H+2.184,2.134),.086,10)
        f.tube(0x6a6966,(u,H+2.184,2.13),(u,H+2.181,2.153),.064,10)
    return f.pieces()


def arch():
    # Segmental arch assembled from individually jointed voussoirs.
    f = Detail('内院拱券')
    for i in range(23):
        points=[]
        for depth in [.18,.54]:
            for t,v in [(i+.02,0),(i+.98,0),(i+.98,1),(i+.02,1)]:
                a = ((t/23)-.5)*pi
                points.append(((2.25+.28*v)*sin(a), 2.63+(1.02+.28*v)*cos(a), depth))
        f.shape([LIME,0xd9cebc,PEARL,0xcfc7bd][i%4],points,CUBE)
    for s in BOTH:
        f.box(LIME,s*2.395,1.29,.332,.274,2.58,.42)
        for y in [.23,2.618]:
            f.box(EDGE,s*2.395,y,.33,.35,.154,.48)
            f.box(PEARL,s*2.395,y+.069,.33,.402,.051,.52)
    return f.pieces()


def entrance(name):
    f = Detail(name+' • 石门厅')
    B = f.box
    label, colour = PROGRAMS[name]
    for s in BOTH:
        # Stone legs align to the two existing collision columns at ±5.67.
        for i in range(6):
            B(LIME if i%2 else 0xd7cdbf, s*5.67, .918+i*.507, 3.008,.601,.491,.598)
        B(EDGE,s*5.67, 3.968,3,.94,.09,.865)
        B(BRASS,s*5.67, 3.905,3,.898,.039,.816)
        for x in [-.215,.215]:
            B(0x736155,s*5.67+x,2.17,3.324,.027,3.01,.046)
        for j in range(7):
            B(LIME if j%2 else 0xd7d1c5,s*5.965,5.527+.39*j,1.082,.634,.382,1.507)
        B(0x6a5741,s*5.527,6.361,1.678,.173,2.216,.192)
        for j in range(14):
            B(0x725445, s*5.257,5.516+j*.15,1.726,.372,.068,.21)
    # Deeply recessed curtain wall, projecting pale lintel and crest rail.
    B(GLASS,0,6.412,.771,11.275,2.095,.181)
    for i in range(-6,7):
        B(0x3b3834,i*.838,6.428,.913,.082,2.13,.186)
    B(SOOT,0,6.912,.929,11.156,.053,.127)
    B(WALNUT,0,7.503,1.171,11.486,.142,1.099)
    for i in range(-7,8):
        B(PEARL,i*.834,7.865,1.137,.821,.636,1.518)
    B(EDGE,0,8.221,1.105,12.658,.098,1.788)
    B(PEARL,0,8.302,1.098,12.81,.081,1.865)
    B(colour,0,5.388,3.093,9.81,.452,.145)
    B(BRASS,0,5.61,3.099,9.873,.029,.194)
    f.label_mesh(label,0,5.41,3.171,.345,8.81)
    for s in BOTH:
        B(BRASS,s*4.436,5.395,3.184,.393,.029,.032)
        for j in range(5):
            B(WALNUT,s*(4.36+j*.165),3.962,1.788,.082,.12,3.067)
        B(LIGHT,s*4.147,3.953,1.946,.044,.046,2.49)
    return f.pieces()


def screen():
    # Layered relief on the Teaching Centre overlooking Qizhen Lake.
    f = Detail('启真湖照壁 • 海流等深线')
    B = f.box
    B(0xe1dcd1,0,10.103,2.523,13.419,7.232,.043)
    for i in range(1,10):
        B(0xb1a89b,(i-5)*1.34,10.103,2.547,.015,7.228,.009)
    for row in range(1,6):
        B(0xb1a89b,0,6.487+row*1.205,2.547,13.405,.015,.009)
    for j in range(25):
        pts=[]
        for i in range(65):
            x=(i-32)*.206
            y=6.93+j*.154+sin(.726*x+.062*j)*.396+sin(1.42*x-.022*j)*.113
            pts.append((x,y,2.575))
        for a,b in zip(pts,pts[1:]):
            f.beam(0xc3bcb0 if j%3 else 0xd2cabd,a,b,.056,.062)
    # Horizon, sail and sun in relief, framed by a dark lattice.
    for i in range(5):
        f.arc(0xcebaa1, 0,12.132,2.56, .417+.086*i,.053,0,pi*2,48)
    for s in BOTH:
        for j in range(5):
            pts=[(s*(1.029+j*.237+i*.16),11.95+j*.155+.383*sin(i*.14),2.567) for i in range(30)]
            for a,b in zip(pts,pts[1:]):
                f.beam(0xc5b5a0,a,b,.05,.073)
        B(WALNUT,s*11.44,10.153,2.657,.229,9.22,.328)
        for j in range(12):
            B(SLATE,s*(7.69+j*.31),10.147,2.586,.074,7.401,.164)
        for j in range(8):
            B(0x624d42,s*9.381,6.618+j*1.012,2.644,3.76,.057,.088)
    return f.pieces()


def mount(key, u, y, v, sx=1):
    for mesh in PARTS[key]:
        obj = bpy.data.objects.new(mesh.name, mesh)
        group.objects.link(obj)
        obj.location = cx+u*cos(angle)+v*sin(angle), -cz+u*sin(angle)-v*cos(angle), y
        obj.rotation_euler.z = angle
        obj.scale.x = sx


def wing(x, z, width, depth, turn=0, front=False, through=False, flank=False):
    global cx,cz,angle
    for side in range(4):
        angle = turn + side*pi/2
        length, offset = (depth, width/2) if side%2 else (width, depth/2)
        if flank and side%2:
            continue  # internal joint with the two longer wings
        cx,cz = x+offset*sin(angle), z+offset*cos(angle)
        count = max(2, int((length-3)/4.45+.5))
        pitch = (length-3)/count
        for i in range(count):
            u = pitch*(i-(count-1)/2)
            mount('bay',u,0,0,pitch/4.45)
            # The ends are screened, with a clear centre for daylight.
            if side%2 and count >= 3 and i in (0,count-1):
                for j in range(1,4):
                    mount('lattice',u,j*4.05+2.245,0,pitch/4.45)
        for i in range(count+1):
            mount('corbel',(i-count/2)*pitch,0,0)
        for s in BOTH:
            mount('outlet',s*(length/2-1.273),0,0)
        if length >= 18:
            courses = round(length/4.45)
            for i in range(courses):
                mount('crest',(i-(courses-1)/2)*length/courses,0,0,length/(4.45*courses))
        if front and side == 0:
            if name=='教学楼':
                mount('screen',0,0,0)
            else:
                mount(name,0,0,0)
        if through and side == 2:
            mount('arch',0,0,0)


def run():
    global PARTS, MATS, group, name
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    MATS = {'Stone':material('Courts • stone & terracotta',0xffffff,.84,0,True),
            'Metal':material('Courts • bronze',0xffffff,.46,.29,True),
            LIGHT:material('Warm • entry lettering',0xffecbf,.34),
            GLASS:material('Glass • vestibule',0x435966,.245,.18)}
    PARTS = dict(bay=bay(), outlet=outlet(), lattice=lattice(), corbel=corbel(), arch=arch(),
                 crest=crest(), screen=screen())
    for name in PROGRAMS:
        if name!='教学楼':
            PARTS[name] = entrance(name)
    for b in DATA['buildings']:
        name=b['name']
        if name not in PROGRAMS:
            continue
        group=bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(group)
        x,z,w,d=b['x'],b['z'],b['w'],b['d']
        if name=='行政楼':
            wing(51.4,237.7,21,63)
            wing(84.2,258,44.5,22.6,front=True)
        elif name=='智海楼':
            wing(x,z,w,d,b['angle'],front=True)
        else:
            thick=16 if name=='教学楼' else 19
            for s in BOTH:
                wing(x,z+s*(d-thick)/2,w,thick,front=(s==1),through=(s==1))
                wing(x+s*(w-thick)/2,z,d-2*thick-.1,thick,s*pi/2,flank=True)
    bpy.context.view_layer.update()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='MATERIAL'
            space.region_3d.view_location=(227,-94,11)
            space.region_3d.view_distance=49
            space.region_3d.view_rotation=Vector((-.3,1,-.18)).to_track_quat('-Z','Y')
    glb=ROOT/'public/models/zhoushan-courts.glb'
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/ZhoushanCourts.blend'),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                              export_materials='EXPORT',export_vertex_color='MATERIAL',
                              export_gpu_instances=True)
    helpers.GLB=glb
    helpers.compact_attributes()
    print('GLB bytes',glb.stat().st_size)


if __name__=='__main__':
    run()
