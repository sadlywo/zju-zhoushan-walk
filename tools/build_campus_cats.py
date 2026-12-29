"""Build the Zhoushan campus cat, a reusable rig in metres.

blender -b --factory-startup --python-exit-code 1 -P tools/build_campus_cats.py

The continuous pelt uses surface nets over a signed distance field. No assets
are downloaded. Sculpt variants are relative shape keys. Five colour layers
share the same topology, bones and directional hair texture. Construction
coordinates below are millimetres, Y up, looking along -Z.
"""
from pathlib import Path
from math import sin, cos, tau, pi, sqrt
from random import Random
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
BLEND = ROOT / 'models/CampusCats.blend'
GLB = ROOT / 'public/models/campus-cats.glb'
SIDES = (-1, 1)
COATS = ['Marmalade', 'Silver tabby', 'Tuxedo', 'Calico', 'Seal point']
EYES = ['90af5b', 'd1a640', '8ec2a2', 'cd9e38', '68b9dd']
rng = Random(2102)
vertices = []
faces = []
parts = []
swatches = []


def point(p, part='fur', paint=None):
    vertices.append(tuple(p))
    parts.append(part)
    swatches.append(paint)
    return len(vertices)-1


def connect(a, b, flip=False, closed=True):
    for k in range(0 if closed else 1, len(a)):
        face = (a[k-1], a[k], b[k], b[k-1])
        faces.append(face[::-1] if flip else face)


def tube(points, radii, paint=None, part='fur', n=7):
    coords = list(map(Vector, points))
    previous, horizontal = [], None
    for i, p in enumerate(coords):
        tangent = (coords[min(i+1, len(coords)-1)]-coords[max(i-1,0)]).normalized()
        if horizontal is None:
            horizontal = Vector((1,0,0) if abs(tangent.x)<.8 else (0,1,0))
        vertical = tangent.cross(horizontal).normalized()
        horizontal = vertical.cross(tangent)
        ring = [point(p + float(radii[i])*(horizontal*cos(tau*j/n)+vertical*sin(tau*j/n)),
                      part, paint) for j in range(n)]
        if previous:
            connect(previous, ring)
        else:
            faces.append(tuple(reversed(ring)))
        previous = ring
    faces.append(tuple(previous))


def ellipsoid(p, size, color, part='face', n=9):
    x, y, z = p
    w, h, d = size
    for i in range(6):
        a = (i/5-.5)*(pi-.036)
        ring = [point((x+w*cos(a)*cos(tau*j/n), y+h*sin(a), z+d*cos(a)*sin(tau*j/n)), part, color)
                for j in range(n)]
        if i:
            connect(previous, ring, True)
        else:
            faces.append(tuple(ring))
        previous = ring
    faces.append(tuple(reversed(previous)))


def blob(x,y,z,cx,cy,cz,w,h,d,tilt=0):
    a,b = y-cy,z-cz
    return (np.sqrt(((x-cx)/w)**2 + ((a*cos(tilt)-b*sin(tilt))/h)**2 +
                    ((a*sin(tilt)+b*cos(tilt))/d)**2)-1)*min(w,h,d)


def unite(a,b,h):
    return np.minimum(a,b)-np.maximum(0, h-np.abs(a-b))**2/(4*h)


def head(x,y,z):
    # High brow, padded cheeks, prominent whisker pads, bridge and chin.
    x = np.abs(x)
    h = blob(x,y,z,0,296,-213,70,60,63)
    h = unite(h,blob(x,y,z,37,275,-232,33,28,32),15)
    h = unite(h,blob(x,y,z,0,273,-267,16,35,16,.29),10)
    h = unite(h,blob(x,y,z,14,265,-267,22,15,22),8)
    h = unite(h,blob(x,y,z,0,252,-263,24,12,18),7)
    # Taper the lower cheeks and ease back the orbital areas.
    h += 3.2*np.exp(-(((x-28)/19)**2+((y-299)/14)**2+((z+270)/17)**2))
    return h


def pelt(x,y,z):
    x = np.abs(x)
    s = blob(x,y,z,0,193,-35,71,80,136,-.04)
    for params,k in [
        ((0,197,92,67,75,99,-.12),27),
        ((0,217,-106,68,73,76),28),
        ((0,254,-154,54,53,80,.56),17),
        ((41,187,-114,30,80,43,-.19),14),
        ((44,116,-113,20,66,22,-.19),11),
        ((44,68,-121,16,56,16,-.025),10),
        ((41,180,111,36,86,59,.18),17),
        ((47,116,125,24,58,25,.61),14),
        ((46,64,139,16,52,19,-.29),10)
    ]:
        s = unite(s,blob(x,y,z,*params),k)
    for cx,cz in ((44,-128),(46,125)):
        s = unite(s,blob(x,y,z,cx,19,cz,21,18,25),7)
        for i in (-1,0,1):
            s = unite(s,blob(x,y,z,cx+i*12,12,cz-17+2*abs(i),
                             8.5,12,17-abs(i)),2)
    return unite(s,head(x,y,z),16)


def contour():
    # Refine the sampling in front of the neck and at paw height. An active
    # grid cell gets one shared vertex from the mean of all edge crossings.
    axes = [np.arange(-25,26)*3.41, np.r_[-5:34:2.6,36:239:6,240:363:2.64],
            np.r_[-310:-211:2.6,-210:211:5.16]]
    axes = [a.astype('float32') for a in axes]
    field = pelt(*np.ix_(*axes))
    mask = field < 0
    cells = tuple(n-1 for n in field.shape)
    tot = np.zeros((*cells, 3),np.float32)
    count = np.zeros(cells,np.int8)
    quads = []
    for axis in range(3):
        dif = np.diff(mask,axis=axis)
        starts = np.stack(np.where(dif),axis=1)
        ends = starts.copy()
        ends[:,axis] += 1
        below = field[tuple(starts.T)]
        above = field[tuple(ends.T)]
        coords = np.column_stack([a[q] for a,q in zip(axes,starts.T)])
        coords[:,axis] += below/(below-above)*(axes[axis][ends[:,axis]]-coords[:,axis])
        adjacent = []
        for u,v in ((-1,-1),(0,-1),(0,0),(-1,0)):
            offsets = np.roll((0,u,v),axis)
            indices = tuple((starts + offsets).T)
            tot[indices] += coords
            count[indices] += 1
            adjacent.append(indices)
        quads.append((adjacent,below>0))
    ids = np.full(cells,-1,dtype=int)
    selected = count>0
    pts = tot[selected]/count[selected,None]
    ids[selected] = np.arange(len(pts))
    edges = []
    for adjacent,invert in quads:
        q = np.column_stack([ids[ix] for ix in adjacent])
        q[invert] = q[invert,::-1]
        faces.extend(q.tolist())
        edges.extend((q[:,[0,1]], q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]))
    edges = np.vstack(edges)
    for _ in range(2):
        smooth = np.zeros_like(pts)
        np.add.at(smooth,edges[:,0],pts[edges[:,1]])
        pts = .62*pts+.38*smooth/np.bincount(edges[:,0])[:,None]
    pts[:,1] = np.maximum(0,pts[:,1] - 1.5*np.clip((10-pts[:,1])/10,0,1))
    for p in pts:
        point(p)
    return pts


def tail():
    path, taper = [],[]
    for j in range(42):
        t = j/41
        path.append(tail_pos(t))
        taper.append((21.8-7*t + 2*sin(t*pi)) * sqrt(max(.006,1-max(0,(t-.943)/.057)**2)))
    tube(path,taper,part='tail',n=16)


def tail_pos(t):
    return 9*sin(pi*t), 229+215*t**1.19, 149+204*sin(1.937*t)


def ears(s):
    # The helix folds into the concha. Each row tapers toward the apex.
    ear = 'Ear'+('L' if s==1 else 'R')
    for i in range(19):
        t = i/18
        w = (1-t)**.76*(25.4+3*sin(pi*t))+.65
        h = 308+t*89
        xx = 40+25*t
        for j in range(23):
            f = (j-11)/11
            curl = sin(pi*(f+1)/2)**1.1
            fold = (1-t)**.77*(17*curl-3*sin(tau*(f+1)))
            inner = abs(f)<.74 and .26<t<.92
            coat = None
            if inner:
                coat = 'db9690' if t>.38 else 'ba797c'
                if abs(f)>.58:
                    coat = 'f3c5ae'
            p = (s*(xx+w*f),h-f*(1-t)*3,-239+48*t+fold+f*w*.64)
            point(p,ear,coat)
        front = list(range(len(vertices)-23,len(vertices)))
        back = []
        for j in range(1,11):
            f = 1-j/5.5
            back.append(point((s*(xx+w*f), h-f*(1-t)*3,
                               -239+48*t+(36-33*t)*sqrt(1-f*f)+f*w*.64),ear))
        ring = front+back
        if i: connect(previous,ring,s>0)
        previous = ring
    faces.append(tuple(ring[::-1] if s>0 else ring))
    # Wispy white hairs overlap the inner margin.
    for j in range(26):
        t = rng.uniform(.25,.67)
        x = 40+25*t
        v = (1-t)**.76*(25.4+3*sin(pi*t))
        side = rng.choice(SIDES)
        f = side*.74
        y = 308+t*89
        z = -240+48*t+v*f*.64
        base = Vector((s*(x+v*f), y, z))
        tip = base+Vector((-s*side*rng.uniform(4,12),rng.uniform(7,17),rng.uniform(1,6)))
        faces.append((point(base,ear,'efdeca'),point(base+Vector((s*.96,0,1)),ear,'f8ecd6'),
                      point(tip,ear,'e9c1a1')))
    for j in range(7):
        tube([(s*(65+rng.random()*2),393,-191),
              (s*(65+rng.uniform(-1,4)),rng.uniform(398,403),-191+rng.random()*3)],
             [.69,.09],part=ear,n=4)


def visage():
    # Cache the frontmost surface at each x/y so that lids, fur and the
    # whisker roots follow the actual skull at all viewing angles.
    xx,yy = np.ix_(np.arange(83),np.arange(225,362))
    lo,hi = -320., -229.
    for j in range(15):
        mid = .5*(lo+hi)
        inside = head(xx,yy,mid)<0
        hi,lo = np.where(inside,mid,hi),np.where(inside,lo,mid)

    def depth(x,y):
        x,y = abs(x),y-225
        i,j = int(x),int(y)
        a,b = x-i,y-j
        return ((1-a)*((1-b)*hi[i,j]+b*hi[i,j+1])+a*((1-b)*hi[i+1,j]+b*hi[i+1,j+1]))

    for side in SIDES:
        eye = 'Eyes'
        def iris(u,v):
            x = 28+u*.972
            y = 299+.151*u+v*.94
            return Vector((x*side,y,depth(x,y)-1.88-7*max(0,1-(u/16)**2-(v/13)**2)))
        # Corneal dome, dark limbus, striated iris and elliptical pupil.
        for i in range(12):
            ring = []
            for j in range(64):
                a = j*tau/64
                u,v = cos(a),sin(a)
                w = (0.05,4.3,5.05,5.8,7.6,9.8,11.8,13.2,13.8,14.1,15.5,16.55)[i]
                h = (.05,8.9,9.6,9.92,10.3,10.7,11.12,11.44,11.6,11.82,12.4,13.25)[i]
                x,y,z = iris(u*w,v*h*(1-.28*u*u))
                if i<3:
                    c = '101419'
                elif i<9:
                    c = ('iris',(.5+.35*(1-v)+.19*rng.random())*(.73 if i in (3,8) else 1))
                else:
                    c = '49342d' if i==11 else '161c20'
                ring.append(point((x,y,z),eye,c))
            if i: connect(previous,ring,side<0)
            previous = ring
        # The fine dark lash arc is behind the iris until the eyelids close.
        lash = []
        for i in range(13):
            u = i/6-1
            x = 28+u*16
            y = 299+2.6*u+4*(1-u*u)
            lash.append((x*side,y,depth(x,y)-1.11))
        tube(lash,[.45]+[1.18]*11+[.35],'32201f','face')
        for u,v,r in ((-3.5*side,4.4,2.01),(3.25*side,-3.5,.97)):
            ellipsoid(iris(u,v)+Vector((0,0,-.56)),(r,r,.83),'fffefd',eye)
        # Small follicles and tapered vibrissae. Their shape follows the
        # muzzle rather than a set of straight lines in a billboard plane.
        for k in range(12):
            x,y = 12+4*(k%4)+1.5*(k//4),260+4.5*(k//4)
            z = depth(x,y)-.24
            ellipsoid((side*x,y,z),(.76,.67,.59),'826757','face',6)
            if k%4==0: continue
            span = rng.uniform(64,98)
            fan = ((k//4)-1)*16+rng.uniform(-7,7)
            line = [(side*(x+span*t),y+fan*t+6*sin(pi*t)-8*t*t,
                     z-16*sin(t*pi)+t*(k%4-1)*10) for t in np.linspace(0,1,7)]
            tube(line,np.linspace(.47,.075,7),'f3eadc','face',4)
        for k in range(3):
            a = 15+6*k
            points = [(side*(a+t*(11+k*8)),321+33*t+4*sin(t*pi),
                       depth(a,321)-6*t-8*sin(t*pi)) for t in np.linspace(0,1,5)]
            tube(points,np.linspace(.32,.04,5),'ecdecb','face',4)
        # Split upper lip and pink nose leather with rolled nostril edges.
        line = []
        for t in np.linspace(0,1,12):
            x = t*17
            y = 257.5-3.55*sin(t*pi)-t*.97
            line.append((x*side,y,depth(x,y)-.56))
        tube(line,[.41]+[.63]*10+[.13],'6c3a35','face')
    tube([(0,y,depth(0,y)-.52) for y in (257.4,260,263,266,269)],
         [.66,.62,.81,.87,1.3],'733d39','face')
    for j,(y,w,d) in enumerate(((266.3,1.18,1.1),(268.6,4.8,3.65),
                               (273.4,9.07,4.96),(275.43,8.4,4.72),(276.5,3.32,2.75))):
        ring = [point((w*cos(i*tau/24),y,-286.4+d*sin(i*tau/24)), 'face',
                      'd2807f' if j>1 else 'b66160') for i in range(24)]
        if j: connect(previous,ring,True)
        previous=ring
    faces.append(tuple(reversed(previous)))
    for s in SIDES:
        ellipsoid((s*5.48,271.2,-289.98),(2.35,1.58,1.18),'562d32')
        ears(s)


def tufts(pts):
    # Thin tapered locks break up the silhouette, especially in the Maine
    # Coon key. Use analytic pelt normals to avoid placing fur inside a paw.
    for p in pts:
        x,y,z = p
        if z < -251 or (abs(x)<27 and z<-205) or y<128: continue
        face = z < -135 and y>228
        if rng.random() > (.1 if face else .031): continue
        normal = Vector([float(pelt(*(p+d)) - pelt(*(p-d))) for d in np.eye(3)]).normalized()
        if face:
            t = Vector((x*.008,-.48,.66))
        else:
            t = Vector((0,-.28,.86))
        t = (t-normal.dot(t)*normal).normalized()
        side = t.cross(normal).normalized()
        start = Vector(p)-.74*normal
        end = start+normal*rng.uniform(1.26,2.72)+t*rng.uniform(5,11)
        width = rng.uniform(.85,2.02)
        faces.append(tuple(point(c, 'tuft') for c in (start+side*width,start-side*width,end)))


def smooth(a,b,x):
    f = np.clip((x-a)/(b-a),0.,1.)
    return f*f*(3.-2.*f)


def rgb(c):
    return np.array(list(bytes.fromhex(c)),dtype='float32')


def mix(a,b,w):
    w = np.asarray(w)[...,None]
    return (1-w)*a+w*b


def color_layer(pts,kind):
    # The stripe and patch fields are three-dimensional and therefore
    # continuous from the back, over the shoulders and down each leg.
    x,y,z = pts.T
    ax = np.abs(x)
    is_tail = np.array(parts)=='tail'
    is_head = (z<-180) & (y>218)
    r = np.random.default_rng(2026)
    grain = r.normal(0, .028, len(x))
    line = z + 13*np.sin(y/22+z/33) + x*.1 + 25*smooth(208,290,y)
    leg = np.cos(y/5 + np.sin((x+z)*.06))
    body = np.cos(line*.127 + .52*np.cos(line*.12)+.27*np.sin(x*.09+z*.13))
    spine = smooth(226,267,y)*smooth(45,20,ax)
    body = np.maximum(body, np.cos(.33*x) + .13 - 1.62*(1-spine))
    stripe = np.where(y<132,leg,body)
    # M-shaped brow, mascara stripes, and two broken cheek bars.
    brow = np.cos(.34*(ax-2*np.sin(y*.09)-.24*(y-309)))
    brow = np.where(ax<25,np.maximum(brow, np.cos(.56*(y-316+abs(ax-14)*.9))),brow)
    cheek = np.cos(.405*(y-.31*ax+4*np.sin(z/18)))
    cheek *= smooth(13,27,ax)
    stripe = np.where(is_head,np.where(y>310,brow,cheek),stripe)
    stripe = np.where(is_tail,np.cos((z*.53+y)*.135),stripe)
    stripe = smooth(.18,.96,stripe+grain*3)
    pad = smooth(282,265,y)*smooth(-247,-270,z)
    bib = smooth(-148,-184,z)*smooth(282,218,y)
    white = np.maximum.reduce((pad,bib,smooth(153,105,y)*smooth(67,14,ax),
                               smooth(47+9*np.sin(z*.1),34,y)))
    white = np.where(is_tail,0.,white)
    brow_flare = smooth(2,-2,ax-(310-y)*.31+np.cos(y*.27))*smooth(-240,-267,z)
    if kind==0:
        tint = mix(rgb('eda24e'),rgb('b35d2d'),stripe*.87)
        white = np.maximum(white,brow_flare*.9)
        white = np.where(is_tail,smooth(412,429,y),white)
    elif kind==1:
        tint = mix(rgb('b6aa96'),rgb('403a39'),stripe)
        tint *= (1-.15*smooth(221,274,y)*smooth(74,32,ax))[:,None]
        white = np.maximum(white*.75,pad)
    elif kind==2:
        tint = mix(rgb('21212a'),rgb('45404a'),.42+.29*np.sin(x*.045+z*.037))
        white = np.maximum(white,brow_flare)
        white = np.maximum(white, smooth(-.12,.12, .57*np.sin(z*.053)+
                   .33*np.sin(x*.083+y*.043)+.3*np.cos(y*.095)-.62+(170-y)*.009)*(~is_tail))
    elif kind==3:
        patch = np.sin(x*.048+.46*np.sin(z*.06))+np.cos(y*.045+z*.032)+.38*np.cos(x*.08-y*.083)
        second = np.sin(z*.064+x*.025)+np.cos(y*.069+x*.057)+.49*np.sin(x*.075+z*.051)
        tint = mix(rgb('33313a'),mix(rgb('e69a50'),rgb('c17342'),stripe*.66),
                   smooth(-.17,.17,second))
        white = np.maximum(white,smooth(.01,.35,patch))
        white = np.maximum(white,brow_flare)
    else:
        mask = np.sqrt((x/58)**2+((y-296)/55)**2+((z+267)/52)**2)
        dark = np.maximum.reduce((smooth(1.14,.43,mask),smooth(120,30,y),
                                  smooth(325,374,y),is_tail.astype(float)))
        tint = mix(rgb('ebd8be'),rgb('493633'),dark)
        white *= .054
    tint = mix(tint,rgb('fff7e9'),white)
    # Lighter orbital fur on tabbies and the fine pale line under the eye.
    orbit = np.sqrt(((ax-28)/18)**2+((y-299)/14)**2)
    tint = mix(tint,rgb('ffe8ce'),smooth(1.49,.97,orbit)*smooth(-244,-257,z)*
               (.54 if kind in [0,1] else .13))
    shade = 1.083+grain
    shade -= .18*smooth(179,109,y)*smooth(104,47,np.abs(z))
    shade -= .21*smooth(261,237,y)*smooth(209,238,y)*smooth(-150,-189,z)
    shade -= .13*smooth(19,2,y)
    tint *= shade[:,None]
    for i,paint in enumerate(swatches):
        if paint is not None:
            if isinstance(paint,tuple):
                tint[i] = rgb(EYES[kind])*paint[1]
            elif kind==4 and paint in ('d2807f','b66160'):
                tint[i] = rgb('563939')
            else:
                tint[i] = rgb(paint)
    return np.clip(tint/255.,.004,1)


def morphology(pts,index):
    v = pts.copy()
    x,y,z = pts.T
    ax = np.abs(x)
    tail = (np.array(parts)=='tail')
    ear = np.char.startswith(np.array(parts),'Ear')
    head_weight = smooth(-140,-203,z)*smooth(206,252,y)
    belly = 1-head_weight
    if index==0:  # rounded cheeks, shorter ears and a plush barrel chest
        v[:,0] *= 1+.212*belly+.18*head_weight+.108*head_weight*smooth(32,68,ax)
        v[:,1] += (y-294)*head_weight*.074-22*smooth(337,402,y)*ear
        v[:,1] -= 14*belly*smooth(185,122,y)*smooth(72,140,y)
        v[:,2] += 9*smooth(-239,-286,z)
        v[:,2] -= 31*smooth(194,390,z)
    elif index==1:  # slender wedge-shaped head and larger, splayed ears
        v[:,0] *= .821*belly+head_weight*(.85+.19*smooth(269,350,y))
        v[:,0] += np.sign(x)*14*smooth(328,396,y)*ear
        v[:,1] += 9*smooth(12,262,y)+7*smooth(325,405,y)*ear
        v[:,2] -= 9*smooth(-264,-289,z)
        v[:,2] += 16*smooth(149,334,z)
    else:  # longer legs, squared muzzle, mane, brush tail and lynx tips
        v[:,0] *= 1.13+.23*head_weight*smooth(32,64,ax)
        v[:,1] += 19*smooth(15,162,y)+15*ear*smooth(326,401,y)
        v[:,1] += 12*ear*smooth(394,402,y)
        v[:,2] -= 10*smooth(-251,-289,z)
        v[:,2] += 28*smooth(-24,127,z)
        v[:,0] *= np.where(tail,1.53,1.)
        v[:,1] -= 17*head_weight*smooth(285,256,y)*smooth(25,66,ax)
        tufts = np.where(np.array(parts)=='tuft')[0]
        v[tufts[2::3]] += .95*(v[tufts[2::3]]-v[tufts[1::3]])
    return v


def weights_and_rig(obj):
    bone_set = bpy.data.armatures.new('HarbourCat')
    armature = bpy.data.objects.new('HarbourCat',bone_set)
    bpy.context.collection.objects.link(armature)
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode='EDIT')
    def add(name,p,parent=None):
        bone = bone_set.edit_bones.new(name)
        bone.head = blender(p)
        bone.tail = bone.head+Vector((0,0,.028))
        if parent:
            bone.parent = bone_set.edit_bones[parent]
    add('Spine',(0,194,0))
    add('Head',(0,265,-175),'Spine')
    add('Eyes',(0,299,-244),'Head')
    for s in SIDES:
        end = 'L' if s==1 else 'R'
        add('Ear'+end,(s*44,326,-208),'Head')
        for name,xx,y,z,elbow,wrist,paw in (
            ('Front',44,201,-117,-110,-122,-128),
            ('Hind',46,200,119,103,146,125)):
            leg = name+end
            add(leg,(s*xx,y,z),'Spine')
            add(leg+'Bend',(s*xx,123,elbow),leg)
            add(leg+'Wrist',(s*xx,72,wrist),leg+'Bend')
            add(leg+'Paw',(s*xx,27,paw),leg+'Wrist')
    count = 8
    for i in range(count):
        add('Tail'+str(i),tail_pos(i/count),'Spine' if not i else 'Tail'+str(i-1))
    bpy.ops.object.mode_set(mode='OBJECT')
    groups = {b.name:obj.vertex_groups.new(name=b.name) for b in bone_set.bones}
    def stage(p,a,b):
        t = min(1,max(0,(p-a)/(b-a)))
        return t*t*(3-2*t)
    for i,((x,y,z),part) in enumerate(zip(vertices,parts)):
        def bind(b,amount):
            if amount>.00001: groups[b].add([i],float(amount),'REPLACE')
        if part=='tail':
            u = min(count-1,max(0,(i-tail_start)//16/41*count))
            j = int(u)
            bind('Tail'+str(j),1+j-u)
            bind('Tail'+str(j+1),u-j)
        elif part=='face':
            bind('Head',1)
        elif part.startswith('Ear'):
            w = stage(y,322,354)
            bind(part,w)
            bind('Head',1-w)
        elif part=='Eyes':
            bind('Eyes',1)
        else:
            head_w = stage(-z+.41*(y-264),137,204)
            arm = 'Front' if z<0 else 'Hind'
            leg = arm+('L' if x>0 else 'R')
            upper = stage(y,210,120)*stage(abs(z),54,91)*stage(abs(x),6,33)
            upper = min(upper,1-head_w)
            knee = stage(y,157,93)
            wrist = stage(y,95,52)
            paw = stage(y,39,19)
            bind('Spine',1-head_w-upper)
            bind('Head',head_w)
            bind(leg,upper*(1-knee))
            bind(leg+'Bend',upper*(knee-wrist))
            bind(leg+'Wrist',upper*(wrist-paw))
            bind(leg+'Paw',upper*paw)
    obj.parent = armature
    mod = obj.modifiers.new('Spine and feet','ARMATURE')
    mod.object = armature
    armature.hide_render = True
    armature.display_type = 'WIRE'


def blender(p):
    x,y,z = p
    return x/1000.,-z/1000.,y/1000.


def grain_texture():
    # Generate a seamlessly tiled short-haired coat. The random field is
    # convolved along the strand, then warped into slightly curved locks.
    size = 384
    rand = np.random.default_rng(1897)
    y,x = np.indices((size,size))
    fibers = rand.normal(size=(size,size))
    fur = sum(np.roll(fibers, i, axis=0) for i in range(-10,11))/sqrt(21)
    offset = np.rint(3*np.cos(tau*(x*2+y*3)/size)+1.8*np.sin(tau*(x*3+y*7)/size))
    cord = (x+offset.astype(int))%size
    curving = fur[y,cord]
    nap = (.704*curving+.147*np.roll(curving,1,axis=1)+.149*fibers)
    values = np.clip(.946+.087*nap,.58,1)
    # A single bright texel patch keeps the nose and irises free of nap.
    values[:7,:7] = 1
    pixels = np.stack([values**2.2]*3+[np.ones_like(values)],axis=-1).astype(np.float32)
    image = bpy.data.images.new('Combed guard hairs',width=size,height=size,alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def hair_uv(mesh,pts):
    uv = mesh.uv_layers.new(name='Fur flow')
    x,y,z = pts.T
    u = y+.44*x+.155*z+3*np.sin(x*.072+z*.042)+4*np.cos(z*.072)
    v = z-.37*y
    weight = smooth(162,86,y)
    u = u*(1-weight)+(126+x+.155*z+.49*(z-125*np.sign(z)))*weight
    v = v*(1-weight)+(y-167+121*np.sign(z)+.37*(z-125*np.sign(z)))*weight
    # Radiate from the bridge of the nose across the forehead and cheeks.
    face = smooth(-144,-212,z)*smooth(209,248,y)
    u = u*(1-face)+face*(250+45*np.arctan2(x,18+np.abs(y-274)+.31*np.abs(z+269)))
    v = v*(1-face)+face*(-316+np.sqrt(x**2+(y-274)**2+(z+269)**2))
    ear = np.char.startswith(np.array(parts),'Ear')
    u[ear] = x[ear]-.34*y[ear]*np.sign(x[ear])
    v[ear] = y[ear]
    tail = np.array(parts)=='tail'
    u[tail] = x[tail]+.32*(z[tail]-y[tail])
    v[tail] = y[tail]+.55*z[tail]
    texcoords = np.column_stack((u/112,v/112))
    texcoords[np.isin(parts,['face','Eyes'])] = 3/384
    idx = np.zeros(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get('vertex_index',idx)
    uv.data.foreach_set('uv',texcoords[idx].astype(np.float32).ravel())


def material(mesh,pts):
    m=bpy.data.materials.new('DirectionalFur')
    if not m.use_nodes: m.use_nodes=True
    mesh.materials.append(m)
    tree = m.node_tree
    shader = tree.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = .84
    col = tree.nodes.new('ShaderNodeVertexColor')
    col.layer_name=COATS[0]
    hair_uv(mesh,pts)
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = grain_texture()
    tex.location=(-825,-254)
    col.location=(-780,120)
    mult = tree.nodes.new('ShaderNodeMixRGB')
    mult.location=(-433,144)
    mult.blend_type='MULTIPLY'
    mult.inputs[0].default_value=1
    tree.links.new(col.outputs['Color'],mult.inputs[1])
    tree.links.new(tex.outputs['Color'],mult.inputs[2])
    tree.links.new(mult.outputs['Color'],shader.inputs['Base Color'])
    for n,name in enumerate(COATS):
        colors = color_layer(pts,n)
        layer = mesh.color_attributes.new(name=name,type='BYTE_COLOR',domain='POINT')
        rgba = np.column_stack((colors,np.ones(len(pts)))).astype(np.float32)
        layer.data.foreach_set('color_srgb',rgba.ravel())


def main():
    global tail_start
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    surface = contour()
    visage()
    tail_start = len(vertices)
    tail()
    tufts(surface)
    mesh = bpy.data.meshes.new('CampusCat')
    mesh.from_pydata(list(map(blender,vertices)),[],faces)
    mesh.update()
    if mesh.validate(verbose=True): raise RuntimeError('Invalid mesh')
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    obj = bpy.data.objects.new('CampusCat',mesh)
    bpy.context.collection.objects.link(obj)
    obj.shape_key_add(name='Domestic')
    pts = np.array(vertices)
    for j,name in enumerate(['BritishShorthair','Siamese','MaineCoon']):
        key = obj.shape_key_add(name=name)
        coords = np.array(list(map(blender,morphology(pts,j))),np.float32)
        key.data.foreach_set('co',coords.ravel())
    material(mesh,pts)
    weights_and_rig(obj)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active
                sp.overlay.show_overlays=False
                sp.region_3d.view_distance=.86
                sp.region_3d.view_location=(0,0,.237)
                sp.region_3d.view_rotation=Vector((-.54,1,.26)).to_track_quat('Z','Y')
                sp.shading.type='MATERIAL'
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',
                              export_yup=True,export_materials='EXPORT',
                              export_animation_mode='ACTIONS',export_animations=False,
                              export_vertex_color='NAME',export_vertex_color_name=COATS[0],
                              export_all_vertex_colors=True,
                              export_morph=True,export_morph_normal=False)
    print('Mesh',len(mesh.vertices),len(mesh.polygons),'GLB',GLB.stat().st_size)


if __name__=='__main__':
    main()
