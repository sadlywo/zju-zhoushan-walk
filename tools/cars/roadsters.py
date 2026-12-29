"""992 Carrera coupé and ND soft-top roadster, built in metres, +Z forward.

The body is lofted through longitudinal stations and transverse sections.
Proportions and lighting signatures are interpreted from public views:
https://newsroom.porsche.com/en/press-kits/60-Years-Porsche-911/8.-Generation---Design-und-Modellvarianten.html
https://newsroom.mazda.com/en/publicity/release/2015/201512/151207a.html
https://clicccar.com/2015/06/28/313903/nd-roadster_19/
"""
from math import cos, sin, pi, tau, sqrt, exp

SIDES = (-1, 1)


def mix(a, b, u):
    return a + u*(b-a)


def lerp(a, b, u):
    return tuple(mix(x, y, u) for x, y in zip(a, b))


def steps(n):
    return [i/n for i in range(n+1)]


def sat(t):
    return min(1, max(0, t))


def ease(t):
    t = sat(t)
    return t*t*(3-2*t)


def spline(pts, z):
    # Cubic Hermite through non-uniform stations, with flat local extrema.
    i = max(0, min(len(pts)-2, sum(t[0] <= z for t in pts)-1))
    def slope(k, j):
        lo, a, b = pts[max(0, k-1)], pts[k], pts[min(len(pts)-1, k+1)]
        if (a[j]-lo[j])*(b[j]-a[j]) <= 0 and 0 < k < len(pts)-1:
            return 0
        return (b[j]-lo[j])/(b[0]-lo[0])
    a, b = pts[i:i+2]
    d = b[0]-a[0]
    t = sat((z-a[0])/d)
    return [mix(a[j], b[j], ease(t)) + d*t*(1-t)*((1-t)*slope(i,j)-t*slope(i+1,j))
            for j in range(1,len(a))]


def arc(n, fn):
    return [fn(cos(i*tau/n), sin(i*tau/n)) for i in range(n)]


def patch(c, mat, fn, cols, rows):
    c.grid(mat, [[fn(u, v) for u in steps(cols)] for v in steps(rows)])


def curve(c, mat, fn, r=.0033, n=15):
    c.tube(mat, [fn(u) for u in steps(n)], r, 4 if r < .013 else 6)


def badge(c, porsche, pt):
    if porsche:
        # Gold escutcheon with enamel quarters, in the bonnet recess.
        outline = [(-.037,.034), (0,.042), (.037,.034), (.033,-.009),
                   (.023,-.027), (0,-.042), (-.023,-.027), (-.033,-.009)]
        rim = [pt(x,y,0) for x,y in outline]
        c.face(0xd8ad56,rim)
        c.tube('trim',rim,.0026,5,True)
        for s in SIDES:
            for i in range(3):
                y = s*(.004 + i*.007)
                c.face('black' if i%2 else 0x981e21,
                       [pt(x*s,h,.002) for x,h in ((.007,y),(.029,y),(.029,y+.006),(.007,y+.006))])
        c.face('black',[pt(x,y,.003) for x,y in [(-.009,.013),(.009,.013),(.008,-.008),(0,-.019),(-.008,-.008)]])
    else:
        rim = arc(28,lambda x,y:pt(x*.068,y*.053,0))
        c.face('black',rim)
        c.tube('chrome',rim,.005,6,True)
        for s in SIDES:
            c.face('chrome',[pt(x*s,y,.003) for x,y in (
                (0,-.009),(.013,.012),(.059,.026),(.053,.013),(.024,.001),(0,-.024))])


def lettering(c, name, pt, scale):
    # Narrow individually spaced metal letterforms on the rear deck.
    ink = {'P':'0006262303','O':'0600202606','R':'0006262303 1320',
           'S':'260603232000','C':'26060020','H':'0600 0323 2620','E':'26060020 0323',
           'M':'0006132620','X':'0026 0620','-':'0323','5':'260603232000'}
    for i, glyph in enumerate(name):
        for stroke in ink[glyph].split():
            points=[pt(((len(name)-1)/2-i)*scale*1.95-(int(u)-1)*.52*scale,
                       (int(v)-3)*.18*scale) for u,v in zip(stroke[::2],stroke[1::2])]
            c.tube('chrome',points,.0034,5)


def build(c):
    p = c.id == 'carrera'
    L, A, R = c.d/2, c.axle, c.wheel
    arch = R+.038
    opening = .695 if p else .655
    rear, front = (-1.02,.55) if p else (-.89,.35)
    # z, half breadth, centre height, shoulder height. Pronounced rear hips
    # on the Carrera, and a low, concave door waist on the Mazda.
    stations = [
        (-L,.834,.754,.705),(-2.103,.894,.792,.785),(-1.84,.913,.808,.834),
        (-1.48,.923,.851,.892),(-1.21,.925,.891,.901),(-.76,.884,.839,.855),
        (-.25,.854,.823,.837),(.40,.852,.823,.823),(.74,.873,.807,.811),
        (1.21,.904,.714,.808),(1.56,.885,.657,.781),(1.868,.849,.596,.712),
        (2.101,.825,.536,.60),(L,.806,.487,.486)
    ] if p else [
        (-L,.755,.728,.686),(-1.785,.824,.79,.794),(-1.43,.861,.817,.836),
        (-1.145,.8675,.827,.84),(-.89,.854,.806,.806),(-.44,.81,.763,.761),
        (-.10,.80,.745,.739),(.35,.811,.761,.761),(.653,.823,.746,.765),
        (1.161,.860,.70,.781),(1.42,.854,.646,.749),(1.66,.827,.59,.674),
        (1.849,.796,.552,.585),(L,.752,.512,.515)]
    cache = {}
    def shape(z):
        if z not in cache:
            cache[z] = spline(stations,z)
        return cache[z]
    def bend(x,y,z):
        # Rounded ends taper to the wheel-arch stations, preserving axle Z.
        u = abs(x)/(.842 if p else .794)
        reach = .135*u*u+.144*u**6+.092*sat((.286-y)/.154)**2
        end = sat((abs(z)-A-arch-.036)/(L-A-arch-.036))
        return x,y,z-(-1 if z<0 else 1)*end**1.75*reach
    def deck(x,z,dy=0):
        w, mid, high = shape(z)
        t = abs(x)/opening
        f = ease((t-.5)/.54)
        # Twin pressed ribs converge at the tip of the bonnet.
        seam = (.544-.157*sat((z-front)/(L-front))) if p else (.516-.205*sat((z-front)/(L-front)))
        rib = .012*exp(-((abs(x)-seam)/.033)**2)*ease((z-front)/.3)*ease((L-.05-z)/.3)
        y = mid+(high-mid)*f+.009*sin(min(t,1)*pi)**2 + rib
        return bend(x,y+dy,z)
    def edge(z):
        d = abs(abs(z)-A)
        floor = .131+.018*ease((abs(z)-A-arch)/.31)
        if d>arch:
            return mix(R,floor,sat((d-arch)/.042))
        return R+sqrt(max(0,arch**2-d*d))
    def side(s,z,t,dx=0):
        w,mid,high = shape(z)
        low = edge(z)
        shoulder = max(high-.094, low+.024)
        waist = .012 if p else .029
        inset = waist*sin(pi*t)**2*(1-ease((abs(z)-A+.55)/.34))
        x = w - inset - .069*(t**4)*(1-ease((low-.15)/.19))
        return bend(s*(x+dx),mix(shoulder,low,t),z)
    def upper(s,z):
        w,mid,h = shape(z)
        x = opening
        y = deck(x,z)[1]
        last = side(s,z,0)
        # A crown over each tyre and a sharper highlight at the shoulder.
        return [deck(s*x,z)] + [bend(s*mix(x,w,k),height,z) for k,height in (
            (.22,y+.009),(.45,y+.014),(.66,y+.011),(.81,y+.002),
            (.915,mix(y,last[1],.24)),(.982,mix(y,last[1],.59)))] + [last]
    cuts = {rear,front,-L,L}
    for s in SIDES:
        cuts.update(s*(A+arch*cos(pi*u)) for u in steps(20))
        for k in SIDES:
            cuts.add(s*(A+k*(arch+.042)))
    for t in steps(52):
        z = (2*t-1)*L
        if all(abs(v-z)>.024 for v in cuts):
            cuts.add(z)
    cuts = sorted(cuts)
    for zs in ([z for z in cuts if z<=rear],[z for z in cuts if z>=front]):
        c.grid('paint',[[deck((2*t-1)*opening,z) for t in steps(22)] for z in zs[::-1]])
    # Keep the cockpit hollow. The interior tub and wheels come from the car rig.
    for s in SIDES:
        c.grid('paint',[upper(s,z)+[side(s,z,t) for t in (.14,.26,.47,.66,.80,.92,1)]
                        for z in cuts[:: -s]])
        for axle in SIDES:
            zs = [z for z in cuts if abs(z-axle*A) < arch+.043]
            rim = [side(s,z,1) for z in zs]
            lip, hidden = [],[]
            for x,y,z in rim:
                lip.append((x-s*.031,y+.001,z))
                hidden.append((s*(c.track-.174),y-.003,z))
            c.grid('paint',[rim,lip])
            c.grid('trim',[lip,hidden])
            c.face('trim', hidden+[(hidden[-1][0],.135,hidden[-1][2]),
                                   (hidden[0][0],.135,hidden[0][2])])
            c.tube('paint',rim,.009,4)
        # Sill extrusion and lower blade.
        zs = [z for z in cuts if abs(z)<A-arch-.04]
        c.grid('paint',[[side(s,z,t,d) for t,d in ((.80,0),(.89,.034),(.976,.058),(1,.027))]
                        for z in zs])
        c.grid('trim',[[side(s,z,1,.047),(s*(shape(z)[0]-.07),.109,z)] for z in zs])
        c.grid('black',[[deck(s*opening,z),(s*(opening-.008),.55,z)] for z in cuts if rear<=z<=front])
        # A flush handle, rear cut line and inset rocker seam.
        head = .492 if p else .336
        tail = -.788 if p else -.694
        door = [upper(s,head)[k] for k in (1,3,5,7)]
        door += [side(s,head+.075*sin(pi*u),u*.857,.003) for u in steps(9)[1:]]
        door += [side(s,mix(head,tail+.135,u),.857+.039*sin(pi*u),.006) for u in steps(13)[1:]]
        door += [side(s,tail+.135*(1-u)**2,.857*(1-u),.004) for u in steps(9)[1:]]
        door += [upper(s,tail)[k] for k in (6,4,2,0)]
        c.tube('trim',door,.0038,4)
        z = tail+.186
        x,y,_ = side(s,z,.10)
        c.ball('black',(x,y,z),(.015,.026,.094),12)
        c.ball('paint',(x+s*.013,y+.004,z),(.021,.019,.086),12)
        c.rod('trim',(x+s*.036,y,z+.025),(x+s*.036,y+.007,z+.025),.003,6)
        if not p:
            curve(c,'paint',lambda t:side(s,mix(-.72,.69,t),.61+.15*t,.003),.006)
        if s == (1 if not p else -1):
            zc = 1.035 if p else -1.246
            # Cap on the upper wing, above the wheel opening.
            fuel = arc(26,lambda u,v:deck(s*(.615+.063*v),zc+.074*u,.003))
            c.tube('trim',fuel,.003,5,True)
    c.box('trim',(0,.144,0),(2*(c.track-.169),.062,2*L-.4),.015)
    for end in SIDES:
        z = end*L
        # Follow the rolled corner section all the way into the valance.
        row = upper(-1,z)[::-1]+[deck((u*2-1)*opening,z) for u in steps(22)[1:-1]]+upper(1,z)
        rows = [row]
        for t in (.14,.26,.47,.66,.80,.92,1):
            rim = side(1,z,t)
            rows.append([bend(x*rim[0]/row[-1][0],mix(y,edge(z),t),z) for x,y,_ in row])
        c.grid('paint',rows[:: -end])
        c.grid('trim',[rows[-1],[(x,.118,v-end*.028) for x,y,v in rows[-1]],
                       [(x*.7,.12,v-end*.185) for x,y,v in rows[-1]]])
    def bumper(x,y,out=.007,end=1):
        a,b,v = bend(x,y,end*L)
        return a,b,v+end*out
    def strip(mat,lo,hi,bottom,top,out=.008,end=1,n=22):
        patch(c,mat,lambda u,v:bumper(mix(lo,hi,u),mix(bottom(u),top(u),v),out,end),n,2)
    def blade(mat,x1,x2,y,r=.004,depth=.02,end=1):
        n = 8 if abs(x2-x1)<.45 else 15
        curve(c,mat,lambda t:bumper(mix(x1,x2,t),y(t),depth,end),r,n)
    def vent(side,low,high,y,h):
        # Rounded fresh-air inlet with separate inner vanes.
        m = lambda t: (1-(2*t-1)**8)**.25
        strip('trim',side*low,side*high,lambda t:y-h*m(t),lambda t:y+h*m(t),.012,n=24)
        for k in (-1,0,1):
            blade('black',side*(low+.017),side*(high-.017),lambda t:y+k*h*.55,.008,.021)
    for s in SIDES:
        turn = 'left' if s==1 else 'right'
        # Painted stalk with a split gloss-black and coloured aero shell.
        x = .938 if p else .889
        z = .276 if p else .173
        y = .903 if p else .853
        c.rod('black', (s*(x-.148),y-.089,z+.005),(s*x,y-.018,z),.023,9)
        c.ball('black',(s*x,y,z),(.124,.064,.076),12)
        c.ball('paint' if p else 'black',(s*x,y+.021,z+.011),(.126,.053,.074),12)
        c.ball('chrome',(s*x,y-.002,z-.059),(.102,.047,.016),12)
        c.rod(turn,(s*x,y,z+.083),(s*(x+.102),y,z+.052),.005,6)
        def line(t):
            z = mix(front+.096,L-.19,t)
            x = mix(.563 if p else .536,.412 if p else .339,t)
            return deck(s*x,z,.002)
        curve(c,'trim',line)
        curve(c,'trim',lambda t:deck(s*t*(.412 if p else .339),L-.17-.02*t**6,.002))
    windscreen(c,p,deck,rear,front,opening)
    optics(c,p,L,deck,bumper,strip,blade,vent)

def windscreen(c,p,deck,rear,front,opening):
    # Each glass sheet follows a cambered rail at each end. The edge rails
    # also form the attachment curves for the roof and side glazing.
    def bottom(t):
        z = front+(.185 if p else .149)*(1-t*t)
        return deck(t*opening,z,.008)
    def top(t):
        return ((.565 if p else .574)*t,
                (1.26 if p else 1.207)-(.058 if p else .035)*t*t,
                (-.033 if p else -.145)-.072*t*t)
    def screen(t,h):
        x,y,z=lerp(bottom(t),top(t),h)
        return x,y+.016*sin(pi*h),z+.035*sin(pi*h)
    header = 'paint' if p else 'black'
    patch(c,'glass',lambda u,v:screen(u*2-1,v),20,9)
    curve(c,'black',lambda t:bottom(2*t-1),.018,22)
    curve(c,header,lambda t:top(2*t-1),.012 if p else .027,22)
    for s in SIDES:
        curve(c,'black',lambda t:screen(s*.972,t),.019,10)
        curve(c,header,lambda t:screen(s,t),.034,10)
        # Parked wipers and pivots at the base of the curved windscreen.
        curve(c,'trim',lambda t:screen(s*.41-.274+.638*t,.054+.036*t),.006,9)
        c.rod('black',screen(s*.41+.24,.012),screen(s*.41,.069),.008,6)
    if not p:
        # Lowered textile hood, twin head restraints and central wind blocker.
        patch(c,'black',lambda u,v:deck((u*2-1)*.661,rear-.205*v,.021+.013*sin(pi*v)),18,4)
        curve(c,'trim',lambda u:deck((u*2-1)*.654,rear-.184,.025),.011)
        for s in SIDES:
            hoop=[(s*.331+.143*cos(pi*t),.926+.141*sin(pi*t),-.784) for t in steps(14)]
            hoop=[(.331*s+.143,.76,-.79)]+hoop+[(.331*s-.143,.76,-.79)]
            c.tube('trim',hoop,.047,10)
            c.tube('black',[(x,y,z-.027) for x,y,z in hoop],.033,8)
            curve(c,'black',lambda t:deck(s*opening,mix(rear,front,t),.012),.016)
            c.box('trim',(s*.334,.76,-.852),(.574,.166,.125),.036)
        c.box('trim',(0,.877,-.81),(.292,.114,.017),.011)
        for i in range(3):
            c.box(0x414749,(0,.849+i*.026,-.822),(.242,.008,.008))
        return

    def roof(t,v):
        z = mix(-.033-.072*t*t,-.702+.062*t*t,v)
        x = t*mix(.565,.537,v)
        h = 1.26-.058*t*t+.034*sin(pi*v)-(.035+.014*t*t)*v*v
        return x,h,z
    def back(t,v):
        low=(t*.594,.88+.026*t*t,-1.485+.139*t*t)
        x,y,z=lerp(roof(t,1),low,v)
        return x,y+.037*sin(pi*v),z-.015*sin(pi*v)
    patch(c,'paint',lambda u,v:roof(u*2-1,v),22,12)
    patch(c,'glass',lambda u,v:back(u*2-1,v),20,10)
    curve(c,'black',lambda t:back(t*2-1,.025),.009)
    curve(c,'black',lambda t:back(t*2-1,1),.014)
    patch(c,'paint',lambda u,v:lerp(back(u*2-1,1),deck((u*2-1)*.638,-1.56+.109*(u*2-1)**2),v),20,3)
    for s in SIDES:
        def sill(t):
            return deck(s*opening,mix(front,-1.093,t),.017)
        def rail(v):
            if v < .64:
                return roof(s,v/.64)
            u = (v-.64)/.36
            x,y,z = lerp(roof(s,1),sill(1),u)
            return x,y+.041*sin(pi*u),z-.037*sin(pi*u)
        # A-pillars and door glass share the curved leading edge.
        def pane(v,t):
            a = sill(v)
            b = rail(v)
            x,y,z = lerp(a,b,t)
            return (x+s*.026*sin(pi*t)*(1-v)*sin(pi*v),
                    y+.016*sin(pi*t)*(1-v),z+.035*sin(pi*t)*(1-v))
        patch(c,'glass',pane,20,7)
        curve(c,'black',sill,.022,20)
        curve(c,'paint',rail,.029,24)
        curve(c,'trim',lambda t:pane(.67,t),.024,9)
        curve(c,'black',lambda t:pane(.70,t),.011,9)
        curve(c,'trim',lambda t:back(s,t),.018,12)
        def haunch(t,u):
            a=rail(.64+.36*t)
            b=back(s,t)
            x,y,z=lerp(a,b,u)
            return x+s*.064*sin(pi*u)*t,y+.018*sin(pi*u)*t,z
        patch(c,'paint',haunch,13,12)
        patch(c,'paint',lambda t,u:lerp(haunch(1,t), deck(s*mix(opening,.594,t),mix(-1.093,-1.346,t)),u),12,3)


def optics(c,p,L,deck,bumper,strip,blade,vent):
    # A shallow projector bucket nested inside an outer body-coloured ring.
    def bezel(fn, profile, mat, ring=28):
        rows=[]
        for radius, depth in profile:
            path = arc(ring,lambda x,y:fn(radius*x,radius*y,depth))
            rows.append(path+[path[0]])
        c.grid(mat,rows)
    for s in SIDES:
        turn = 'left' if s>0 else 'right'
        if p:
            def lens(x,y,d):
                # Elliptical aperture, laid back in the fender. The annular
                # surround blends into the crown rather than into the bumper.
                return (s*(.607+.145*x+.014*y),.638+.112*y+.025*x+d*.702,
                        2.028-.158*y-.071*x+d*.719)
            bezel(lens,[(1.19,-.145),(1.155,-.052),(1.078,-.012),(1,.002)],'paint')
            bezel(lens,[(1,.002),(.941,.008)],'chrome')
            bezel(lens,[(.946,.006),(.72,.018),(.42,.029),(.004,.038)],'black')
            bezel(lens,[(.86,.014),(.815,.017)],0x859cac)
            bezel(lens,[(.46,.028),(.365,.036)],'chrome')
            bezel(lens,[(.37,.036),(.018,.046)],0x374355)
            for t in SIDES:
                for u in SIDES:
                    q,r = .414*t,.388*u
                    c.face('lamp',[lens(q+a,r+b,.036) for a,b in
                                   [(-.126,-.074),(.126,-.074),(.126,.074),(-.126,.074)]])
            curve(c,turn,lambda t:lens(.553+.109*t,-.514+.15*t,.032),.006,5)
            vent(s,.434,.768,.326,.098)
            for j in range(4):
                blade('trim',s*(.45+j*.077),s*(.499+j*.077),lambda t:.416,.009,.022)
            blade('lamp',s*.439,s*.755,lambda t:.447+.007*t,.006,.019)
            # Narrow flush side marker ahead of the wheel.
            curve(c,turn,lambda t:bumper(s*mix(.764,.787,t),.414+.022*t,.014),.009,5)
        else:
            # The ND lens sweeps outward and up into a sharp wing tip.
            def wing(t,h):
                x = .372+.398*t
                y = .473+.044*t+.099*t*t+h*(.073*sin(pi*t)**.59+.003)
                a,b,v = bumper(s*x,y,.011)
                return a,b,v-.079*t*t
            patch(c,'black',lambda t,u:wing(t,2*u-1),24,6)
            curve(c,'trim',lambda t:wing(t,1),.009,19)
            curve(c,'chrome',lambda t:wing(t,-.72),.005,19)
            def eye(x,y,d):
                return (s*(.539+.054*x),.51+.053*y,1.869-.045*x-.014*y+d)
            bezel(eye,[(1.16,0),(1,.009),(.8,.016)],'chrome',20)
            bezel(eye,[(.83,.015),(.05,.035)],'lamp',20)
            curve(c,turn,lambda t:wing(.61+.22*t,.1),.008,9)
            curve(c,'lamp',lambda t:wing(.395+.471*t,-.59),.007,11)
            vent(s,.55,.714,.308,.072)
            blade('lamp',s*.581,s*.695,lambda u:.277+.072*u,.009,.021)
    if p:
        strip('trim',-.418,.418,lambda u:.187+.019*abs(2*u-1),lambda u:.409,.012)
        for j in range(5):
            blade('black',-.404,.404,lambda t:.228+j*.038,.008,.024)
        badge(c,True,lambda x,y,d:deck(x,L-.186-y*1.28,d+.01))
    else:
        def bottom(u):
            return .186+.083*(2*u-1)**4
        def peak(u):
            return .422-.139*(2*u-1)**8
        strip('trim',-.541,.541,bottom,peak,.011,n=28)
        blade('black',-.541,.541,bottom,.016,.024)
        blade('black',-.541,.541,peak,.013,.024)
        for j in range(4):
            blade('black',-.502,.502,lambda u:.249+j*.037,.008,.019)
        for i in range(-10,11):
            x=i*.046
            c.rod('black',bumper(x,.256,.016),bumper(x,.398,.016),.004,5)
        badge(c,False,lambda x,y,d:bumper(x,.473+y*.78,d+.013))
    blade('trim',-.713,.713,lambda u:.166+.037*(2*u-1)**4,.019,.017)
    # Rear apron and valance.
    strip('trim',-.712,.712,lambda u:.155,lambda u:.28+.014*(2*u-1)**2,.011,-1)
    for i in (-3,-2,-1,1,2,3):
        a,b,v=bumper(i*.125,.183,.009,-1)
        c.box('black',(a,b-.013,v+.061),(.013,.089,.181),.003)
    if p:
        strip('black',-.796,.796,lambda u:.592-.024*(2*u-1)**6,lambda u:.689+.012*(2*u-1)**6,.011,-1,46)
        strip('brake',-.791,.791,lambda u:.652-.043*(2*u-1)**6,lambda u:.677,.021,-1,46)
        blade(0xf46b69,-.785,.785,lambda t:.668,.004,.026,-1)
        lettering(c,'PORSCHE',lambda x,y:bumper(x,.543+y,.015,-1),.042)
        # Slats in the engine cover and vertically split high-mounted stop lamp.
        patch(c,'black',lambda u,v:deck((u*2-1)*.544,-1.535-.351*v,.008),20,5)
        for s in SIDES:
            for k in range(1,10):
                x=s*(k*.056+.008)
                curve(c,'trim',lambda v:deck(x,-1.534-.352*v,.015),.012,6)
            curve(c,'brake',lambda v:deck(s*.016,-1.54-.33*v,.022),.009,6)
            blade('left' if s>0 else 'right',s*.55,s*.769,lambda t:.62-.018*t,.007,.026,-1)
            blade('brake',s*.423,s*.718,lambda t:.316-.013*t,.012,.016,-1)
            # Base Carrera uses a single trapezoidal outlet on each side.
            tail=arc(22,lambda u,v:bumper(s*(.564+.108*pow(abs(u),.5)*(1 if u>=0 else -1)),
                                         .223+.053*pow(abs(v),.61)*(1 if v>=0 else -1),.047,-1))
            c.face('black',tail)
            c.tube('chrome',tail,.009,6,True)
        curve(c,'trim',lambda u:deck((u*2-1)*.727,-2.046+.073*(2*u-1)**2,.004))
    else:
        badge(c,False,lambda x,y,d:bumper(x,.603+y,d+.012,-1))
        lettering(c,'MX-5',lambda x,y:bumper(x-.422,.455+y,.017,-1),.027)
        for s in SIDES:
            lo,hi=s*.526,s*.731
            strip('black',lo,hi,lambda u:.543+.096*u,lambda u:.684+.006*u,.013,-1)
            strip('brake',lo,hi,lambda u:.566+.086*u,lambda u:.666+.012*u,.017,-1)
            def lens(x,y,d):
                return bumper(s*(.492+.103*x),.603+.101*y,.019+d,-1)
            bezel(lens,[(1.05,0),(.93,.009)],'trim',24)
            bezel(lens,[(.948,.01),(.666,.024)],'brake',24)
            bezel(lens,[(.675,.018),(.04,.03)],'black',24)
            curve(c,'left' if s>0 else 'right',lambda t:lens(-.47+.94*t,.03,.039),.009,6)
            curve(c,'brake',lambda t:bumper(s*(.58+.094*t),.303,.019,-1),.012,5)
        for x in (-.548,-.45):
            a,b,z=bumper(x,.203,.066,-1)
            c.rod('chrome',(x,b,z+.122),(x,b,z),.045,14)
            c.rod('black',(x,b,z-.002),(x,b,z-.005),.036,14)
        curve(c,'brake',lambda t:deck((2*t-1)*.184,-1.72,.008),.013,10)
