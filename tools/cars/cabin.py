"""Running gear and interiors for the six branch campus cars, in metres."""
from math import pi, tau, sin, cos

# driver eye, door card X, dashboard top, windscreen base Z, rear bulkhead,
# steering centre Y/Z, floor, and plate Y/Z front and rear.
seats = {
    'm4': ((.374,1.145,-.185),.805,.901,.76,-1.38,.802,.226,.24, .405,2.429,.606,-2.4),
    'carrera': ((.36,1.066,-.29),.695,.809,.55,-1.02,.73,.105,.18, .355,2.296,.385,-2.273),
    'g63': ((.437,1.565,.005),.815,1.216,.91,-1.97,1.10,.48,.48, .54,2.337,.51,-2.327),
    'mx5': ((.335,1.01,-.36),.655,.753,.35,-.84,.682,.016,.155, .334,1.991,.372,-1.971),
    'su7': ((.393,1.185,-.13),.842,.903,.88,-1.54,.799,.288,.24, .345,2.508,.418,-2.497),
    'mini': ((.373,1.146,-.05),.716,.898,.84,-1.6,.802,.44,.27, .427,1.951,.664,-1.941),
}
# Number of spokes, opening angle of a split pair, sweep, diamond-cut face,
# brake colour, half tyre width and proportion of sidewall.
rims = {
    'm4': (5,.143,.16,0xd7dde0,0x2580ff,.133,.766),
    'carrera': (5,.096,-.09,0xf1f1ee,0xd61e17,.135,.773),
    'g63': (10,0,.04,0x92979a,0xe93118,.142,.708),
    'mx5': (8,0,-.085,0x687181,0xec2836,.105,.727),
    'su7': (5,.185,.28,0xd2dcdf,0xffc21a,.126,.747),
    'mini': (6,0,.24,0xe3ded5,0x73787a,.11,.683),
}


def wheel(c):
    count, fork, sweep, steel, brake, t, ratio = rims[c.id]
    r, lip = c.wheel, c.wheel * ratio
    tire = 0x17191d
    c.part = 'wheel'

    def ring(x, radius, n=36):
        return [(x, radius*cos(i*tau/n), radius*sin(i*tau/n)) for i in range(n+1)]

    def lathe(color, profile):
        c.grid(color,[ring(x,rad) for x,rad in profile])

    lathe(tire,[(-t,lip),(-t*.99,r-.037),(-t*.83,r-.009),(-t*.69,r),
                (t*.69,r),(t*.83,r-.009),(t,r-.037),(t,lip),(-t,lip)])
    for dx in (-.4,0,.4):
        lathe(0x0d0e11,[(t*dx-.003,r+.0004),(t*dx+.003,r+.0004)])
    lathe(0x292c32,[(t+.001,lip+.016),(t+.001,lip+.019)])
    lathe(0x22242b,[(-t,lip*.967),(t,lip*.967),(t,lip+.005)])
    lathe(steel,[(t-.001,lip-.009),(t+.003,lip-.004),(t,lip+.002)])
    disk = lip*.76
    c.rod(0x42454b,(-t,0,0),(t*.35,0,0),lip*.967,32)
    c.rod(0x898d91,(t*.42,0,0),(t*.56,0,0),disk,36)
    for j in range(24):
        a = j*tau/24
        y,z = cos(a)*disk*.86,sin(a)*disk*.86
        c.face(0x28292c,[(t*.57,y+.006*cos(k*pi/3),z+.006*sin(k*pi/3)) for k in range(6)])

    def blade(a, angle, start, width, tip, x, col):
        def level(k,b,w):
            return [(x,k*lip*cos(b+d),k*lip*sin(b+d)) for d in (-w,w)]
        c.grid(col,[level(start,a,width),level(.69,a+angle*.42,tip*.86),
                    level(.993,a+angle,tip)])
    for i in range(count):
        a = i*tau/count
        if fork:
            blade(a,0,.15,.35,.067,t*.9,0x343940)
        for side in ((-1,1) if fork else (1,)):
            angle = sweep + side*fork
            b = a + side*fork*.49
            blade(b,angle,.19,.28,.127 if not fork else .078,t*.933,0x2b3036)
            blade(b,angle,.23,.18,.094 if not fork else .042,t*.95,steel)
    c.rod(0x252932,(t*.7,0,0),(t,0,0),lip*.288,18)
    for i in range(5):
        a = i*tau/5
        y,z = .049*cos(a),.049*sin(a)
        c.rod(steel,(t,y,z),(t+.006,y,z),.007,6)
    c.rod(steel,(t,0,0),(t+.003,0,0),.032,16)
    c.rod(0x17181a,(t+.003,0,0),(t+.005,0,0),.026,16)
    c.part = 'caliper'
    c.box(brake,(t*.66,0,-disk*.85),(.044,.156,.068),.018)
    c.box(0xe6e4d9,(t*.66+.023,0,-disk*.85),(.003,.064,.008))


def cabin(c):
    eye,x,top,front,rear,sy,sz,floor,fy,fz,by,bz = seats[c.id]
    dx,ey,ez = eye
    c.steering = (dx,sy,sz)
    c.root['eye'] = list(eye)
    c.root['plates'] = [fy,fz,by,bz]
    c.root['steer'] = list(c.steering)
    hide = 0x252730
    leather = dict(m4=0x80342b, carrera=0x594030, g63=0x733526, mx5=0x342f35,
                   su7=0xe0c8a5, mini=0xa26648)[c.id]
    trim = 0xaab2be
    seam = 0xcdcdcc if c.id=='mini' else 0xac9680
    c.part = 'cabin'
    c.box(hide,(0,floor,(front+rear)/2),(2*x,.09,front-rear))
    c.box(hide,(0,(top+floor)*.5,rear),(x*2,top-floor,.075))
    c.box(hide,(0,(top+floor)*.5,front),(x*2,top-floor,.065))
    belt = min(top,.854) if c.id in ('m4','su7') else top
    for s in (-1,1):
        # Door card, arm rest, brushed handle and a contrasting stitched insert.
        c.box(hide,(s*x,(belt+floor)/2,(front+rear)*.5),(.052,belt-floor,front-rear))
        c.box(leather,(s*(x-.028),top-.188,ez),(.049,.18,.76),.023)
        c.box(hide,(s*(x-.048),top-.235,ez),(.084,.056,.58),.019)
        c.box(trim,(s*(x-.056),top-.112,ez+.238),(.012,.019,.112),.005)
        z = ez-.16
        c.box(hide,(s*dx,ey-.568,ez+.067),(.466,.148,.496),.056)
        c.box(leather,(s*dx,ey-.489,ez+.06),(.336,.047,.446),.022)
        c.box(hide,(s*dx,ey-.331,z),(.47,.548,.148),.056,(.146,0,0))
        c.box(leather,(s*dx,ey-.329,z+.064),(.324,.486,.055),.022,(.146,0,0))
        for sign in (-1,1):
            c.box(hide,(s*dx+sign*.194,ey-.332,z+.102),(.079,.427,.137),.037,(.146,0,0))
            c.rod(seam,(s*dx+sign*.144,ey-.521,z+.13),(s*dx+sign*.144,ey-.127,z+.079),.003,5)
            c.rod(trim,(s*dx+sign*.064,ey-.123,z-.028),(s*dx+sign*.064,ey+.05,z-.028),.009)
        c.box(hide,(s*dx,ey-.024,z-.034),(.264,.195,.14),.059)
        c.box(leather,(s*dx,ey-.018,z+.021),(.216,.154,.047),.021)
        for i in range(4):
            c.box(hide,(s*dx,ey-.438+i*.068,z+.117-i*.01),(.26,.007,.005))
    if c.id in ('g63','su7','mini','m4'):
        c.box(leather,(0,floor+.195,rear+.31),(x*1.82,.145,.5),.055)
        c.box(hide,(0,(floor+top)*.5,rear+.128),(x*1.86,top-floor,.193),.067,(.13,0,0))
        for s in (-1,1):
            c.box(hide,(s*dx,top+.034,rear+.112),(.245,.192,.123),.048)
    c.box(hide,(0,floor+.115,ez+.18),(.216,.24,.802),.047)
    c.box(leather,(0,floor+.248,ez-.041),(.186,.063,.291),.027)
    c.rod(0x3e4247,(0,floor+.222,ez+.306),(0,floor+.337,ez+.306),.029)
    c.box(0x101218,(0,floor+.345,ez+.306),(.063,.069,.091),.026)
    # Dash cowl and vent band. Cluster plane and odometer are driven by JS.
    dash = sz+.205
    # Move the gauges into the gap between the hub and the upper rim.
    cluster = top-.074+{'mx5':.032,'carrera':.023,'g63':-.021}.get(c.id,0)
    c.root['cluster'] = [dx,cluster,dash-.058]
    c.root['navigation'] = [0,top-(.047 if c.id=='mini' else .075),dash-.094]
    c.box(hide,(0,top-.126,(dash+front)/2),(2*x,.253,front-dash+.043),.046)
    c.box(0x383e44,(0,top-.162,dash-.009),(2*x-.043,.09,.055),.023)
    c.box(trim,(0,top-.129,dash-.041),(2*x-.11,.012,.018))
    c.box(0x080913,(dx,cluster,dash-.024),(.376,.156,.06),.012)
    accent = 0x35ddd3 if c.id=='su7' else 0xd13429 if c.id=='mx5' else 0x468ed4
    c.box(accent,(0,top-.188,dash-.042),(x*1.91,.006,.009))
    for u in (-x*.83,-x*.49,x*.84):
        c.box(0x0b0d11,(u,top-.063,dash-.018),(.141,.062,.022),.009)
        for j in range(3):
            c.box(0x565960,(u,top-.08+.017*j,dash-.03),(.129,.005,.009))
    if c.id=='mini':
        c.rod(trim,(0,top-.068,dash-.066),(0,top-.068,dash),.144,32)
        c.rod(0x11171e,(0,top-.068,dash-.071),(0,top-.068,dash-.066),.134,32)
    else:
        w = .326 if c.id in ('su7','g63') else .254
        c.box(0x10141a,(0,top-.075,dash-.051),(w,.166,.067),.016)
    for i in (-1,0,1):
        c.rod(trim,(i*.064,top-.227,dash-.067),(i*.064,top-.227,dash),.021,16)
        c.rod(0x16191e,(i*.064,top-.227,dash-.071),(i*.064,top-.227,dash-.067),.017,16)
    c.rod(hide,(dx,sy,sz),(dx,sy-.08,dash+.054),.049)
    c.part = 'steer'
    c.tube(0x17191f,[(.17*cos(i*tau/36),max(-.156,.17*sin(i*tau/36)),0) for i in range(36)],.015,8,True)
    c.rod(0x232630,(0,0,-.025),(0,0,.028),.067,20)
    for i in (-1,1):
        c.box(0x303338,(i*.104,-.004,0),(.117,.053,.025),.009,(0,0,i*.13))
        c.box(trim,(i*.106,-.026,-.014),(.106,.008,.007),0,(0,0,i*.13))
        for j in (-1,0,1):
            c.box(0xa3aab2,(i*(.104+j*.016),.001,-.015),(.008,.007,.004))
        c.rod(trim,(i*.046,-.041,0),(i*.02,-.146,0),.01)
    c.box(accent,(0,.166,0),(.024,.033,.034),.005)
    # Individual steering wheels retain the real direction of their centre badges.
    c.rod(trim,(0,0,-.031),(0,0,-.026),.026,20)
    c.rod(0x1d252e,(0,0,-.033),(0,0,-.032),.021,20)
    if c.id == 'm4':
        for i in range(4):
            arc = [(0,0,-.0335)]+[(.017*cos(j*tau/32),.017*sin(j*tau/32),-.0335)
                                 for j in range(8*i,8*i+9)]
            c.face(0x2786da if i%2 else 0xf5f5f3,arc)
    elif c.id == 'g63':
        for i in range(3):
            a = pi/2+i*tau/3
            c.rod(trim,(0,0,-.034),(.02*cos(a),.02*sin(a),-.034),.002)
    elif c.id == 'mini':
        c.rod(trim,(-.036,0,-.034),(.036,0,-.034),.002)
    elif c.id == 'su7':
        c.box(0xf07326,(0,0,-.034),(.03,.03,.003),.001)
    elif c.id == 'mx5':
        c.tube(trim,[(-.018,.007,-.034),(-.005,.002,-.034),(0,-.008,-.034),
                     (.005,.002,-.034),(.018,.007,-.034)],.0019)
    elif c.id == 'carrera':
        c.face(0xc6a351,[(-.014,.017,-.034),(.014,.017,-.034),
                         (.011,-.008,-.034),(0,-.017,-.034),(-.011,-.008,-.034)])
        for i in (-1,1):
            c.box(0x902630,(i*.008,i*.005,-.035),(.009,.009,.002))
    # A separate seated occupant is hidden in first-person view.
    c.part = 'driver'
    c.ball(0x304458,(dx,ey-.286,ez-.027),(.187,.227,.125))
    c.ball(0xc39070,(dx,ey-.022,ez),(.091,.117,.102))
    c.ball(0x201e20,(dx,ey+.029,ez-.019),(.097,.083,.103))
    c.rod(0xb5896b,(dx,ey-.164,ez),(dx,ey-.085,ez),.06)
    for s in (-1,1):
        elbow = (dx+s*.181,sy-.055,ez+.161)
        hand = (dx+s*.156,sy+.051,sz)
        c.rod(0x304458,(dx+s*.127,ey-.198,ez),elbow,.054)
        c.rod(0x374e66,elbow,hand,.038)
        c.ball(0xb98161,hand,(.031,.042,.037),10)
