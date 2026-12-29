"""Render layers for six occupied buildings on the Zhoushan map.

blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/build_zhoushan_innovation.py

The layout matches the simulated three-pavilion district in src/donghai.js
and the red-brick campus shells in src/architecture.js. The original walls,
glazing, moving entrance leaves, Chinese signs and collision hulls stay in JS.

Design context:
https://www.uad.com.cn/case_detail/19.html
https://www.zju.edu.cn/2012/1226/c32859a92510/page.htm
https://epaper.wifizs.cn/zsrb/2022-05/18/content_9970926.html

Dimensions are for the game. Facade screens, wayfinding and rooftop plant
are dedicated interpretations for each building, not a site survey.
"""
from collections import defaultdict
from math import pi, sin, cos, tau, floor
from pathlib import Path
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_zhoushan_halls as common
from build_zhoushan_halls import (
    Zone, ROOT, DATA, BOTH, LIGHT, GLASS, material, fan,
    IRON, INK, STEEL, PANEL, LIME, LINEN, REVEAL, COPPER, BRASS, BRONZE,
)

BLEND = ROOT / 'models/ZhoushanInnovation.blend'
GLB = ROOT / 'public/models/zhoushan-innovation.glb'
WHITE, SHADE, CHROME = 0xebece7, 0x8b989d, 0xc4d0d3
MIDNIGHT, SEAL, TIDE, FOAM = 0x112e40, 0x21536d, 0x3c95a1, 0x9cdadc
GILT, WOOD, RUBY = 0xffcf81, 0x55372b, 0x702f25
# The pavilions face north. Increasing local x therefore points west.
PAVILIONS = (
    ('东海实验室','Data','DONGHAI LABORATORY',-3,420,58,30,9),
    ('东海实验室 · 感知楼','Sensor','OPTICAL SENSING',-41,451,40,22,5),
    ('东海实验室 · 装备楼','Robotics','MARINE ROBOTICS',66,419,52,26,6),
)
CAMPUS = {
    '海研楼': ('Marine research','MARINE RESEARCH',4,pi),
    '实验附楼': ('Workshop','LABORATORY ANNEX',4,pi/2),
    '圆正·海际酒店': ('Haiji','YUANZHENG  HAIJI  HOTEL',5,0),
}


class Building(Zone):
    def __init__(self, title, name, label, x, z, w, d, n, angle=pi):
        self.name, self.label, self.n = name, label, n
        self.data = defaultdict(lambda: ([],[],[]))
        self.x, self.z, self.w, self.d, self.angle = x, z, w, d, angle
        self.collection = bpy.data.collections.new(title+' · '+name)
        bpy.context.scene.collection.children.link(self.collection)
        self.frame()

    def sweep(self,color,section,surface='Stone'):
        """Continuous four-sided section. Profiles change along the facade."""
        points, faces = [], []
        for i, ring in enumerate(section):
            points.extend(ring)
            if i:
                for j in range(4):
                    a = 4*(i-1)+j
                    b = 4*(i-1)+(j+1)%4
                    faces.append((a,b,b+4,a+4))
        k = len(points)-4
        faces.extend(((3,2,1,0),(k,k+1,k+2,k+3)))
        self.shape(color,points,faces,surface)

    def ribbon(self,color,samples,h,depth,surface='Metal'):
        self.sweep(color,[
            [(x,y-h/2,z-depth),(x,y+h/2,z-depth),
             (x,y+h/2,z),(x,y-h/2,z)]
            for x,y,z in samples],surface)

    def sign(self,label,y,z,w,h,finish=MIDNIGHT,edge=TIDE):
        B = self.box
        B(finish,0,y,z,w,h,.193)
        for side in BOTH:
            B(edge,0,y+side*h*.48,z+.1,w+.053,.045,.036)
        self.label_mesh(label,0,y,z+.106,h*.74,w-.42)


def terraces(f):
    """Precisely register every individual guard, fin and ledge to the taper."""
    B = f.box
    tilt = -1 if f.name == 'Robotics' else 1
    accent = {'Data':TIDE,'Sensor':0x427d7e,'Robotics':0x386282}[f.name]
    for j in range(1,f.n):
        deck = 4.26*j
        taper = (j-1)**1.5*.49
        width, center = f.w-taper, tilt*taper*.5
        bays = floor(width/2.8)
        for side in (0,2):
            f.frame(side, True)
            cx = center if not side else -center
            B(MIDNIGHT,cx,deck+.63,.157,width+.22,.138,.166)
            B(CHROME,cx,deck+2.943,.119,width,.074,.228)
            B(INK,cx,deck+3.813,.321,width+.17,.134,.174)
            for i in range(bays):
                x = cx+width*((i+.5)/bays-.5)
                B(SEAL,x,deck+2.133,.094,.061,2.918,.182)
                if (i+j*2+side)%6 in (0,1):
                    B(LIGHT,x+.567,deck+3.352,.023,1.058,.307,.041)
                if i%3 == 0:
                    B(accent,x-.71,deck+1.036,.137,1.226,.673,.061)
            # Projecting blue-grey fascias follow a shallow swell in plan.
            # The top rim is deeper and laminated on the three main crowns.
            phase = 1.36*j/f.n + .23*side
            edge = []
            count = 24 if width >= 40 else 18
            for i in range(count+1):
                t = i/count
                x = cx+(t-.5)*(width+1.586)
                z = .711+(.35-.335*cos(tau*t))*(
                    .88+.31*cos(2.0*tau*t+phase)+.36*cos(tau*t-phase))
                edge.append((x,deck+4.128,z))
            f.ribbon(WHITE,edge,.388,1.532,'Stone')
            f.ribbon(accent,[(x,y-.059,z+.023) for x,y,z in edge],.083,.08)
            if j in (1,f.n-1):
                f.ribbon(LIGHT,[(x,y-.139,z+.039) for x,y,z in edge],.045,.051)
            for s in BOTH:
                # Stacked vertical end fins define a shadowed recess at the
                # narrow end of each stepped screen.
                x = cx+s*(width*.5-.345)
                B(WHITE,x,deck+2.152,.524,.589,3.717,.879)
                B(SHADE,x-s*.329,deck+2.175,.562,.053,3.638,.781)
        for side in (1,3):
            f.frame(side,True)
            dz = center if side == 1 else -center
            z = dz-taper*.5
            # The opaque end wall of the walkable shell projects .4 m.
            B(GLASS,0,deck+2.246,z+.436,f.d-.96,2.852,.053)
            B(INK,0,deck+3.739,z+.46,f.d+.352,.185,.119)
            B(SEAL,0,deck+.764,z+.434,f.d+.157,.186,.117)
            B(CHROME,0,deck+2.965,z+.513,f.d-.82,.061,.119)
            n = round(f.d/1.844)
            for j2 in range(n+1):
                x = (f.d-.962)*(j2/n-.5)
                B(WHITE,x,deck+2.258,z+.481,.108,2.871,.178)
                if (j+j2)%6==1:
                    B(LIGHT,x+.421,deck+3.282,z+.475,.618,.188,.019)
            B(WHITE,0,deck+4.156,z+.634,f.d+1.445,.304,.457)
            B(accent,0,deck+4.099,z+.872,f.d+1.492,.058,.051)
            # Folded screen across the middle third of the side windows.
            for i in range(-5,6):
                y = deck+1.362+i*.188+1.039
                B(CHROME,0,y,z+.611,f.d*.357,.054,.308)
            for s in BOTH:
                B(accent,s*f.d*.179,deck+2.406,z+.625,.075,2.114,.359)
    # The tapered-side level jumps are large enough for glass terrace rails.
    f.frame()
    for j in range(3,f.n):
        taper = (j-1)**1.5*.49
        lower = (j-2)**1.5*.49
        x = tilt*(-f.w*.5+lower-.631)
        y = j*4.26+.22
        B(GLASS,x,y+.561,0,.044,1.051,f.d-.15)
        B(CHROME,x,y+1.113,0,.092,.079,f.d-.101)
        B(SEAL,x,y+.094,0,.113,.123,f.d-.05)
        for i in range(9):
            B(CHROME,x,y+.572,(i-4)*(f.d-.235)/8,.062,1.127,.051)
        for s in BOTH:
            B(CHROME,x+tilt*(taper-lower)/2,y+1.113,s*(f.d/2-.105),
              taper-lower+.11,.079,.069)


def lobby(f):
    B = f.box
    f.frame(0,True)
    # Accent the original lettering without obscuring its visible face at 4.96.
    B(CHROME,0,4.048,4.918,23.995,.134,.327)
    B(LIGHT,0,4.124,5.041,23.794,.043,.084)
    B(WHITE,0,5.472,4.806,24.24,.146,.638)
    f.sign(f.label,5.842,4.91,14.29,.689,SEAL,FOAM)
    B(INK,0,5.394,2.442,23.73,.07,4.865)
    B(CHROME,0,6.231,4.883,14.503,.115,.477)
    for s in BOTH:
        # Stainless columns and cylindrical lanterns wrap the original shafts.
        x = s*10.51
        for y,rad,h,col in ((.29,.323,.418,STEEL),(.565,.328,.121,CHROME),
                            (2.09,.267,3.013,SEAL),(3.668,.375,.277,WHITE)):
            f.tube(col,(x,y-h/2,4),(x,y+h/2,4),rad,12)
        for y in (.725,3.39):
            f.tube(LIGHT,(x,y-.043,4),(x,y+.043,4),.281,12)
        B(LIGHT,x,2.111,4.263,.052,2.004,.042)
        for i in range(8):
            xx = s*(.617+i*1.374)
            B(WHITE,xx,3.841,2.484,.066,.112,4.717)
            if i % 2:
                f.tube(SHADE,(xx,5.506,4.714),(xx,7.854,.487),.046)
        for i in range(12):
            # The two reliefs echo an instrument trace, an optical ray bundle
            # and a servo joint respectively.
            if f.name=='Sensor':
                h = .669-.128*(i%4)
            elif f.name=='Robotics':
                h = .794 if i in (0,1,5,6,10,11) else .342
            else:
                h = .49+.278*sin(i*.82)
            B(FOAM if i%3 else LIGHT,s*(7.126+i*.352),4.742,4.992,.133,h,.106)
        B(INK,s*(f.w/2-.264),2.099,.184,.467,3.967,.468)
        B(FOAM,s*(f.w/2-.264),2.18,.432,.062,3.271,.077)
        for i in range(floor((f.w*.5-10.6)/2)):
            x = s*(11.3+i*2)
            B(SEAL,x,2.972,.182,1.81,.068,.087)
            B(STEEL,x,1.953,.162,.045,3.209,.079)
            B(CHROME,x,.485,.175,1.824,.146,.283)
    for side in (1,2,3):
        f.frame(side,True)
        edges = round(f.width/2)
        for i in range(edges):
            x = f.width*((i+.5)/edges-.5)
            if side == 2:
                B(GLASS,x,2.071,.046,1.795,3.07,.084)
            B(WHITE,x-.95,2.082,.124,.118,3.705,.266)
        B(SEAL,0,2.786,.162,f.width,.073,.11)
        B(CHROME,0,.447,.133,f.width,.166,.236)


def dish(f,x,y,z,r):
    """A mesh paraboloid with rear ribs and a raised receiver on three struts."""
    base = Vector((x,y,z))
    normal = Vector((.38,.648,.63)).normalized()
    a = Vector((normal.z,0,-normal.x)).normalized()
    b = normal.cross(a)
    hub = base + Vector((0,1.52*r,0))
    f.tube(STEEL,base,hub,.163*r,12)
    for i in range(4):
        t = i*pi/2
        f.tube(CHROME,base+Vector((.81*r*cos(t),0,.81*r*sin(t))),hub,.061*r)
    def point(t,d):
        return hub+r*(a*d*cos(t)+b*d*sin(t)+normal*(d*d*.317))
    count = 32
    pts = [hub]
    faces = []
    for i in range(count):
        pts.extend(point(tau*i/count,j/5) for j in range(1,6))
        row, nxt = 1+5*i,1+5*((i+1)%count)
        faces.append((0,row,nxt))
        for j in range(4):
            faces.append((row+j,row+j+1,nxt+j+1,nxt+j))
    f.shape(WHITE,pts,faces,'Metal')
    end = hub+normal*r*1.23
    for i in range(8):
        t = tau*i/8
        f.tube(SHADE,hub,point(t,1),.025*r,6)
        if i%2 == 0:
            f.tube(STEEL,point(t,.89),end,.022*r,6)
    f.tube(INK,end-normal*r*.18,end+normal*r*.08,.097*r,10)


def mast(f,x,y,z,h):
    B=f.box
    B(STEEL,x,y+.198,z,1.41,.454,1.41)
    for i in range(3):
        a, b = i*tau/3, (i+1)*tau/3
        def point(t,j):
            r = .624-j*.064
            return (x+cos(t)*r,y+.359+j*h/5,z+sin(t)*r)
        f.tube(CHROME,point(a,0),point(a,5),.061)
        for j in range(5):
            f.tube(STEEL,point(a,j+1),point(b,j+1),.034,5)
            f.tube(CHROME,point(a,j),point(b,j+1),.035,5)
        p = point(a,4)
        B(WHITE,p[0]+cos(a)*.116,p[1],p[2]+sin(a)*.116,.226,1.756,.218)
    f.tube(INK,(x,y+h,z),(x,y+h+1.75,z),.056)
    B(LIGHT,x,y+h+1.746,z,.132,.17,.132)
    for s in BOTH:
        f.tube(CHROME,(x,y+h+.72,z),(x+s*1.13,y+h+.72,z),.051)
        f.tube(SEAL,(x+s*1.13,y+h+.62,z),(x+s*1.13,y+h+1.274,z),.109)


def rooftop(f):
    """Parapet, cooling banks, screening and instruments set on the existing decks."""
    f.frame()
    B = f.box
    h = f.n*4.26
    for s in BOTH:
        z = s*(f.d*.22+.03)
        B(INK,0,h+1.119,z,f.w*.451,1.393,.133)
        for j in range(9):
            B(CHROME,0,h+.51+j*.15,z+s*.077,f.w*.454,.059,.16)
        for j in range(7):
            B(STEEL,f.w*.445*(j/6-.5),h+1.11,z+s*.161,.119,1.538,.122)
        B(PANEL,0,h+1.951,z,f.w*.471,.167,.445)
        for i in range(-2,3):
            fan(f,2.36*i,h+2.291,s*1.094,.761)
    tilt = -1 if f.name=='Robotics' else 1
    edge = tilt*(f.w/2-3.51)
    for j in range(-1,2):
        B(SEAL,edge,h+1.224,3*j,2.554,1.975,2.71)
        B(WHITE,edge,h+2.181,3*j,2.649,.198,2.853)
        fan(f,edge,h+2.292,j*3,.991)
    def base(x,z=0):
        B(WHITE,x,h+2.111,z,2.701,.34,2.71)
        B(STEEL,x,h+2.301,z,2.559,.068,2.554)
    if f.name == 'Data':
        base(-8.557)
        base(9.156,.6)
        mast(f,-8.557,h+2.311,0,5.721)
        dish(f,9.156,h+2.332,.6,1.792)
    elif f.name == 'Sensor':
        base(7.731)
        base(-7.731)
        dish(f,7.731,h+2.332,0,1.662)
        dish(f,-7.731,h+2.332,0,1.366)
    else:
        base(9.371)
        mast(f,9.371,h+2.311,0,4.319)


def bridge(f):
    # A separate coordinate frame at the glazed connector above the road.
    f.x, f.z, f.w, f.d = 33,417,14.3,6
    B=f.box
    for side in (0,2):
        f.frame(side, True)
        B(MIDNIGHT,0,7.495,.251,14.331,.449,.158)
        B(CHROME,0,10.913,.189,14.489,.246,.52)
        B(LIGHT,0,10.776,.419,14.23,.08,.075)
        for j in range(10):
            x = -7+j*1.4
            B(CHROME,x,9.091,.203,.066,3.074,.15)
            B(SEAL,x+.7,8.644,.117,1.376,.077,.137)
            f.tube(WHITE,(x,10.531 if j%2 else 7.696,.309),
                   (x+1.4,7.696 if j%2 else 10.531,.309),.068)
    f.frame()
    for j in range(-4,5):
        B(INK,1.53*j,7.18,0,.144,.144,6.21)
        B(LIGHT,1.53*j,7.097,0,.081,.057,4.831)


def classic_windows(f):
    """Architectural bays match the procedural walls, including the 21.2 m foyer."""
    B=f.box
    hotel=f.name=='Haiji'
    flat=f.name=='Workshop'
    building_h = f.n*4.05+.48
    for side in range(4):
        f.frame(side,True)
        w=f.width
        count=floor((w-3)/4.45+.5)
        bay=(w-3)/count
        ww=bay*.68
        B(REVEAL,0,4.305,.329,w+.631,.068,.23)
        B(LIME,0,building_h+.205,.703,w+.846,.147,.257)
        for i in range(count):
            x=bay*(i-(count-1)/2)
            if side==0 and abs(x)<(7.37 if hotel else 6.83):
                continue
            front = side in (0,2)
            if side or abs(x)>12.15:
                B(BRONZE,x,1.488,.361,ww,.067,.073)
            for j in range(1,f.n):
                y=j*4.05+2.245
                if front:
                    for s in BOTH:
                        B(BRONZE,x+s*ww*.306,y,.346,.055,2.556,.092)
                B(LINEN,x,y+1.441,.273,ww+.421,.154,.488)
                if hotel and front:
                    # Projecting Juliet rail, with a solid lower kick plate.
                    B(COPPER,x,y-1.303,.658,ww+.269,.139,.802)
                    B(GLASS,x,y-.996,1.018,ww+.138,.481,.046)
                    B(BRONZE,x,y-.674,1.019,ww+.227,.084,.127)
                    for s in BOTH:
                        B(BRONZE,x+s*ww*.497,y-1.034,1.012,.064,.701,.119)
                        B(BRONZE,x+s*ww*.497,y-.681,.67,.069,.069,.733)
                elif front:
                    B(STEEL,x,y+1.283,.623,ww+.131,.082,.993)
                if (i+j*3+side)%5 == 0:
                    B(LIGHT,x,y+.928,.307,ww-.132,.374,.022)
            # Open-bracket cornice and rainwater stack at the end of each run.
            if not flat:
                B(BRONZE,x,building_h+1.604,.895,.109,.212,1.471)
            if i%5==1 and (side or abs(x)>14):
                px=x+bay*.488
                f.tube(BRONZE,(px,.091,.466),(px,building_h+.177,.466),.082)
                for y in (.55,4.611,9.04,13.054,16.111):
                    B(STEEL,px,y,.291,.224,.067,.542)
        if flat:
            B(COPPER,0,building_h+.303,.413,w+.861,.26,.731)
            B(STEEL,0,building_h+.436,.424,w+.91,.074,.851)
            # Guard rails stand on the concrete roof slab, behind its edge.
            B(CHROME,0,building_h+1.494,-.711,w-1.35,.072,.072)
            B(IRON,0,building_h+.963,-.711,w-1.35,.055,.055)
            for i in range(count+1):
                B(IRON,(i/count-.5)*(w-1.412),building_h+.959,-.711,.071,1.134,.074)
            continue
        # Meet the sprung tile eave with a recessed line of timber brackets.
        B(WOOD,0,building_h+1.711,1.238,w+2.812,.266,1.086)
        B(LINEN,0,building_h+1.836,1.662,w+3.296,.061,.464)
        B(IRON,0,building_h+2.028,1.864,w+3.922,.244,.278)
        if hotel:
            B(GILT,0,building_h+1.589,1.787,w+2.821,.051,.044)
    f.frame()
    if flat:
        y=building_h+.391
        # Catch the existing 5 x 6 m access hut and terminate the pipework
        # on its western wall, just short of the dish support.
        center=.24*f.w
        B(STEEL,center,y+2.114,0,5.259,.121,6.247)
        B(WHITE,center,y+2.209,0,5.41,.089,6.426)
        B(STEEL,center-.904,y+.986,3.034,1.171,1.987,.117)
        B(IRON,center-.899,y+1.014,3.115,1.032,1.882,.058)
        B(CHROME,center-.559,y+.961,3.179,.193,.049,.092)
        B(INK,center+1.103,y+1.391,3.109,1.295,.961,.176)
        for i in range(7):
            B(PANEL,center+1.103,y+1.078+i*.106,3.213,1.26,.048,.161)
        x=6.641
        B(STEEL,x,y+.35,3,2.814,.728,2.841)
        B(WHITE,x,y+.74,3,2.967,.131,2.957)
        dish(f,x,y+.803,3,1.466)
        for i in range(4):
            x=-13.51+i*3.02
            B(STEEL,x,y+.749,-1,2.601,1.511,2.803)
            B(PANEL,x,y+1.515,-1,2.705,.142,2.903)
            fan(f,x,y+1.592,-1,1.064)
            for j in range(7):
                B(LINEN,x,y+.261+j*.159,.473,2.313,.061,.176)
        for s in BOTH:
            z=1.521+s*.267
            f.tube(COPPER,(-14,y+.31,z),(center-2.491,y+.31,z),.127)
            for i in range(8):
                B(IRON,-13+3*i,y+.125,1.512+s*.267,.152,.269,.335)
            for i in range(4):
                x=-13.51+i*3.02+s*.422
                f.tube(COPPER,(x,y+.31,z),(x,y+.31,.263),.093)
                f.tube(STEEL,(x,y+.31,.563),(x,y+.31,.754),.139)
        return
    side=f.d/2+2
    span=f.w/2+2
    length=span-.83*side
    h=building_h+2.22+min(6.1,f.d*.24)
    B(IRON,0,h+.071,0,length*2+.32,.25,.476)
    B(STEEL,0,h+.209,0,length*2+.583,.067,.314)
    # Ridge-end finials rest on the existing hip surfaces.
    for s in BOTH:
        for i in range(3):
            B(IRON,s*(length-.288+i*.163),h+.179+i*.116,0,
              .776-.179*i,.169,.577-.123*i)
    if not hotel:
        # Supports straddle the ridge and follow the pitch to the rafters.
        x = -21.014
        for s in BOTH:
            for k in BOTH:
                B(STEEL,x+s*.768,h+.043,k*.962,.102,1.124,.104)
            B(IRON,x,h+.526,s*.955,1.961,.123,.176)
        B(SHADE,x,h+.642,0,2.141,.148,2.321)
        mast(f,x,h+.714,0,3.862)


def hotel(f):
    f.frame(0,True)
    B=f.box
    # An arched upper loggia sits between the existing window bays.
    B(REVEAL,0,12.038,.487,14.004,15.507,.107)
    for i in range(-1,2):
        cx=i*4.22
        B(INK,cx,10.916,.567,4.112,12.912,.095)
        for j in range(3):
            for k in (-1,0,1):
                B(GLASS,cx+k*1.162,7.304+j*3.891,.643,1.101,3.732,.068)
        # Upper fanlight cut as a half disc with radial bronze glazing bars.
        arc_center=16.999
        radius=1.741
        pts=[(cx,arc_center,.675)]
        pts.extend((cx+radius*cos(pi*j/24),arc_center+radius*sin(pi*j/24),.675)
                   for j in range(25))
        f.shape(GLASS,pts,[(0,j+1,j+2) for j in range(24)])
        for j in range(7):
            t=pi*j/6
            f.tube(BRONZE,(cx,arc_center,.72),
                   (cx+radius*cos(t),arc_center+radius*sin(t),.72),.036,6)
        f.arc(LINEN,cx,arc_center,.797,1.861,.251,0,pi,28)
        f.arc(BRASS,cx,arc_center,.788,.686,.066,0,pi,16)
        f.arc(COPPER,cx,arc_center,.992,1.672,.068,0,pi,28)
        B(LIME,cx,18.912,1.012,.404,.512,.239)
        for j in range(4):
            B(BRASS,cx,5.36+j*3.89,.736,3.541,.072,.063)
    for i in range(4):
        x=(i-1.5)*4.22
        B(REVEAL,x,10.735,.737,.714,12.63,1.416)
        for j in range(11):
            B(LIME if j%3 else LINEN,x,5.059+j*1.127,1.47,.676,1.11,.105)
        B(LIME,x,16.803,.912,.889,.524,1.716)
        B(WOOD,x,16.466,.922,.824,.118,1.655)
    for j in range(4):
        B((WOOD,LINEN,BRONZE,WOOD)[j],0,19.335+j*.183,.871,
          14.35+.357*j,.185,1.856+j*.216)
    for s in BOTH:
        for i in range(7):
            x=s*(.715+i*1.017)
            B(WOOD,x,19.103,1.251,.154,.386,1.246)
            B(BRASS,x,18.961,1.577,.233,.072,.491)
    # Curved copper marquee above the Chinese sign. The stepped front edge
    # carries the hotel name and a fine row of downlights.
    arch=[]
    for i in range(33):
        x=(i-16)*.436
        arch.append((x,5.35,4.073+1.532*(1-(x/7.13)**2)))
    f.ribbon(WOOD,arch,.282,4.517)
    f.ribbon(BRASS,[(x,y+.105,z+.071) for x,y,z in arch],.098,.144)
    f.ribbon(LIGHT,[(x,y-.122,z+.017) for x,y,z in arch],.047,.042)
    for x,y,z in arch[1::2]:
        B(LIGHT,x,y-.164,z-.242,.073,.052,.092)
    for s in BOTH:
        # Hanging lanterns and bronze collars around the existing posts.
        x=s*5.67
        B(WOOD,x,2.13,3,.589,2.876,.588)
        for y in (.827,3.535):
            B(BRASS,x,y,3,.657,.073,.659)
        for dx in BOTH:
            B(COPPER,x+dx*.242,2.154,3.305,.041,2.619,.041)
        for j in range(0 if s<0 else 1,11):
            B(COPPER,x*j/11,3.952,1.947,.068,.109,3.424)
        x=s*4.648
        z=2.512
        f.tube(BRONZE,(x,3.511,z),(x,4.021,z),.041)
        for y in (2.817,3.552):
            f.tube(WOOD,(x,y-.056,z),(x,y+.053,z),.262,8)
            f.tube(GILT,(x,y-.012,z),(x,y+.012,z),.273,8)
        f.tube(LIGHT,(x,2.849,z),(x,3.541,z),.199,8)
        for i in range(6):
            t=tau*i/6
            B(BRONZE,x+.209*cos(t),3.184,z+.209*sin(t),.026,.691,.026)
        B(BRASS,x,2.682,z,.081,.193,.081)
    B(BRONZE,0,8.399,1.622,13.421,1.516,.38)
    f.sign(f.label,8.419,1.851,13.218,1.247,RUBY,GILT)
    for side in BOTH:
        B(WOOD,0,8.42+side*.811,1.271,13.63,.151,1.577)
    # Abstract sunrise over water above the entrance.
    f.tube(BRONZE,(0,12.926,.749),(0,12.926,1.076),1.716,48)
    f.tube(RUBY,(0,12.926,1.07),(0,12.926,1.118),1.583,48)
    f.arc(GILT,0,12.926,1.121,1.542,.058)
    f.arc(GILT,0,12.926,1.121,.677,.108,0,pi,23)
    for j in range(9):
        a=pi*j/8
        f.tube(GILT,(.831*cos(a),12.926+.831*sin(a),1.172),
               (1.179*cos(a),12.926+1.179*sin(a),1.172),.049,6)
    for j in range(4):
        B(GILT,0,12.81-j*.241,1.169,2.253-.364*j,.078,.069)


def laboratory(f):
    B=f.box
    f.frame(0,True)
    annex=f.name=='Workshop'
    # Vertical acoustic fins and signed horizontal datum at each slab edge.
    B(INK,0,10.584,.464,13.598,12.629,.125)
    for i in range(-3,4):
        x=1.843*i
        for j in range(3):
            B(GLASS,x,6.698+j*3.881,.583,1.798,3.764,.112)
        B(WHITE,x-.911,10.571,.795,.102,12.346,.684)
        B(SEAL,x-.921,10.621,1.102,.163,12.279,.202)
    for i in range(4):
        y=4.781+i*3.88
        B(WHITE,0,y,.995,13.563,.151,1.293)
        B(FOAM,0,y+.149,1.319,13.7,.143,.187)
    for s in BOTH:
        B(LINEN,s*6.911,10.515,.748,.645,12.299,1.508)
        B(CHROME,s*6.911,10.535,1.536,.349,12.332,.066)
        B(IRON,s*6.906,10.553,1.574,.126,12.323,.054)
        for i in range(7):
            B(STEEL,s*5.67,.897+i*.406,3,.604,.392,.587)
        for j in range(4):
            x=s*(2.22+j*.912)
            f.tube(CHROME,(x,5.281,3.555),(x,6.751,.879),.045,6)
        for j in range(7):
            B(SEAL,s*(.89+j*.741),3.957,1.91,.082,.107,3.476)
    f.sign(f.label,7.054,1.726,10.43,.993,SEAL if not annex else STEEL,CHROME)
    if annex:
        for i in range(-7,8):
            B(COPPER,i*.799,11.971,1.298,.271,7.631,.271)
            B(LIGHT,i*.799,9.891+sin(i*.743),1.461,.051,2.227,.039)
    else:
        # Braced shade following the curve of a wave probe record.
        for j in range(4):
            pts=[(i*.303,9.97+.788*j+.982*sin(i*.201+j*.31),1.617)
                 for i in range(-21,22)]
            f.ribbon(CHROME if j!=2 else TIDE,pts,.126,.591)
        for i in range(-5,6):
            B(IRON,1.056*i,14.896,.977,.242,2.622,.342)
            B(LIGHT,1.056*i,15.352,1.163,.124,1.152,.051)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    mats = {
        'Stone':material('Innovation • architectural finishes',0xffffff,.718,.08,True),
        'Metal':material('Innovation • brushed metal',0xffffff,.387,.32,True),
        GLASS:material('Glass • marine elevations',0x567589,.218,.247),
        LIGHT:material('Warm • marine marquees',0xffeac1,.476),
    }
    for index,args in enumerate(PAVILIONS):
        f=Building(*args)
        terraces(f)
        lobby(f)
        rooftop(f)
        if index==0:
            bridge(f)
        f.finish(mats)
    for b in DATA['buildings']:
        if b['name'] not in CAMPUS:
            continue
        name,label,n,rot=CAMPUS[b['name']]
        w,d=b['w'],b['d']
        if name=='Workshop':
            w,d=d,w
        f=Building(b['name'],name,label,b['x'],b['z'],w,d,n,b['angle']+rot)
        classic_windows(f)
        if name=='Haiji':
            hotel(f)
        else:
            laboratory(f)
        f.finish(mats)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.type='MATERIAL'
                space.overlay.show_overlays=False
                space.region_3d.view_location=(-3,-426,17)
                space.region_3d.view_distance=116
                space.region_3d.view_rotation=Vector((.28,1,.436)).to_track_quat('-Z','Y')
    for path in (BLEND,GLB):
        path.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',
                              export_yup=True,export_materials='EXPORT',
                              export_vertex_color='MATERIAL')
    # The halls exporter operates on its module's GLB path.
    common.GLB=GLB
    common.compact_attributes()
    print('Output sizes',BLEND.stat().st_size,GLB.stat().st_size)


if __name__=='__main__':
    main()
