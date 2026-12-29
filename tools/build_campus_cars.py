"""Rebuild the drivable campus fleet with Blender 5.1, from the repository root.

blender -b --factory-startup --python-exit-code 1 -P tools/build_campus_cars.py

Append -- g63 mini (or any model ids) for a partial preview under .research/.
Coordinates in the modelling modules are metres, X left, Y up, Z forwards.
The scene is laid out for editing. Each vehicle has its own origin at ground
level. The game repositions these roots on the campus and animates their parts.
"""
import bpy
import bmesh
from mathutils import Vector, Euler
from math import sin, cos, pi, tau
from collections import defaultdict
from pathlib import Path
import sys
from importlib import import_module

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
# module, width, length, height, half wheelbase, half track, tyre radius, paint
fleet = {
    'm4': ('fastbacks',1.887,4.794,1.393,1.428,.798,.346,0x177dd8),
    'carrera': ('roadsters',1.85,4.52,1.30,1.225,.78,.344,0xffb514),
    'g63': ('classics',1.98,4.64,1.96,1.445,.841,.399,0x45535a),
    'mx5': ('roadsters',1.735,3.915,1.24,1.155,.74,.306,0xc81727),
    'su7': ('fastbacks',1.963,4.997,1.45,1.5,.83,.355,0x69cbd1),
    'mini': ('classics',1.74,3.86,1.43,1.25,.747,.32,0x0d634f),
}
finishes = {
    'glass': (0x49657a,.15,.1), 'chrome': (0xbcc9d6,.76,.19),
    'black': (0x11141a,.32,.24), 'trim': (0x1a1c24,.05,.64),
    'lamp': (0xf3fcff,.08,.21), 'brake': (0xd41321,.13,.19),
    'left': (0xffad26,.13,.19), 'right': (0xffad26,.13,.19),
    'detail': (0xffffff,.1,.43),
}
def coords(v):
    return v[0], -v[2], v[1]


def linear(hexval):
    return tuple(((hexval >> shift & 255)/255)**2.2 for shift in (16, 8, 0)) + (1.,)


def material(key, car):
    name = car.id + '_paint' if key == 'paint' else key
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    color, metallic, roughness = (car.paint,.42,.225) if key == 'paint' else finishes[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes['Principled BSDF']
    mat.diffuse_color = shader.inputs['Base Color'].default_value = linear(color)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    if key == 'detail':
        vc = mat.node_tree.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Finish'
        vc.location = -470,250
        mat.node_tree.links.new(vc.outputs['Color'], shader.inputs['Base Color'])
    if key == 'glass':
        shader.inputs['Alpha'].default_value = .34
        mat.surface_render_method = 'BLENDED'
    return mat


class Car:
    def __init__(self, name, index):
        self.id = name
        module,self.w,self.d,self.h,self.axle,self.track,self.wheel,self.paint = fleet[name]
        self.collection = bpy.data.collections.new('Design ' + name)
        bpy.context.scene.collection.children.link(self.collection)
        self.root = bpy.data.objects.new(name,None)
        self.collection.objects.link(self.root)
        self.root.location = (index % 3 * 3.4, index // 3 * 6.1, 0)
        for k in ('w','d','h','axle','track','wheel'):
            self.root[k] = getattr(self,k)
        self.groups = defaultdict(lambda: ([],[],[],[]))
        self.part = 'shell'

    def mesh(self,mat,verts,faces,smooth=False):
        key = 'detail' if isinstance(mat,int) else mat
        verts_out,indices,flags,colors = self.groups[self.part,key]
        offset = len(verts_out)
        verts_out.extend(coords(p) for p in verts)
        for f in faces:
            ids = tuple(dict.fromkeys(i+offset for i in f))
            if len(ids) < 3:
                continue
            indices.append(ids)
            flags.append(smooth)
            if key == 'detail':
                colors.append(mat)

    def face(self,mat,points,smooth=False):
        points = list(points)
        self.mesh(mat,points,[range(len(points))],smooth)

    def grid(self,mat,rows,smooth=True):
        rows = [list(r) for r in rows]
        n = len(rows[0])
        assert all(len(r) == n for r in rows), 'Ragged surface'
        faces = [(j,j+1,j+1+n,j+n) for j in range((len(rows)-1)*n) if j%n!=n-1]
        self.mesh(mat,[p for r in rows for p in r],faces,smooth)

    def box(self,mat,center,size,bevel=0,rot=(0,0,0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm,size=1)
        for v in bm.verts:
            v.co = Vector([v.co[i] * size[i] for i in range(3)])
        if bevel:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(bevel,.495*min(size)),
                            segments=2,affect='EDGES',clamp_overlap=True)
        bm.verts.index_update()
        transform = Euler(rot).to_matrix()
        self.mesh(mat,[transform@v.co+Vector(center) for v in bm.verts],
                  [[v.index for v in f.verts] for f in bm.faces])
        bm.free()

    def rod(self,mat,a,b,radius,n=12):
        self.tube(mat,[a,b],radius,n,caps=True)

    def tube(self,mat,points,radius,n=6,closed=False,caps=False):
        pts = [Vector(p) for p in points]
        if len(pts)<2:
            return
        if (pts[0]-pts[-1]).length < 1e-6:
            pts.pop()
            closed = True
        if len(pts)<2:
            return
        count = len(pts)
        verts, faces = [], []
        side = None
        for i,p in enumerate(pts):
            prev = pts[i-1] if i or closed else p
            nex = pts[(i+1)%count] if i+1<count or closed else p
            tangent = ((p-prev).normalized()+(nex-p).normalized()).normalized()
            if tangent.length<.1:
                tangent = (p-prev).normalized()
            if side is None or abs(side.dot(tangent))>.998:
                side = tangent.orthogonal().normalized()
            normal = tangent.cross(side).normalized()
            side = normal.cross(tangent)
            for k in range(n):
                a = k*tau/n
                verts.append(p+(side*cos(a)+normal*sin(a))*radius)
                if closed or i+1<count:
                    j = i*n+k
                    v = i*n+(k+1)%n
                    faces.append((j,v,(v+n)%(n*count),(j+n)%(n*count)))
        self.mesh(mat,verts,faces,True)
        if caps:
            self.face(mat,verts[:n][::-1])
            self.face(mat,verts[-n:])

    def ball(self,mat,center,radii,n=16):
        if isinstance(radii,(float,int)):
            radii = (radii,)*3
        h = max(4,n//2)
        self.grid(mat,[[(center[0]+radii[0]*cos(a)*sin(b),center[1]+radii[1]*cos(b),
                         center[2]+radii[2]*sin(a)*sin(b)) for a in (j*tau/n for j in range(n+1))]
                        for b in (i*pi/h for i in range(h+1))])

    def finish(self):
        for (part,key),(verts,faces,smooth,colors) in self.groups.items():
            name = f'{self.id}_{part}_{key}'
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(verts,[],faces)
            mesh.materials.append(material(key,self))
            mesh.polygons.foreach_set('use_smooth',smooth)
            if colors:
                attr = mesh.color_attributes.new('Finish','BYTE_COLOR','CORNER')
                table = {v:tuple((v>>s & 255)/255 for s in (16,8,0))+(1,) for v in set(colors)}
                attr.data.foreach_set('color_srgb',[k for v,f in zip(colors,faces) for k in table[v]*len(f)])
            mesh.update()
            obj = bpy.data.objects.new(name,mesh)
            self.collection.objects.link(obj)
            obj.parent = self.root
            obj['part'] = part
            if part in ('wheel','caliper'):
                for s in (-1,1):
                    for z in (-1,1):
                        tire = obj if s==z==1 else obj.copy()
                        if tire!=obj:
                            self.collection.objects.link(tire)
                        tire.name = f'{name}_{"L" if s>0 else "R"}{"F" if z>0 else "B"}'
                        tire.location = coords((self.track*s,self.wheel,self.axle*z))
                        tire.rotation_euler.z = 0 if s>0 else pi
            if part == 'steer':
                obj.location = coords(self.steering)


def assemble(c):
    from cars.cabin import wheel, cabin
    module = import_module('cars.'+fleet[c.id][0])
    module.build(c)
    wheel(c)
    cabin(c)
    c.finish()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    preview = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if preview:
        path = ROOT/'.research'/'-'.join(preview)
        blend,glb = path.with_suffix('.blend'),path.with_suffix('.glb')
    else:
        blend,glb = ROOT/'models/CampusCars.blend', ROOT/'public/models/campus-cars.glb'
    for path in (blend,glb):
        path.parent.mkdir(parents=True,exist_ok=True)
    for i,name in enumerate(preview or fleet):
        assemble(Car(name,i))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view = area.spaces.active
                view.overlay.show_overlays = False
                view.shading.type = 'MATERIAL'
                view.region_3d.view_location = (3.4,0 if preview else 3,.65)
                view.region_3d.view_distance = 12 if preview else 16
                view.region_3d.view_rotation = Vector((-6,13,-7)).to_track_quat('-Z','Y')
    bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,
                              export_extras=True,export_vertex_color='MATERIAL')


if __name__=='__main__':
    main()
