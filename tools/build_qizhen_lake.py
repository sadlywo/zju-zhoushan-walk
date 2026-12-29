"""Rebuild the editable site and the runtime mesh in Blender 5, in metres.
blender -b --factory-startup -P tools/build_qizhen_lake.py
The shoreline follows the project's OSM ring. Depths, plantings and amenities
are artistic reconstructions. +X is east, north is +Y in Blender, -Z in Three.
"""
import bpy
import json
from pathlib import Path
from math import pi, tau, sin, cos, atan2, hypot, ceil
from mathutils import Vector, geometry
from random import Random

ROOT = Path(__file__).resolve().parents[1]
ring = json.loads((ROOT/'src/osm.json').read_text('utf8'))['water'][0]['points']
sites = json.loads((ROOT/'src/lakeSites.json').read_text('utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
rng = Random(347)
rand = rng.uniform
V = lambda x, y, z: Vector((x, y, z))
up = V(0, 1, 0)
def xyz(p):
    return (p.x, -p.z, p.y)

def color(s):
    return [int(s[i:i+2], 16)/255 for i in (0, 2, 4)] + [1]

class Layer:
    def __init__(self, name):
        self.name, self.v, self.f, self.c = name, [], [], []

    def face(self, points, tint):
        i = len(self.v)
        self.v.extend(map(xyz, points))
        self.f.append(tuple(range(i, len(self.v))))
        self.c.extend([tint]*len(points) if isinstance(tint, str) else tint)

    def finish(self):
        m = bpy.data.meshes.new(self.name)
        m.from_pydata(self.v, [], self.f)
        m.update()
        ob = bpy.data.objects.new(self.name, m)
        scene.collection.objects.link(ob)
        mat = bpy.data.materials.new(self.name)
        mat.use_nodes = True
        t = mat.node_tree
        shader = t.nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value = .77
        if self.c:
            a = m.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
            for row, c in zip(a.data, self.c):
                row.color_srgb = color(c)
            node = t.nodes.new('ShaderNodeVertexColor')
            node.layer_name = 'Color'
            node.location = (-300, 250)
            t.links.new(node.outputs['Color'], shader.inputs['Base Color'])
        else:
            mat.diffuse_color = (.047, .29, .32, 1)
            shader.inputs['Base Color'].default_value = mat.diffuse_color
            shader.inputs['Roughness'].default_value = .22
        m.materials.append(mat)
        return ob

def box(layer, p, size, tint, angle=0):
    w, h, d = (v/2 for v in size)
    right = V(cos(angle), 0, -sin(angle))*w
    front = V(sin(angle), 0, cos(angle))*d
    q = [p+u*right+v*front-up*h for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]]
    r = [a+up*2*h for a in q]
    layer.face(r, tint)
    layer.face(q[::-1], tint)
    for j in range(4):
        layer.face([q[j-1],q[j],r[j],r[j-1]], tint)

def tube(layer, a, b, radius, tint, n=8, tip=None):
    axis = (b-a).normalized()
    u = axis.cross(up if abs(axis.y) < .94 else V(1,0,0)).normalized()
    v = axis.cross(u)
    dirs = [u*cos(i*tau/n) + v*sin(i*tau/n) for i in range(n)]
    s, e = [a+d*radius for d in dirs], [b+d*(radius if tip is None else tip) for d in dirs]
    for i in range(n):
        layer.face([s[i-1],s[i],e[i],e[i-1]], tint)
    layer.face(e, tint)
    layer.face(s[::-1], tint)

# Constrained Delaunay triangulation retains the exact concave lake boundary.
# Bake a depth coordinate into UV.x for the real-time water material.
def inside(x,z):
    hit = False
    for i,(a,b) in enumerate(ring):
        c,d = ring[i-1]
        if (b>z)!=(d>z) and x < a+(z-b)*(c-a)/(d-b):
            hit = not hit
    return hit

def shore(x,z):
    nearest = 1000
    for i,(a,b) in enumerate(ring):
        c,d = ring[i-1]
        u,v = c-a,d-b
        f = max(0,min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v)))
        nearest = min(nearest, hypot(x-a-u*f,z-b-v*f))
    return nearest

verts = [Vector((x,-z)) for x,z in ring]
for i in range(108):
    for j in range(176):
        x = 178+i*.75+rand(-.2,.2)
        z = 126+j*.77+rand(-.2,.2)
        if inside(x,z) and (i%3==j%3==0 or shore(x,z)<4.3):
            verts.append(Vector((x,-z)))
points,_,faces,*_ = geometry.delaunay_2d_cdt(verts, [], [list(range(len(ring)))], 1, .00001)
surface = Layer('QizhenWater')
surface.v = [(x,y,.072) for x,y in points]
surface.f = faces
water = surface.finish()
uv = water.data.uv_layers.new(name='ShoreDistance')
depths = [min(1,shore(x,-y)/10) for x,y in points]
for loop in water.data.loops:
    uv.data[loop.index].uv = (depths[loop.vertex_index], .5)
bed = water.copy()
bed.data = water.data.copy()
bed.name = 'Basin - estimated depth'
for v,d in zip(bed.data.vertices, depths):
    v.co.z = -.07 - d*(2.2+.7*sin(v.co.x*.18)*sin(v.co.y*.13))
scene.collection.objects.link(bed)
bed.data.materials.clear()
mud = bpy.data.materials.new('Silt')
mud.diffuse_color = (.16,.14,.08,1)
bed.data.materials.append(mud)
bed.hide_render = True

bank, pads, lotus = Layer('Granite revetment'), Layer('Water lilies'), Layer('Lotus and buds')
decks, hardware, shelter = Layer('Fishing platforms'), Layer('Marine hardware'), Layer('Waterside pavilion')

def lily(p, r, a, bloom):
    # Notch, lifted rim and alternating radial ribs.
    tint = rng.choice(['57873e','629746','48773c','69934b','538543'])
    rim = []
    for j in range(13):
        angle = a + .14 + (tau-.28)*j/12
        rim.append(p+V(cos(angle)*r, rand(.008,.036),sin(angle)*r*.92))
        if j:
            pads.face([p,rim[-1],rim[-2]],['a0af55',tint,tint])
    if not bloom: return
    q = p + up*rand(.11,.25)
    tube(lotus,p,q,.009,'679337',5)
    tube(lotus,q,q+up*.078,.041,'f3b638',7,.033)
    for k in range(2):
        for i in range(8):
            t = a+i*tau/8+.36*k
            d = V(cos(t),0,sin(t))
            u = d.cross(up)
            tip = q+d*(.145-.063*k)+up*(.083+.064*k)
            root = q+up*.012
            mid = root.lerp(tip,.57)-up*.024
            for side in [-1,1]:
                lotus.face([root,mid+u*side*.044,tip,mid],['f7adac','ffe7ee','ef6191','fff2ed'])

def stone(p, w, h):
    levels=[]
    tint=rng.choice(['787466','77776a','838276','a29b87','878270','978f81'])
    for j,(y,k) in enumerate([(0,.86),(.64,1),(1,.68)]):
        levels.append([p+V(cos(a)*w*rand(.84,1.09)*k,h*y+rand(-.028,.028),sin(a)*w*.8*k)
                       for a in (i*tau/7 for i in range(7))])
        if j:
            a,b=levels[j-1],levels[j]
            for i in range(7):
                bank.face([a[i-1],b[i-1],b[i],a[i]], '54594d' if j==1 else tint)
    bank.face(levels[-1][::-1],tint)

for i,(x,z) in enumerate(ring):
    a,b=ring[i-1]
    n=ceil(hypot(x-a,z-b)/.86)
    direction=V(x-a,0,z-b).normalized()
    inland=V(-direction.z,0,direction.x)
    for j in range(n):
        p=V(a+(x-a)*(j+.5)/n,.043,b+(z-b)*(j+.5)/n)
        if 228<p.x<240.2 and 226<p.z<230: continue
        if min(hypot(p.x-s['x'],p.z-s['z']) for s in sites) < 3.15: continue
        if p.z < 132 and 208<p.x<242:
            box(bank,p+inland*.03,(.48,.244,hypot(x-a,z-b)/n-.012),'a99f89',atan2(direction.x,direction.z))
        else:
            stone(p+inland*rand(-.16,.17),rand(.34,.59),rand(.17,.42))
        # Patches along shallow edges, all inside the boating safety margin.
        if sin(p.z*.27+p.x*.17)+cos(.42*p.x) > .15 or 199 < p.z < 211:
            for k in range(rng.randint(1,3)):
                q=p-inland*rand(.56,1.85)+direction*rand(-.4,.4)
                if inside(q.x,q.z):
                    q.y=.08+rand(0,.009)
                    lily(q,rand(.12,.26),rand(0,tau),rng.random()<.135)

for s in sites:
    rot = -s['yaw']
    origin = V(s['x'],0,s['z'])
    u,v = V(cos(rot),0,-sin(rot)), V(sin(rot),0,cos(rot))
    def loc(x,y,z):
        return origin+u*x+up*y+v*z
    for j in range(18):
        z = -1.45 + j*.18
        box(decks,loc(0,.171,z),(4.94,.11,.171),rng.choice(['975936','b27342','aa6d43','a76840']),rot)
        for side in [-1,1]:
            tube(hardware,loc(side*2.24,.221,z),loc(side*2.24,.229,z),.014,'575047',6)
    for j in range(2):
        box(decks,loc(0,.104-.065*j,1.86+j*.29),(4.97,.08,.29),'9e6747',rot)
    for side in [-1,1]:
        for z in [-1.29,0,1.42]:
            p=loc(2.34*side,0,z)
            tube(decks,p,p+up*.99,.091,'673d2b',10)
            tube(hardware,p+up*.98,p+up*1.043,.102,'31404a',10)
            tube(hardware,p+up*.911,p+up*.942,.095,'e8b365',10)
        for z0 in [-1.29,0]:
            for h in [.57,.87]:
                for j in range(6):
                    def rope(t):
                        return loc(side*2.34,h-.12*sin(t*pi/6),z0+t*(1.29 if z0 else 1.42)/6)
                    tube(hardware,rope(j),rope(j+1),.022,'dcc797',5)
    # Striped life ring, painted mounting board and stainless cleats.
    p=loc(-2.34,.697,.652)
    for j in range(24):
        def hoop(t):
            return p+up*(.26*cos(t*tau/24))+v*(.26*sin(t*tau/24))
        tube(hardware,hoop(j),hoop(j+1),.053,'ffeeda' if j%6<2 else 'f25927',7)
    for x in (-1.74,1.74):
        tube(hardware,loc(x,.22,-1.31),loc(x,.32,-1.31),.044,'424c53')
        tube(hardware,loc(x-.14,.32,-1.31),loc(x+.14,.32,-1.31),.028,'b4bec1')

# Raised lakeside rest pavilion with an upswept hipped roof, individual ribs,
# exposed eaves, collar beams, finial, benches and a light stone plinth.
o=V(258.64,0,193.15)
box(shelter,o+up*.065,(5.64,.16,5.64),'b8ad95')
for sx in (-1,1):
    for sz in (-1,1):
        p=o+V(sx*2.16,0,sz*2.16)
        tube(shelter,p+up*.12,p+up*.5,.215,'938d83',8,.19)
        tube(shelter,p+up*.49,p+up*3.51,.132,'83432b',12,.108)
        for y in [.48, .63,2.96,3.15]:
            tube(shelter,p+up*y,p+up*(y+.056),.146,'cc9852',12)
        for y,sz0 in [(3.18,.5),(3.32,.66),(3.44,.78)]:
            box(shelter,p+up*y,(sz0,.127,sz0),'703823')
for i in range(4):
    a=i*pi/2
    u=V(cos(a),0,-sin(a))
    v=V(sin(a),0,cos(a))
    box(shelter,o+v*2.16+up*3.08,(4.55,.25,.18),'753624',a)
    box(shelter,o+v*2.16+up*3.27,(4.65,.08,.25),'ca9952',a)
    if i%2==0:
        for x in [-1.5,1.5]:
            box(shelter,o+v*2.16+u*x+up*.32,(.18,.44,.48),'62412f',a)
        for z in [1.97,2.16,2.35]:
            box(shelter,o+v*z+up*.56,(3.94,.085,.174),'a26943',a)
    def roof(t,k):
        return o + (u*t+v)*(.14+3.03*k)+up*(5.44-3.2*k+1.18*k*k+.47*k**3*t**4)
    for j in range(30):
        t=2*j/30-1
        for n in range(6):
            k=n/6
            a1,b1=roof(t,k),roof(t,k+1/6)
            shelter.face([a1,b1,roof(t+2/30,k+1/6),roof(t+2/30,k)],'354652')
            tube(shelter,a1,b1,.076 if j==0 else .034,'5a6a69',6)
        tube(shelter,roof(t,1),roof(t+2/30,1),.069,'5b4133',6)
tube(shelter,o+up*5.39,o+up*5.64,.27,'485354',12,.15)
tube(shelter,o+up*5.63,o+up*6.07,.134,'daa153',10,.012)

for layer in (bank,pads,lotus,decks,hardware,shelter):
    layer.finish()
for ob in scene.objects:
    ob.select_set(ob!=bed)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active
            s.overlay.show_overlays=False
            s.shading.color_type='VERTEX'
            s.region_3d.view_location=(218,-193,0)
            s.region_3d.view_distance=123
            s.region_3d.view_rotation=Vector((12,78,-86)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/QizhenLake.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/qizhen-lake.glb'), export_format='GLB',
                          export_yup=True, export_materials='EXPORT',use_selection=True)
