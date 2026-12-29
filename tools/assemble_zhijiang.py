"""Blender 5.1 + Node.js, run after npm ci and building the five landmarks:
blender -b --factory-startup --python-exit-code 1 --python tools/assemble_zhijiang.py

The layout snapshot is read directly from Node. Source objects and packed
materials are appended locally. Coordinates in metres, +X east and +Y north.
"""
from collections import defaultdict
import json
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
import subprocess

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
models = ROOT/'models'
plan = json.loads(subprocess.check_output(['node', 'tools/zhijiang_layout.mjs'], cwd=ROOT))
rng = Random(1919)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
angle = plan['angle']
ox, oz = plan['origin']
terrace = plan['terrace']


def local(u, v, h):
    return (ox+u*cos(angle)+v*sin(angle), -oz+u*sin(angle)-v*cos(angle), h)


def folder(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


def add(group, name, data=None, origin=(0,0,0), rotation=0):
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.location = origin
    obj.rotation_euler.z = rotation
    return obj


def landmark(key, label):
    group = folder(label)
    info = plan['landmarks'][key]
    anchor = add(group, label, None, (info['x'], -info['z'], info.get('base', 0)), info['angle'])
    anchor.empty_display_size = 2
    source = models/('Zhijiang'+key.title()+'.blend')
    with bpy.data.libraries.load(str(source), link=False) as (src, dst):
        dst.objects = src.objects
    for obj in dst.objects:
        if obj and obj.type not in ('CAMERA', 'LIGHT'):
            group.objects.link(obj)
            if not obj.parent:
                obj.parent = anchor
    assert len(group.objects)>1, label


for key, label in zip(('clock','hall','chapel','bridge','gate'),
                      ('01 钟楼 · 同怀堂','02 主楼 · 慎思堂','03 小礼堂 · 都克堂','04 情人桥','05 之江正门')):
    landmark(key, label)

landscape = folder('06 月轮山与钱塘江')
wings = folder('07 教学楼与宿舍')
paths = folder('08 道路和庭院')
fields = folder('09 体育场')
woods = folder('10 林地 · 编辑顶点调整树位')
views = folder('11 相机和日光')
materials = {}


def color(code):
    if code not in materials:
        m = bpy.data.materials.new('之江 · '+code)
        m.diffuse_color = tuple((v/255)**2.2 for v in bytes.fromhex(code))+(1,)
        m.roughness = .27 if code in ('408688', '247774') else .86
        m.use_nodes = True
        shader = m.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = m.diffuse_color
        shader.inputs['Roughness'].default_value = m.roughness
        materials[code] = m
    return materials[code]


class Model:
    def __init__(self):
        self.v, self.f, self.slots, self.palette = {}, [], [], {}

    def face(self, code, pts):
        self.f.append([self.v.setdefault(tuple(p), len(self.v)) for p in pts])
        self.slots.append(self.palette.setdefault(code, len(self.palette)))

    def box(self, code, x, y, h, w, d, height):
        pts = [(x+i*w/2,y+j*d/2,h+k*height/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
        for ids in [(4,5,7,6),(0,2,3,1),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]:
            self.face(code, [pts[i] for i in ids])

    def ring(self, code, a, b):
        for i in range(len(a)):
            self.face(code, [a[i-1], a[i], b[i], b[i-1]])

    def disk(self, code, x, y, h, radius, height, n=36):
        a, b = [[(x+radius*cos(i*tau/n), y+radius*sin(i*tau/n), z)
                 for i in range(n)] for z in (h, h+height)]
        self.face(code, b)
        self.ring(code, a, b)

    def blob(self, code, x, y, z, r, h):
        # Irregular crowns for the distant wooded ridges.
        a = rng.random()*tau
        top, foot = (x,y,z+h), (x,y,z-h)
        rings = [[(x+r*cos(a+i*tau/6), y+r*sin(a+i*tau/6), z+h*(s*.43+rng.uniform(-.21,.2)))
                  for i in range(6)] for s in (-1,1)]
        self.ring(code, *rings)
        for i in range(6):
            self.face(code, [rings[0][i], rings[0][i-1], foot])
            self.face(code, [rings[1][i-1], rings[1][i], top])

    def build(self, group, name, origin=(0,0,0), rotation=0):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(list(self.v), [], self.f)
        for code in self.palette:
            mesh.materials.append(color(code))
        mesh.polygons.foreach_set('material_index', self.slots)
        mesh.update()
        return add(group, name, mesh, origin, rotation)


def terrain():
    us, vs = plan['us'], plan['vs']
    verts = [local(u,v,h-.018) for v,row in zip(vs,plan['heights']) for u,h in zip(us,row)]
    n = len(us)
    faces = [(i,i+n,i+n+1,i+1) for i in range(len(verts)-n) if i%n<n-1]
    mesh = bpy.data.meshes.new('月轮山')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(color('809756'))
    mesh.materials.append(color('506d3c'))
    mesh.materials.append(color('bcb297'))
    mesh.polygons.foreach_set('material_index', [
        2 if 94<v<155 else 1 if v < -184 else 0 for v in vs[:-1] for _ in us[:-1]])
    mesh.polygons.foreach_set('use_smooth', [True]*len(faces))
    mesh.update()
    add(landscape, '台地、山脊与湖床', mesh)
    for name, points, h, tone in [('钱塘江',plan['river'],.035,'408688'),
                                  ('情人湖',plan['shore'],terrace-2.3,'247774')]:
        m = Model()
        pts = [(x,-z,h) for x,z in points]
        if sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(pts,pts[1:]+pts[:1])) < 0:
            pts.reverse()
        m.face(tone, pts)
        m.build(landscape, name)
    # A millimetric vertical offset per ribbon keeps coplanar junctions from
    # self-shadowing in Cycles. The painted road takes priority at crossings.
    sequence = 0
    for road in plan['roads']:
        m = Model()
        walk = road['role']=='walk'
        for strip in road['strips']:
            sequence += 1
            lift = (.04 if walk else .122) + sequence*.00042
            last = None
            for row in strip:
                line = [(x,y,z+lift) for x,y,z in row]
                if last:
                    for i in range(2):
                        m.face('cbc5b1' if walk else '6a716e', [last[i],line[i],line[i+1],last[i+1]])
                last = line
        if m.f:
            m.build(paths, road['name'] or ('步道' if walk else '校道'))
    for b in plan['parking']:
        m = Model()
        m.box('a5a69c', 0, 0, 0, b['w'], b['d'], .06)
        m.build(paths, b['name'], (b['x'],-b['z'],b.get('base',0)), b['angle'])


def building(b):
    m = Model()
    w, d, style = b['w'], b['d'], b['style']
    level = 4.65 if style=='library' else 6.4 if b['floors']==1 else 3.68
    h = level*b['floors']+.8
    wall = 'efe1c3' if style=='white' else rng.choice(['af543b','aa4930','b95c45','bb6746'])
    trim = 'e6d9bc'
    m.box(wall, 0,0,h/2,w,d,h)
    base = b['base']-b['low']+1.35
    m.box('948b79', 0,0,.8-base/2,w+.24,d+.24,base)
    m.box(trim, 0,0,h,w+1.32,d+1.32,.42)
    if style != 'modern':
        x, y, z = w/2+.78, d/2+.78, h+.21
        p, q, r, s = (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)
        a, c = [(k*max(0,x-y), k*max(0,y-x), z+min(w,d)*.25) for k in (-1,1)]
        faces = ([[p,q,c,a],[q,r,c],[r,s,a,c],[s,p,a]] if x>y else
                 [[p,q,a],[q,r,c,a],[r,s,c],[s,p,a,c]])
        for face in faces:
            m.face('9d4231',face)
    for k in range(b['floors']):
        for s in (-1,1):
            for i in range(round(w/3.8)):
                x = (i+.5)*w/round(w/3.8)-w/2
                if k==0 and s<0 and abs(x)<1.52:
                    continue
                z = (.54+k)*level+.59
                m.box('354b4c',x,s*(d/2+.035),z,1.74,.11,2.06)
                m.box(trim,x,s*(d/2+.088),z-1.05,2.04,.24,.121)
                m.box('632f23',x,s*(d/2+.105),z,.084,.074,2.1)
            for i in range(round(d/4)):
                y = (i+.5)*d/round(d/4)-d/2
                m.box('3d5151',s*(w/2+.035),y,(.54+k)*level+.59,.112,1.52,2)
    m.box('633123',0,-d/2,1.65,2.68,.33,3.3)
    m.box(trim,0,-d/2-1,3.54,5,2.6,.39)
    for s in (-1,1):
        m.box(trim,s*1.98,-d/2-1.9,1.8,.32,.32,3.62)
    m.build(wings, b['name'] or '附属楼', (b['x'],-b['z'],b['base']), b['angle'])


def courtyard():
    m = Model()
    for v,h,d,post in plan['steps']:
        m.box('c5bdaa',0,-v,h-.45,7.2,d,.9)
        for s in (-1,1):
            m.box('968f7f',s*3.55,-v,h-.19,.38,d,1.42)
            m.box('decfb5',s*3.55,-v,h+.51,.46,d,.119)
            if post:
                m.box('b8aa92',s*3.55,-v,h+.53,.47,.47,1.08)
                m.box('ede2c8',s*3.55,-v,h+1.09,.55,.55,.14)
    m.build(paths, '钟楼南阶 · 四段七十二级', local(0,0,0), angle)
    m = Model()
    m.box('8ea758',0,38,0,63,54,.012)
    for h,r,d,tint in [(.07,5.3,.05,'bdb4a2'),(.12,3.32,.24,'94846b'),(.36,3.45,.11,'e1d4b8'),
                       (.47,3.18,.1,'5a713c'),(.57,.28,1.13,'6d5135')]:
        m.disk(tint,0,32,h,r,d)
    for i in range(240):
        a = i*2.4
        r = 3.02*((i+1)/240)**.5
        m.blob(rng.choice(['56702c','ecbd5b','b74738','638434']),r*cos(a),32+r*sin(a),.63,.205,.21)
    for i in range(15):
        a = i*tau/15
        m.blob('42612f',.87*cos(a),32+.87*sin(a),1.65,.54,.51)
    m.build(paths, '十字草坪与圆形花坛', local(0,0,terrace), angle)


def sports(b):
    m = Model()
    line = 'fff5d7'
    if b['kind']=='soccer':
        def track(r, z):
            return [(s*36+r*cos(i*pi/32), r*sin(i*pi/32), z)
                    for s,start in [(1,-16),(-1,16)] for i in range(start,start+33)]
        m.face('b86046',track(39,.07))
        m.face('68964e',track(31,.088))
        for i in range(7):
            r=31+1.26*i
            m.ring(line, track(r+.102,.103), track(r,.103))
        for s in (-1,1):
            m.box(line,s*49,0,.111,.139,51,.043)
            m.box(line,0,s*25.5,.111,98,.139,.043)
        m.box(line,0,0,.111,.132,51,.043)
        m.ring(line, track_circle(8.14), track_circle(8))
    else:
        tennis = b['kind']=='tennis'
        w,d = (10.97,23.77) if tennis else (15,28)
        m.box('497c72' if tennis else 'bd6548',0,0,.03,b['w'],b['d'],.1)
        for s in (-1,1):
            m.box(line,0,s*d/2,.095,w,.094,.025)
            m.box(line,s*w/2,0,.095,.094,d,.025)
            if tennis:
                m.box(line,s*4.115,0,.095,.085,d,.025)
                m.box(line,0,s*6.4,.095,8.23,.09,.025)
                m.box('efe4d3',s*6,0,.62,.09,.09,1.22)
            else:
                m.box('788c70',0,s*11.18,.093,4.9,5.59,.018)
                m.box('425351',0,s*14.52,1.87,.17,.17,3.72)
                m.box(line,0,s*13.9,3.66,1.83,.146,1.08)
        if tennis:
            m.box('364f48',0,0,.56,12,.044,1)
            m.box(line,0,0,1.06,12,.075,.061)
        else:
            m.ring(line, track_circle(1.9), track_circle(1.8))
            m.box(line,0,0,.1,w,.09,.04)
    m.build(fields,b['name'],(b['x'],-b['z'],0),b['angle'])


def track_circle(r):
    return [(r*cos(tau*i/32),r*sin(tau*i/32),.134) for i in range(32)]


def forest():
    # Vertex parenting keeps several thousand trees editable as a few
    # point meshes. Each parent has one locally modelled tree as its child.
    groups = defaultdict(list)
    for x,y,z,h in plan['trees']:
        groups[(round(h/2)*2,rng.randrange(3))].append((x,y,z))
    for (height,k), xyz in groups.items():
        mesh = bpy.data.meshes.new('林冠点位')
        mesh.from_pydata(xyz, [], [])
        mesh.update()
        sites = add(woods, f'山林 {height}m · {k}', mesh)
        sites.instance_type = 'VERTS'
        sites.show_instancer_for_render = False
        sites.show_instancer_for_viewport = False
        m = Model()
        m.disk('664831',0,0,-.8,.26,height*.72,6)
        tint = ['3e683d','658542','527448'][k]
        m.blob(tint, 0,0,height*.68,height*.321,height*.34)
        for j in range(3):
            a = (j+.24*k)*tau/3
            m.blob(tint,.219*height*cos(a),.219*height*sin(a),height*.566,height*.206,height*.224)
        m.build(woods,'香樟').parent = sites


def camera(name, eye, target, scale):
    data = bpy.data.cameras.new(name)
    data.type = 'ORTHO'
    data.ortho_scale = scale
    data.clip_end = 5000
    obj = add(views, name, data, local(*eye))
    obj.rotation_euler = (Vector(local(*target))-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj


terrain()
for b in plan['buildings']:
    if b['style'] not in plan['landmarks']:
        building(b)
courtyard()
for b in plan['sports']:
    sports(b)
forest()
overview = camera('全景 · 钱塘江畔',(-214,795,1000),(-160,-81,0),1170)
scene.camera = camera('近景 · 钟楼与慎思堂',(132,180,178),(0,-45,12),222)
sun = bpy.data.lights.new('午后', 'SUN')
sun.energy, sun.angle, sun.color = 2.85,.12,(1,.903,.73)
obj = add(views,'午后日光',sun,local(-120,150,210))
obj.rotation_euler = (Vector(local(0,0,0))-obj.location).to_track_quat('-Z','Y').to_euler()
scene.world = bpy.data.worlds.new('漫射天光')
scene.world.color = (.55,.65,.79)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_x,scene.render.resolution_y = 1920,1080
scene.view_settings.view_transform = 'Standard'
scene['Source'] = 'Map data © OpenStreetMap contributors, ODbL · https://www.openstreetmap.org/copyright'
scene['Layout'] = '之江校区示意模型 · 建筑尺寸及坡度为目视估计。地标集合内空物体用于整体移动。'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.clip_end = 5000
            space.region_3d.view_location = local(0,-45,12)
            space.region_3d.view_distance = 161
            space.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
bpy.ops.file.pack_all()
assert not [i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
bpy.ops.wm.save_as_mainfile(filepath=str(models/'ZhijiangCampus.blend'),compress=True,relative_remap=False)
