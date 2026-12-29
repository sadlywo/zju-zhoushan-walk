"""Blender 5.1: paired wings along the Huajiachi teaching garden.

blender -b --factory-startup --python-exit-code 1 --python tools/build_huajiachi_halls.py
Dimensions are visual estimates from the ZJU SCE aerials and oblique photos.
Blender east/north/up metres map to game X/-Z/Y. No photographic textures.
"""
from collections import defaultdict
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
import struct
import tempfile
import zlib

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'models/HuajiachiHalls.blend'
GLB = ROOT / 'public/models/huajiachi-halls.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(1958)


def finish(name, rough=.8, metallic=0, rgb='ffffff'):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    mat.diffuse_color = tuple((b/255)**2.2 for b in bytes.fromhex(rgb)) + (1,)
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    return mat


def patterned(name, sample):
    # Generate seamless 12:1 roof courses / thin running-bond brickwork.
    # The small RGB tiles live inside both files, with no external paths.
    def chunk(tag, payload):
        return struct.pack('>I', len(payload))+tag+payload+struct.pack('>I', zlib.crc32(tag+payload))
    pixels = bytearray()
    for row in range(256):
        pixels.append(0)
        for col in range(512):
            pixels.extend(max(0, min(255, round(t))) for t in sample(col, row))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>2I5B', 512, 256, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(pixels, 9)) + chunk(b'IEND', b'')
    with tempfile.TemporaryDirectory() as temp:
        p = Path(temp) / (name+'.png')
        p.write_bytes(png)
        img = bpy.data.images.load(str(p))
        img.pack()
    mat = finish(name)
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location = (-420, 240)
    tex.image = img
    mat.node_tree.links.new(tex.outputs[0], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return mat


variation = [rng.randint(-11, 11) for _ in range(512)]


def clay(x, y):
    i, t = divmod(y, 16)
    j, s = divmod((x+32*(i%2)) % 512, 64)
    val = variation[i*8+j]+rng.choice((-4, -1, 1, 4))
    if t == 0 or s == 0:
        return (166+val, 120+val, 100+val)
    val += 9 if t == 1 or s == 1 else -14 if t == 15 or s == 63 else 0
    return (191+val, 82+val, 59+val*.72)


def tile(x, y):
    j, s = divmod(x, 16)
    i, t = divmod(y, 32)
    d = variation[i*32+j] + 14*cos(tau*s/16) + 9*sin(tau*s/16)
    d += (-43, -23, -13, -5)[t] if t<4 else 13 if t==31 else 0
    return (164+d, 67+d*.75, 47+d*.65)


brick = patterned('HuajiachiBrick', clay)
tiles = patterned('HuajiachiTile', tile)
paint = finish('HuajiachiStone')
attr = paint.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Pigment'
attr.location = (-400, 150)
paint.node_tree.links.new(attr.outputs['Color'], paint.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
glass = finish('CourtyardGlass', .26, .13, '394f54')
lit = finish('HallGlass', .26, .12, '40575a')
light = finish('HallLantern', .28, .04, 'ffe7b4')
stone, limestone, shade, base = 'dfcbb0', 'eedbc2', 'ae9279', '938479'
red, claret, wood, iron = 'a43f28', '6a271e', '834330', '453e35'
bronze, plum, ivory, ink = 'ba8f57', '732e29', 'ede6d3', '302e2b'
sides = (-1, 1)


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


class Batch:
    """One mesh per assembly, with per-corner colors for stone and joinery."""
    def __init__(self):
        self.parts = defaultdict(list)

    def add(self, mat, points, uv=None):
        color = None
        if isinstance(mat, str):
            color = tuple((v/255)**2.2 for v in bytes.fromhex(mat))+(1,)
            mat = paint
        self.parts[mat].append((points, uv, color))

    def mesh(self, name):
        verts, indices, colors, uvs, slots = {}, [], [], [], []
        mesh = bpy.data.meshes.new(name)
        textured = brick in self.parts or tiles in self.parts
        for slot, (mat, faces) in enumerate(self.parts.items()):
            mesh.materials.append(mat)
            for pts, uv, color in faces:
                indices.append([verts.setdefault(tuple(round(t,5) for t in p),len(verts)) for p in pts])
                slots.append(slot)
                colors.extend([color or (1,1,1,1)]*len(pts))
                if textured:
                    uvs.extend(uv or [(0,0)]*len(pts))
        mesh.from_pydata(list(verts),[],indices)
        mesh.polygons.foreach_set('material_index',slots)
        if paint in self.parts:
            layer = mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
            layer.data.foreach_set('color', [v for c in colors for v in c])
        if uvs:
            layer = mesh.uv_layers.new()
            layer.data.foreach_set('uv',[v for uv in uvs for v in uv])
        mesh.update()
        return mesh


def link(mesh, group, where=(0,0,0), angle=0):
    obj = bpy.data.objects.new(mesh.name,mesh)
    group.objects.link(obj)
    obj.location = where
    obj.rotation_euler.z = angle
    return obj


class Face:
    """Work in the plane of a facade: across, height, distance out."""
    def __init__(self, batch, cx=0, cz=0, angle=0, depth=0):
        self.batch, self.cx, self.cz = batch, cx, cz
        self.a, self.d = angle, depth
        self.c, self.s = cos(angle), sin(angle)

    def p(self, u, h, v):
        return (self.cx+u*self.c+(self.d+v)*self.s, -self.cz+u*self.s-(self.d+v)*self.c, h)

    def quad(self, m, points, uv=None):
        self.batch.add(m,[self.p(*p) for p in points],uv)

    def box(self, m, x, y, z, w, h, d):
        p=[self.p(x+i*w/2,y+j*h/2,z+k*d/2) for k in sides for j in sides for i in sides]
        for idx in ((4,5,7,6),(1,0,2,3),(0,4,6,2),(5,1,3,7),(2,6,7,3),(0,1,5,4)):
            self.batch.add(m,[p[i] for i in idx])

    def rod(self, mat, start, end, r, n=6):
        p,q = Vector(self.p(*start)),Vector(self.p(*end))
        axis = (q-p).normalized()
        u = axis.orthogonal().normalized()*r
        v = axis.cross(u)
        ring = [u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)]
        for i,b in enumerate(ring):
            a = ring[i-1]
            self.batch.add(mat,[p+a,p+b,q+b,q+a])
        self.batch.add(mat,[q+b for b in ring])
        self.batch.add(mat,[p+b for b in reversed(ring)])

    def surface(self, mat, left, right, low, high, offset=0):
        self.quad(mat,[(left,low,offset),(right,low,offset),(right,high,offset),(left,high,offset)],
                  [(x/2.56,y/1.28) for x,y in [(left,low),(right,low),(right,high),(left,high)]])


def window(kind, glazed):
    # Tall casements have a narrower transom and a thick cast stone sill.
    batch = Batch()
    f = Face(batch)
    w = (1.37, 1.93, 1.72)[kind]
    h = 2.36
    f.box(shade,0,0,.035,w+.26,h+.26,.105)
    f.box(ink,0,0,.107,w+.05,h+.08,.068)
    f.box(glazed,0,0,.146,w,h,.026)
    for s in sides:
        f.box(stone,s*(w+.145)/2,0,.116,.125,h+.24,.18)
        f.box(wood,s*(w-.05)/2,0,.19,.09,h,.095)
        f.box(wood,0,s*(h-.055)/2,.19,w,.083,.09)
    f.box(limestone,0,1.24,.12,w+.31,.132,.22)
    f.box(shade,0,-1.313,.113,w+.28,.105,.222)
    f.box(stone,0,-1.22,.176,w+.4,.128,.37)
    for n in ([0] if kind==0 else [-w/6,w/6]):
        f.box(wood,n,0,.194,.062,h,.083)
    for y in [.57,-.44]:
        f.box(wood,0,y,.193,w,.06,.072)
    return batch.mesh('Casement %d %s'%(kind,glazed.name))


windows = {(k,g):window(k,g) for k in range(3) for g in (glass,lit)}


def condenser():
    batch = Batch()
    f = Face(batch)
    f.box('dbd5c8',0,0,.36,1.27,.845,.54)
    f.box('b0afa4',0,.389,.36,1.32,.07,.57)
    f.rod(ink,(-.15,0,.62),(-.15,0,.646),.349,20)
    f.rod(base,(-.15,0,.64),(-.15,0,.681),.083,10)
    for i in range(-5,6):
        y = i*.058
        f.box('bcbcb1',-.15,y,.664,2*(.346**2-y*y)**.5,.023,.021)
    for s in sides:
        f.box(iron,s*.47,-.47,.355,.061,.055,.691)
        f.rod(iron,(s*.47,-.46,.53),(s*.47,-.82,.04),.025)
    for i in range(4):
        f.box(base,.402,.18-i*.071,.633,.218,.026,.014)
    f.rod(shade,(.615,-.2,.423),(.794,-.43,.14),.035)
    return batch.mesh('Cooling unit')


compressor = condenser()


def roof(faces, width, depth, height, main, group):
    # Four ruled planes meet at matching hip curves. Corners turn up before
    # the last tile course. Ridge strips follow the same points as the tiles.
    half = (width+2.34)*.5, (depth+2.34)*.5
    run = min(half)
    high = run*(.425 if main else .34)
    edge = .83 if main else .39
    for i,f in enumerate(faces):
        W,D = half[i%2], half[1-i%2]

        def profile(u,t):
            turn = max(0,1-((1-abs(u))*W)/2.8)**2
            y = height+.53 + high*(.80*t+.2*t*t) + edge*turn*(1-t)**4
            return (u*(W-run*t), y, 1.17-run*t)

        # Equal sampling of the slope keeps the ridge and roof coincident.
        count = max(12, int(W*2))
        for j in range(count):
            l, r = 2*j/count-1, 2*(j+1)/count-1
            for k in range(6):
                t, v = k/6, (k+1)/6
                pts = [profile(l,t), profile(r,t), profile(r,v), profile(l,v)]
                if pts[2]==pts[3]:
                    pts.pop()
                f.quad(tiles,pts,[(x/5.76,(1.17-d)*1.05/2.96) for x,_,d in pts])
            p,q = profile(l,0),profile(r,0)
            # Layered fascia and pale eave soffit.
            def strip(m,y0,y1,z0,z1):
                f.quad(m,[(x,h+y,d+z) for (x,h,d),y,z in
                          [(p,y0,z0),(q,y0,z0),(q,y1,z1),(p,y1,z1)]])
            strip(claret,-.14,.015,.012,.012)
            strip(red,-.22,-.14,-.065,.012)
            strip(stone,-.42,-.22,-.13,-.065)
            strip(ivory,-.42,-.42,-1.24,-.13)
            strip(shade,-.61,-.42,-1.24,-1.24)
            if j%3 == 1:
                f.box(ink,(p[0]+q[0])*.5,(p[1]+q[1])*.5-.435,.56,.32,.034,.21)
        for k in range(6):
            a,b = profile(1,k/6),profile(1,(k+1)/6)
            f.rod(claret,a,b,.134,8)
            f.rod(red,(a[0],a[1]+.09,a[2]),(b[0],b[1]+.09,b[2]),.082)
        if W>run and i<2:
            f.rod(claret,profile(-1,1),profile(1,1),.17,10)
            if main:
                tip = profile(0,1)
                x,y,v = tip
                for r,t,h in [(.35,-.07,.18),(.23,.11,.29),(.30,.40,.26),(.17,.66,.21),(.035,.87,.5)]:
                    f.rod(ink,(x,y+t,v),(x,y+t+h,v),r,10)


def threshold(f, east):
    b = f.box
    # Low pink terrazzo steps, three pairs of red doors, brass pulls.
    for i in range(4):
        b('c7ad96',0,.115+i*.119,1.63-i*.19,10.32,.17,3.34-i*.38)
        b(stone,0,.185+i*.119,3.32-i*.38,10.4,.066,.12)
    b(shade,0,2.42,.06,10.1,4.31,.25)
    for j in (-1,0,1):
        x = j*3.28
        b(ink,x,2.53,.224,2.94,3.99,.24)
        for side in sides:
            a = x+side*.697
            b(plum,a,2.06,.362,1.37,3.04,.12)
            b(lit if j==0 else glass,a,2.4,.436,1.166,2.08,.044)
            b(wood,a,2.1,.472,1.18,.079,.06)
            b(wood,a,2.4,.473,.07,2.14,.052)
            b(wood,a,1.01,.453,1.22,.091,.052)
            b(glass,a,4.04,.286,1.33,.77,.082)
            p = x+side*.19
            f.rod(bronze,(p,1.49,.536),(p,2.15,.536),.035)
            for h in (1.5,2.14):
                b(bronze,p,h,.497,.078,.091,.124)
        b(wood,x,3.66,.375,2.8,.13,.12)
        b(wood,x,4.04,.39,.071,.89,.09)
        # Projecting stone frames divide the two upper storeys into bays.
        for row in (1,2):
            y = 2.49+4.04*row
            b(ink,x,y,.093,3.14,3.12,.22)
            for k in [-1,0,1]:
                p = x+k*.95
                b(lit if (j+k+row)%4==0 else glass,p,y,.211,.901,2.71,.055)
                b(wood,p+.46,y,.27,.086,2.841,.095)
                b(wood,p,y+.66,.271,.99,.083,.11)
                b(wood,p,y-.42,.272,.99,.064,.095)
            b(wood,x,y+1.41,.255,3,.136,.103)
            b(wood,x,y-1.389,.255,3,.136,.103)
        b(stone,x,8.54,.232,3.27,1.26,.46)
        b(shade,x,8.54,.47,2.81,.92,.043)
        b('d6bf9f',x,8.54,.494,2.71,.827,.049)
        b(stone,x,4.65,1.02,3.36,.25,2.54)
        b(light,x,4.501,1.32,.74,.048,.324)
    for x in (-4.92,-1.64,1.64,4.92):
        b(stone,x,8.58,.475,.483,8.12,1.09)
        b(shade,x,2.55,.433,.49,4.4,.86)
        b(limestone,x,2.49,.89,.374,4.04,.072)
        if abs(x)<2:
            b(iron,x,3.71,.967,.299,.702,.118)
            b(light,x,3.71,1.046,.22,.578,.065)
    b(stone,0,12.46,.422,10.35,.416,1.17)
    # Stone rail with recessed name panel, shoulders and overhanging drip edge.
    b(shade,0,4.72,1.18,10.84,.36,2.59)
    b(limestone,0,4.907,1.22,11.09,.158,2.66)
    b(stone,0,5.53,2.255,10.65,1.23,.41)
    for x,w in [(0,4.38),(-3.807,2.57),(3.807,2.57)]:
        b(shade,x,5.52,2.482,w,.876,.078)
        b('dac5a8',x,5.52,2.529,w-.1,.746,.057)
    b(limestone,0,6.139,2.245,10.94,.163,.63)
    for s in sides:
        b(stone,s*5.128,2.55,1.411,.41,4.23,.61)
        for j in range(3):
            b(stone,s*5.128,4.04+j*.177,1.443+j*.14,.53,.18,.73+j*.33)
        b(stone,s*5.75,.464,1.62,1.69,.79,2.27)
        b(shade,s*5.75,.859,1.62,1.81,.212,2.41)
        b(ink,s*5.75,.974,1.62,1.48,.026,2.03)
        for row in range(3):
            x = s*5.82
            b(iron,x,2.24+row*4.04,.06,.078,4.08,.11)
    # West Hall has a pair of open casements on the upper landing.
    if not east:
        for s in sides:
            for h in (9.44,11.91):
                f.rod(wood,(s*2.97,h,.392),(s*2.36,h,1.257),.048)
            f.rod(wood,(s*2.36,9.44,1.257),(s*2.36,11.91,1.257),.047)
            f.rod(wood,(s*2.97,10.32,.392),(s*2.36,10.32,1.257),.036)


def wing(name,x,z,width,depth,angle,main=False):
    east = name.startswith('East')
    group = collection(name)
    body,trim,top = Batch(),Batch(),Batch()
    h = 16.76 if main else 12.72
    planes=[]
    for side in range(4):
        w,d = (width,depth) if side%2==0 else (depth,width)
        params = (x,z,angle+side*pi/2,d/2)
        f = Face(trim,*params)
        planes.append(Face(top,*params))
        # Leave a minimum overlap where the side wings meet.
        Face(body,*params).surface(brick,-w/2,w/2,.02,h+.052)
        f.box(base,0,.55,.015,w+.2,1.1,.175)
        f.box(stone,0,1.086,.074,w+.24,.15,.218)
        f.box(shade,0,h-.153,.085,w+.33,.22,.237)
        f.box(wood,0,h-.031,.134,w+.43,.131,.25)
        for s in sides:
            a = s*(w/2-.729)
            f.rod('5c4736',(a,.32,.15),(a,h-.21,.15),.087,9)
            f.rod(iron,(a,h-.21,.15),(a,h+.1,.87),.088,9)
            f.rod(iron,(a,.32,.15),(a,.136,.365),.091)
            for row in range(4 if main else 3):
                f.box(bronze,a,1.31+row*4.04,.13,.244,.095,.25)
        if main and side==0:
            threshold(f,east)
            for s in sides:
                for row in range(4):
                    link(windows[0,lit if row==int(east) else glass], group,
                         f.p(s*7.257,2.59+row*4.04,0),f.a)
                    if row<3 or (not east and s<0):
                        link(compressor,group,f.p(s*5.599,2.96+row*4.04,.028),f.a)
            for j in range(-2,3):
                link(windows[1 if j%2==0 else 2,glass],group,f.p(j*2.075,14.71,0),f.a)
            f.box(limestone,0,13.462,.238,10.74,.152,.4)
            continue
        count = max(3,round((w-1.8)/3.62))
        for j in range(count):
            u = ((j+.5)/count-.5)*(w-1.91)
            for row in range(4 if main else 3):
                y = 2.59+row*4.04
                g = lit if rng.random() < .37 else glass
                link(windows[1 if j%3 else 2,g],group,f.p(u,y,0),f.a)
                if 0<j<count-1 and j%3==1 and row>0:
                    link(compressor,group,f.p(u+1.71,y-.65,0),f.a)
    roof(planes,width,depth,h,main,group)
    for label,batch in [('Brickwork',body),('Stonework',trim),('Hip roof',top)]:
        link(batch.mesh(name+' / '+label),group)


# Keep the existing footprint and maintain both open-sided courts.
wing('West 1 - south entrance',-91.05,-265.8,19.5,18.6,.024,True)
wing('West 2 - lake',-127.3,-264.7,52.2,18.6,.024)
wing('West 3 - gallery',-89.4,-292.2,15.7,34.4,.024)
wing('West 4 - garden',-108.6,-317.4,51.6,17.2,.024)
wing('East 1 - south entrance',44.2,-271.8,19.4,19.2,.022,True)
wing('East 2 - lake',78.45,-272.5,48.8,19.2,.022)
wing('East 3 - gallery',42,-297.1,16.1,32.1,.022)
wing('East 4 - garden',59,-322,51.7,17.2,.022)

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.region_3d.view_location = (-91.05,265.8,9)
            space.region_3d.view_distance = 48
            space.region_3d.view_rotation = Vector((-7,32,-3)).to_track_quat('-Z','Y')

for dest in (GLB,SOURCE):
    dest.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)
bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',export_yup=True,
                          export_materials='EXPORT',export_gpu_instances=True,
                          export_vertex_color='MATERIAL',export_image_format='AUTO')
