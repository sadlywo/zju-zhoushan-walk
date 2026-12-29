"""Create a linked assembly for reviewing the Zhoushan landmarks in Blender.

Install the project's Node dependencies, keep the nine source blends beside
the output, then run from the repository root:
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/build_zhoushan_campus.py

All coordinates in metres. X is east, Y north, Z up. The underlying building
shells and road context are a simplified snapshot of the browser scene, not a
survey or a copy of the game. Regenerate after changing its layout in JS.
"""
from collections import defaultdict
from functools import lru_cache
import json
from math import atan2, ceil, cos, hypot, pi, sin, tau
from pathlib import Path
import subprocess

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT/'models'
OUTPUT = MODELS/'ZhoushanCampus.blend'
# Reuse the live application's dimensions and facade openings. No DOM, canvas
# or GPU required. This only runs at generation time, never on opening Blender.
SNAPSHOT = r"""
import fs from 'node:fs'
import * as T from 'three'
import {architecture} from './src/architecture.js'
import {makeKit} from './src/kit.js'
import {ground, northCampusRoutes} from './src/grounds.js'
import {towerSite} from './src/lighthouse.js'
import {buildLibrarySteps} from './src/librarySteps.js'
import {donghaiGround} from './src/donghai.js'
import {buildStadium, stadiumTerrain, stadiumApron,STRAIGHT, INNER, LANE, TRACK_Y} from './src/stadium.js'
import {eastGate, zhoushanPerimeter} from './src/perimeter.js'
import {northPoint} from './src/northGate.js'
import {trailPath} from './src/towerTrail.js'
const data = northCampusRoutes(JSON.parse(fs.readFileSync('src/osm.json', 'utf8')))
const scene = new T.Scene()
const mat = color => new T.MeshLambertMaterial({color})
const kit = makeKit(scene, null, {brick: mat(0xb46950), stone: mat(0xc5c0b5),
                                glass: mat(0x415764), tiles: new T.Texture()})
kit.sign = kit.poster = ()=>{}
const boxes = [], cylinders = []
const color = m => m?.map === kit.tiles ? 0x464c55 : m?.color?.getHex() ?? m ?? 0xbcb4a1
// Omit the street elevations across the intersection, beyond the board.
const [cx,cz]=northPoint(0,0), [dx,dz]=northPoint(0,1)
const offsite = (x,z)=>x>70 && z < -215 && (x-cx)*(dx-cx)+(z-cz)*(dz-cz)<-28
const roof=kit.roof
kit.roof = (x,y,z,...rest)=>{if(!offsite(x,z))roof(x,y,z,...rest)}
kit.box = (x,y,z,w,h,d,m,a=0) => {
    if (offsite(x,z) || Math.max(w*h,w*d,h*d) < .51 || Math.min(w,h,d) < .028) return
    boxes.push([x,y,z,w,h,d,color(m),a])
}
kit.cylinder = (x,y,z,r,b,h,c,n=24) => {
    if(Math.max(r,b)*h > .24 || r>.51) cylinders.push([x,y,z,r,b,h,color(c),n])
}
const entries=architecture(kit,data,ground,{}, {getObjectByName:key=>key==='living'||key==='library'})
eastGate(kit)
buildLibrarySteps(kit)
buildStadium(kit)
donghaiGround(kit,{add(){}})
// Cut the board to the campus perimeter, retaining the gate forecourts and
// the southern approach across Haitian Avenue to the Donghai site.
const {paths,rails}=zhoushanPerimeter(data.boundary)
const outline=[...paths[0].slice(0,-2),...rails[0].slice(1),...paths[3].slice(1),
    ...rails[1].slice(0,-1).reverse(),...paths[1].slice(3,-1),[476,29],[476,-11],
    ...paths[2].slice(1),...rails[2].slice(1,-1).reverse()]
const board = new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
board.holes = stadiumTerrain(1140).parameters.shapes.holes
kit.mesh(new T.ShapeGeometry(board).rotateX(-Math.PI/2).translate(0,-.008,0),mat(0x95a77e))
kit.mesh(stadiumApron(),mat(0xc1bba6))
kit.finish()
const faces=[]
const c = new T.Color(), p = new T.Vector3()
for(const object of scene.children) {
    // Keep all visible roof planes, steps and structural surfaces. Detailed
    // source objects are linked separately, never imported from their GLBs.
    if (object.isInstancedMesh) continue
    const g = object.geometry, pos = g.attributes.position, rgb = g.attributes.color
    const indices = g.index?.array
    object.updateMatrixWorld()
    for(let i=0; i<(indices?.length ?? pos.count); i+=3) {
        const a = rgb ? c.fromBufferAttribute(rgb, indices?.[i] ?? i).getHex() : color(object.material)
        const xyz = [a]
        for(let j=i;j<i+3;j++) {
            p.fromBufferAttribute(pos,indices?.[j] ?? j).applyMatrix4(object.matrixWorld)
            xyz.push(p.x,-p.z,p.y)
        }
        faces.push(xyz)
    }
}
const {x,z}=towerSite
const roads=data.roads.filter(r=>r.role!=='city')
const hill=[]
for(let j=-34;j<=34;j++)for(let i=-39;i<=39;i++)
    hill.push(ground(x+i*2,z+j*2))
console.log(JSON.stringify({boxes,cylinders,faces,paths,roads,entries,trailPath,hill,outline,
    tower:[x,-z,ground(x,z)],track:[STRAIGHT,INNER,LANE,TRACK_Y],sports:data.sports}))
"""
plan = json.loads(subprocess.check_output(['node', '--input-type=module'],
                                          input=SNAPSHOT.encode('utf8'), cwd=ROOT))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.name = '浙江大学舟山校区 · 总装'
scene['地图数据'] = '© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright'
scene['浏览'] = '时间轴帧 1 至 8 切换相机。01 至 09 为链接的精模，10 至 12 为简化环境。'
scene['坐标'] = '米，X 向东，Y 向北，Z 向上。位置取自项目场景，非实测。'


def group(name):
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col


def attach(col, name, data=None, xyz=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    col.objects.link(obj)
    obj.location = xyz
    return obj


def link(file, label, location=(0, 0, 0)):
    path = MODELS/(file+'.blend')
    wrapper = group(label)
    # Source collections remain editable in their own files. The lake has
    # objects at scene root, so link those objects directly into a collection.
    source = bpy.data.collections.new(file+' · 引用')
    with bpy.data.libraries.load(str(path), link=True) as (src, dst):
        names = set(src.objects)
        if src.collections:
            dst.collections = src.collections
        else:
            dst.objects = src.objects
    for child in dst.collections:
        source.children.link(child)
    for obj in dst.objects:
        if obj and obj.type not in ('LIGHT', 'CAMERA') and not obj.hide_render:
            source.objects.link(obj)
    missing = names.difference(o.name for o in source.all_objects)
    if missing.difference({'Basin - estimated depth'}):
        raise ValueError(f'Unlinked geometry in {path.name}: {missing}')
    assert len(source.all_objects), file
    obj = attach(wrapper, label, xyz=location)
    obj.empty_display_size = 1.5
    obj.instance_type = 'COLLECTION'
    obj.instance_collection = source
    obj['源文件'] = '//'+path.name


for i, (file, label) in enumerate((
    ('ZhoushanGates', '南门、北门、东门与求是牌坊'),
    ('ZhoushanLibrary', '图书馆与学生活动中心'),
    ('ZhoushanCourts', '行政、教学与科研院落'),
    ('ZhoushanHalls', '实验场馆与体育馆'),
    ('ZhoushanLiving', '宿舍、校医院与知味馆'),
    ('ZhoushanInnovation', '东海实验室与科研楼'),
    ('ZhoushanHeritage', '山亭与历史建筑'),
    ('Qizhen', '启真塔'),
    ('QizhenLake', '启真湖'),
), 1):
    link(file, f'{i:02} · {label}', plan['tower'] if file == 'Qizhen' else (0, 0, 0))

shell = group('10 · 建筑衬底 · 浏览器模型简化快照')
terrain = group('11 · 场地、山体与道路')
sports = group('12 · 下沉田径场和球场')
views = group('13 · 日光与相机')


@lru_cache(None)
def material(rgb):
    m = bpy.data.materials.new(f'总装 · {rgb:06x}')
    m.diffuse_color = tuple((((rgb>>i) & 255)/255)**2.2 for i in (16, 8, 0)) + (1,)
    node = m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = m.diffuse_color
    node.inputs['Roughness'].default_value = .29 if rgb == 0x415764 else .78
    return m


class Context:
    def __init__(self):
        self.vertices, self.faces, self.slots, self.materials = [], [], [], {}

    def face(self, rgb, points):
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.append(tuple(range(start, len(self.vertices))))
        self.slots.append(self.materials.setdefault(rgb, len(self.materials)))

    def box(self, x, y, z, w, h, d, rgb, angle=0):
        start = len(self.vertices)
        s, c = sin(angle), cos(angle)
        self.vertices.extend((x+u*c+v*s, -z+u*s-v*c, y+a)
                             for v in (-d/2, d/2) for a in (-h/2, h/2) for u in (-w/2, w/2))
        for ids in ((0, 1, 5, 4), (2, 6, 7, 3), (4, 5, 7, 6),
                    (1, 0, 2, 3), (0, 4, 6, 2), (5, 1, 3, 7)):
            self.faces.append(tuple(start+i for i in ids))
        self.slots.extend([self.materials.setdefault(rgb, len(self.materials))]*6)

    def build(self, col, label):
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(self.vertices, [], self.faces)
        for rgb in self.materials:
            mesh.materials.append(material(rgb))
        mesh.polygons.foreach_set('material_index', self.slots)
        mesh.update()
        if mesh.validate(verbose=True):
            raise ValueError(label)
        attach(col, label, mesh)


def buildings():
    blocks = defaultdict(Context)
    for b in plan['boxes']:
        blocks[int((b[0]+400)//150), int((b[2]+550)//150)].box(*b)
    # Glazing behind the portal openings at ground level; the game generates
    # moving leaves and interior equipment separately from the outer shell.
    for e in plan['entries']:
        if e['kind'] in ('tower', 'gate'):
            continue
        x, z, a, h = e['x'], e['z'], e['rot'], e['base']
        m = blocks[int((x+400)//150), int((z+550)//150)]
        height = 2.98 if e['kind'] == 'market' else 3.92
        span = 2*e['half']
        m.box(x-.066*sin(a), h+height/2, z-.066*cos(a), span, height, .08, 0x415764, a)
        for j in range(1, ceil(span/1.92)):
            u = span*(j/ceil(span/1.92)-.5)
            m.box(x+u*cos(a), h+height/2, z-u*sin(a), .086, height, .095, 0x283d44, a)
    for (i, j), m in sorted(blocks.items()):
        m.build(shell, f'建筑体块 {i} · {j}')
    m = Context()
    for x, y, z, r, b, h, c, n in plan['cylinders']:
        low, high = [[(x+t*cos(tau*i/n), -z+t*sin(tau*i/n), a) for i in range(n)]
                     for t, a in ((b, y-h/2), (r, y+h/2))]
        for i in range(n):
            m.face(c, (low[i-1], low[i], high[i], high[i-1]))
        m.face(c, high)
    for c, *points in plan['faces']:
        m.face(c, (points[i:i+3] for i in (0, 3, 6)))
    m.build(shell, '屋顶、踏步、地面与看台')


def site():
    m = Context()
    for i, (x, z) in enumerate(plan['outline']):
        a, b = plan['outline'][i-1]
        for top, bottom, rgb in ((-.008, -1.58, 0xc1b9a4), (-1.58, -5.6, 0x566665)):
            m.face(rgb, [(x, -z, top), (a, -b, top), (a, -b, bottom), (x, -z, bottom)])
    m.build(terrain, '校界 · 沙盘基座')
    x, y, h = plan['tower']
    hill = bpy.data.meshes.new('启真塔山体')
    pts = [(x+(n % 79-39)*2, y-(n//79-34)*2, height-.025)
           for n, height in enumerate(plan['hill'])]
    faces = [(i, i+79, i+80, i+1) for i in range(len(pts)-79) if i % 79 != 78]
    hill.from_pydata(pts, [], faces)
    hill.materials.append(material(0x789360))
    hill.polygons.foreach_set('use_smooth', [True]*len(faces))
    hill.update()
    attach(terrain, '塔山 · 与游戏相同的标高', hill)

    def grade(u, v):
        r = hypot((u-x)/77, (v+y)/68)
        t = min(1, max(0, (r-.105)/.895))
        return h*(1-t*t*(3-2*t))

    # Follow the tower hill by resampling polylines, rather than drawing a
    # horizontal path through it. Offsets are in metres from the central axis.
    def ribbon(points, width, lift, rgb):
        last = None
        for (a, b), (c, d) in zip(points, points[1:]):
            length = hypot(c-a, d-b)
            if length < .001:
                continue
            n = ceil(length/2.5)
            du, dv = (d-b)*width/length/2, (a-c)*width/length/2
            for i in range(0 if not last else 1, n+1):
                u, v = a+(c-a)*i/n, b+(d-b)*i/n
                row = [(r, -s, grade(r, s)+lift) for r, s in ((u-du, v-dv), (u+du, v+dv))]
                if last:
                    m.face(rgb, (last[0], row[0], row[1], last[1]))
                last = row

    m = Context()
    for i, road in enumerate(plan['roads']):
        w = 9.6 if road['role'] == 'main' else road['width']
        path = road['points']
        if road['role'] == 'walk':
            for walk in ([path[:12], path[15:]] if road['id'] == 543898950 else [path]):
                ribbon(walk, w, .092 + i*.00041, 0xd4c4a8)
            continue
        ribbon(path, w+3.97, .011+i*.00064, 0xcac5b6)
        ribbon(path, w, .035+i*.00065, 0x707982)
    ribbon(plan['trailPath'], 2.72, .124, 0xd3c8ae)
    for path in plan['paths']:
        for (a, b), (c, d) in zip(path, path[1:]):
            m.box((a+c)/2, .758, (b+d)/2, hypot(c-a, d-b), 1.548, .5, 0x966b54, atan2(b-d, c-a))
    for i, (u, v, w, d) in enumerate(((-3, 302, 61, 48), (-4, 245, 32, 7),
                                      (-3, 47, 79, 26), (0, -45, 30, 22), (79, 5, 96, 42),
                                      (-4, 215, 16, 19), (-4, 126, 18, 9), (225, 115, 29, 25),
                                      (127.4, 257.52, 32.8, 25.3), (437, 9, 21.4, 34))):
        m.box(u, -.025+i*.001, v, w, .066, d, 0xcbc5b5 if i else 0x80898c)
    m.build(terrain, '入口广场、轴线、校内道路与登塔步道')


def fields():
    m = Context()
    straight, inner, lane, level = plan['track']
    for field in plan['sports']:
        x, z, a = field['x'], field['z'], field['angle']
        if field['kind'] != 'soccer':
            tone = {'basketball': 0xa8624b, 'tennis': 0x3a8891, 'volleyball': 0xa67462}[field['kind']]
            m.box(x, .016, z, field['w'], .077, field['d'], tone, a)
            continue

        def arc(radius, height):
            return [(x+u*cos(a)+v*sin(a), -z+u*sin(a)-v*cos(a), height) for sign in (1, -1)
                    for i in range(-24, 25) for u, v in
                    [(sign*(straight+radius*cos(pi*i/48)), sign*radius*sin(pi*i/48))]]

        m.face(0xaf543b, reversed(arc(inner+8*lane+.19, level)))
        m.face(0x668e50, reversed(arc(inner, level+.01)))
        for j in range(9):
            lo, hi = (arc(inner+lane*j+r, level+.021) for r in (-.058, .058))
            for k in range(len(lo)):
                m.face(0xf1e6d9, (hi[k], hi[k-1], lo[k-1], lo[k]))
        for sign in (-1, 1):
            u, v = 50*sign, 32*sign
            m.box(x+u*cos(a), level+.014, z-u*sin(a), .125, .026, 64, 0xe4ead2, a)
            m.box(x+v*sin(a), level+.014, z+v*cos(a), 100, .026, .125, 0xe4ead2, a)
    m.build(sports, '运动场 · 田径八道与球场')


def camera(frame, title, location, target, width):
    name = f'{frame} · {title}'
    lens = bpy.data.cameras.new(name)
    lens.type = 'ORTHO'
    lens.ortho_scale = width
    lens.clip_end = 4000
    obj = attach(views, name, lens, location)
    obj.rotation_euler = (Vector(target)-Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    marker = scene.timeline_markers.new(name, frame=frame)
    marker.camera = obj
    return obj


def presentation():
    daylight = bpy.data.lights.new('东南日光', 'SUN')
    daylight.energy = 2.34
    daylight.angle = .17
    sun = attach(views, daylight.name, daylight, (620, -480, 770))
    sun.rotation_euler = Vector((-620, 480, -770)).to_track_quat('-Z', 'Y').to_euler()
    scene.world = bpy.data.worlds.new('散射天光')
    scene.world.color = (.66, .746, .845)
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value = (.65, .748, .83, 1)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.render.resolution_x, scene.render.resolution_y = 2200, 1760
    scene.frame_end = 8
    scene.camera = camera(1, '校园鸟瞰', (704, -962, 964), (24, -40, 4), 976)
    camera(2, '南门、求是牌坊与中轴', (145, -466, 144), (3, -200, 9), 284)
    camera(3, '图书馆与行政教学区', (225, -389, 203), (28, -8, 12), 222)
    camera(4, '启真塔、启真湖与亭阁', (488, -504, 184), (186, -164, 14), 277)
    camera(5, '实验场馆与海工楼', (-379, -428, 223), (-163, -156, 11), 282)
    camera(6, '田径场、体育馆与知味馆', (382, -233, 279), (135, 133, 4), 361)
    camera(7, '宿舍、校医院与北门', (243, 80, 203), (52, 356, 6), 317)
    camera(8, '东海实验室', (-162, -181, 128), (19, -430, 12), 228)
    scene.frame_set(1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = 'MATERIAL'
            view.clip_end = 4000
            view.region_3d.view_location = (24, -40, 4)
            view.region_3d.view_distance = 816
            view.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
            view.region_3d.view_perspective = 'CAMERA'
            view.region_3d.view_camera_zoom = 16


buildings()
site()
fields()
presentation()
bpy.context.view_layer.update()
assert len(bpy.data.libraries) == 9
for lib in bpy.data.libraries:
    lib.filepath = '//'+Path(lib.filepath).name
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=False)
