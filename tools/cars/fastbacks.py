"""Sculpted G82 coupe and SU7 saloon shells, dimensions in game metres.
Station coordinates run from the tail to the nose. The roof and shoulders
share a sill curve, leaving an opening for the independently built cockpit.
"""
from math import sin, cos, pi, sqrt, exp, tau

SIDES = (-1, 1)
DARK = 0x06090e
STEEL = 0x435365


def mix(a, b, t):
    return a + (b-a)*t


def seq(a, b, count):
    return [mix(a, b, i/count) for i in range(count+1)]


def fade(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)


def profile(stations, z):
    """Cubic Hermite with slopes measured per metre, not per station."""
    i = 0
    while i < len(stations)-2 and z > stations[i+1][0]:
        i += 1
    a, b = stations[i:i+2]
    p, q = stations[max(0,i-1)], stations[min(len(stations)-1,i+2)]
    d = b[0]-a[0]
    t = (z-a[0])/d
    return tuple(mix(a[j], b[j], fade(t)) + t*(1-t)*d *
                 ((1-t)*(b[j]-p[j])/(b[0]-p[0]) - t*(q[j]-a[j])/(q[0]-a[0]))
                 for j in range(1, len(a)))


def build(c):
    bmw = c.id == 'm4'
    L, W = c.d/2, c.w/2
    back, nose = (-1.786, .86) if bmw else (-2.035, 1.015)
    deck_h, dash_h = (.972,.925) if bmw else (.965,.917)
    # Longitudinal stations: half breadth, edge of shoulder, deck height.
    belt = [
        (-L,.855,.82,.896),(-2.22,.909,.858,.946),(-1.92,.926,.884,.959),
        (back,.934,.889,deck_h),(-1.43,W,.899,.973),(-.96,.914,.879,.949),
        (-.38,.892,.846,.928),(.29,.89,.813,.913),(nose,.909,.796,dash_h),
        (1.38,W,.796,.865),(1.77,.934,.772,.813),(2.14,.911,.724,.763),
        (2.33,.89,.689,.715),(L,.867,.64,.683)
    ] if bmw else [
        (-L,.816,.733,.861),(-2.353,.914,.815,.941),(-2.21,.937,.857,.951),
        (back,.949,.88,deck_h),(-1.52,W,.904,.988),(-1.12,.961,.881,.959),
        (-.45,.937,.831,.923),(.32,.931,.803,.913),(nose,.958,.797,dash_h),
        (1.52,W,.804,.822),(1.885,.965,.749,.736),(2.21,.927,.673,.641),
        (2.4,.888,.607,.586),(L,.839,.527,.536)
    ]
    low, inset = .145, .93
    wheel_r = c.wheel + .034
    roofline = [
        (back,.78,deck_h),(-1.51,.733,1.067),(-.97,.657,1.278),
        (-.64,.624,1.365),(-.32,.62,c.h),(-.03,.629,1.365),
        (.16,.655,1.297),(.48,.718,1.119),(nose,.78,dash_h)
    ] if bmw else [
        (back,.814,deck_h),(-1.67,.77,1.109),(-1.23,.716,1.286),
        (-.82,.67,1.401),(-.46,.651,1.444),(-.232,.648,c.h),
        (.1,.662,1.409),(.313,.707,1.328),(.665,.765,1.117),(nose,.82,dash_h)
    ]

    def end(z,x,y):
        # Tuck the corners in, maintaining full length at the plate seats.
        k = fade((abs(z)-1.94)/(L-1.94))
        turn = (.252 if bmw else .314)*abs(x/.91)**3.65
        waist = (.095 if bmw else .22)*(y-.44)**2 + .016*fade((.24-y)/.1)
        return z - (1 if z>0 else -1)*k*(turn+waist)

    def flank(z,y):
        width, shoulder, _ = profile(belt,z)
        t = (y-low)/(shoulder-low)
        d = abs(abs(z)-c.axle)
        waist = fade((d-.35)/.55)
        inset_x = (.047*(1-t)**3 + .033*t**11
                   + (.011+.032*waist)*exp(-((t-.43)/.24)**2)
                   + .01*exp(-((t-.12)/.07)**2))
        return width-inset_x

    def deck(z,u,lift=0):
        _, edge, height = profile(belt,z)
        x = flank(z,edge)*u
        v = abs(u)
        bulge = .06*(v*v-v**13)
        power = fade((z-nose)/.39)*fade((L-z)/.34)
        if bmw:
            bulge += power*(.034*exp(-((v-.72)/.184)**2)+.017*exp(-((v-.377)/.091)**2))
        else:
            bulge += power*(.079*exp(-((v-.777)/.202)**2) - .014*exp(-((v-.48)/.129)**2))
        y = mix(height,edge,v*v) + bulge*(1-v**21)
        return (x,y+lift,end(z,x,y))

    def side(s,z,y,lift=0):
        x = flank(z,y)
        return (s*(x+lift),y,end(z,x,y))

    def line(mat,points,r=.005,n=5,closed=False):
        c.tube(mat,list(points),r,n,closed)

    # Continuous sides with true elliptical wheel openings, folded returns
    # and dark wheel wells. A small draft angle avoids folded jamb faces.
    stations = []
    for f in SIDES:
        hub = f*c.axle
        start, finish = hub-wheel_r-.025,hub+wheel_r+.025
        stations += [(z,low) for z in seq(-L if f<0 else -c.axle+wheel_r+.025,start,14 if f<0 else 26)]
        arc = [(hub-wheel_r*cos(a),c.wheel+wheel_r*sin(a)) for a in seq(0,pi,30)]
        stations.extend(arc)
        for s in SIDES:
            rim = [side(s,z,y,.002) for z,y in [(start,low)]+arc+[(finish,low)]]
            c.grid('trim',[rim,[(x-s*.295,y,z) for x,y,z in rim]])
            line('paint',rim,.008)
            c.box('trim',(s*(c.track-.184),.365,hub),(.04,.48,wheel_r*1.96))
    stations.extend((z,low) for z in seq(c.axle+wheel_r+.025,L,14))
    for s in SIDES:
        rows=[]
        for z,bottom in stations:
            edge=profile(belt,z)[1]
            rows.append([side(s,z,mix(bottom,edge,v)) for v in
                         [0,.05,.113,.193,.29,.39,.5,.61,.71,.79,.85,.903,.946,.98,1]])
        c.grid('paint',rows[::s])
        sill=[]
        for z in seq(-c.axle+wheel_r,c.axle-wheel_r,19):
            x = flank(z,.2)
            sill.append([(s*(x+d),y,z) for d,y in
                         [(-.075,.116),(.02,.116),(.047,.144),(.05,.161),(.015,.182),(-.014,.207)]])
        c.grid('black',sill[::s])
        line('paint',[side(s,z,.223+.043*(z-.24)**2,.005) for z in seq(-.98,.98,23)],.009)
    c.box('trim',(0,.166,0),(1.26,.081,4.31),.02)
    for a,b,n in [(-L,back,11),(nose,L,22)]:
        c.grid('paint',[[deck(z,u) for u in seq(-1,1,42)] for z in seq(b,a,n)])
    for s in SIDES:
        c.grid('paint',[[deck(z,u*s) for u in seq(inset,1,4)] for z in seq(back,nose,41)[::-s]])
        for start,stop in [(.855,.435),(.604,.307)]:
            points=[deck(mix(nose+.009,L-.098,t),s*mix(start,stop,t),.002)
                    for t in seq(0,1,23)]
            line('trim' if start>.7 else 'paint',points,.0032 if start>.7 else .006)
    # Dual curvature front and back glass, a painted cantrail, a black
    # ceramic frit at each edge and the swept C pillars of the coupe.
    for i,z in [(0,back),(-1,nose)]:
        roofline[i]=(z,deck(z,inset)[0],deck(z,0)[1])
    def crown(z,u):
        w,h=profile(roofline,z)
        bow=.054 if bmw else .063
        for end_z in (back,nose):
            bow=mix(h-deck(end_z,inset)[1],bow,fade(abs(z-end_z)/.58))
        sweep = .064*sin(pi*(z-back)/(nose-back))*(1-u*u)
        cap = back if z<-.5 else nose
        rim = deck(cap,inset*u)
        t = fade(abs(z-cap)/.16)
        return (w*u,mix(rim[1]+h-deck(cap,0)[1],h-bow*(.8*u*u+.2*u**8),t),
                z+sweep+(rim[2]-cap)*(1-t))
    rear,front = (-.916,.055) if bmw else (-1.061,.163)
    def window(s,z,t):
        a=deck(z,s*inset)
        b=crown(z,s)
        return (mix(a[0],b[0],t)+s*.018*sin(pi*t)*fade((nose-z)/.46),
                mix(a[1],b[1],t),mix(a[2],b[2],t))
    for a,b,material in [(back,rear,'glass'),(rear,front,'black'),(front,nose,'glass')]:
        c.grid(material,[[crown(z,u) for u in seq(-.926,.926,22)] for z in seq(b,a,12)])
        for s in SIDES:
            c.grid('paint',[[crown(z,s*u) for u in seq(.926,1,3)] for z in seq(a,b,12)[::-s]])
            line('black',[crown(z,.921*s) for z in seq(a,b,12)],.011)
    for z in (back,rear,front,nose):
        line('trim',[crown(z,u) for u in seq(-.93,.93,24)],.016)
    for s in SIDES:
        def pillar(t):
            # Hofmeister return at the foot of the rear quarter light.
            return (-1.298+.431*t+.121*exp(-(t/.16)**2)) if bmw else -1.652+.515*t
        def bar(t):
            return (-.663 if bmw else -.401)-.093*t
        heights=seq(0,1,10)
        for a,b,m,n in [(lambda t:back,pillar,'paint',10),(pillar,lambda t:bar(t)-.032,'glass',10),
                        (lambda t:bar(t)-.032,lambda t:bar(t)+.032,'black',2),
                        (lambda t:bar(t)+.032,lambda t:nose-.137+.09*t,'glass',23)]:
            c.grid(m,[[window(s,z,t) for z in seq(a(t),b(t),n)] for t in heights[::-s]])
        for t in (0,1):
            line('black',[window(s,z,t) for z in seq(pillar(t),nose,31)],.014)
        line('black',[window(s,pillar(t),t) for t in heights],.014)
        line('paint',[crown(z,s) for z in seq(back,nose,44)],.024)
        line('paint',[crown(z,s*.987) for z in seq(front,nose,16)],.031)
        # Small triangular sail closes the base of the A pillar.
        c.grid('black',[[window(s,z,t) for z in seq(nose-.137+.09*t,nose,6)]
                        for t in heights[::-s]])
        # Wiper arms lie on top of the screen, below the driver's eye.
        line('trim',[crown(nose-.054-.021*u,s*u) for u in seq(.014,.79,10)],.009)
        _doors(c,s,bmw,side,window,flank,belt,nose)
    if not bmw:
        # Roof-mounted lidar housing, with the lens inset on the leading edge.
        c.ball('black',(0,1.404,.091),(.169,.066,.142))
        c.box(0x233846,(0,1.424,.211),(.211,.042,.022),.01)
    _ends(c,bmw,L,flank,deck,end)


def _doors(c,s,bmw,side,window,flank,belt,nose):
    def curve(mat,pairs,r=.004,offset=.003):
        pts=[]
        for (z,y),(u,v) in zip(pairs,pairs[1:]):
            steps=max(1,int((abs(z-u)+abs(y-v))*9))
            pts.extend(side(s,mix(z,u,t),mix(y,v,t),offset) for t in seq(0,1,steps)[:-1])
        c.tube(mat,pts+[side(s,*pairs[-1],offset)],r,5)
    def shoulder(z):
        return profile(belt,z)[1]
    first, last = (.813,-.748) if bmw else (.931,-1.302)
    curve('trim',[(first,shoulder(first)),(first+.035,.611),(first+.032,.306),
                  (first-.037,.245),(-.647,.228),(-.84 if not bmw else -.69,.271),
                  (-1.015 if not bmw else -.72,.54),(last,.784),(last,shoulder(last))])
    if not bmw:
        curve('trim',[(-.27,.232),(-.328,.43),(-.366,.702),(-.389,shoulder(-.389))])
    for z in ([-.49] if bmw else [-.165,-.977]):
        y=.733 if bmw else .757
        x=flank(z,y)
        c.ball('black',(s*(x+.002),y,z),(.011,.031,.117),12)
        c.box('paint',(s*(x+.013),y+.005,z),(.028 if bmw else .013,.032,.185),.012)
    curve('paint',[(.997,.708),(.54,.724),(-.44,.76),(-.97,.803),(-1.27,.821)],.006,0)
    if bmw:
        curve('black',[(.924,.395),(.985,.584),(1.026,.651),(.887,.631),(.914,.42)],.013)
        c.face(DARK,[side(s,z,y,.009) for z,y in [(.924,.393),(1.026,.651),(.887,.631)]])
        for j,tint in enumerate((0x4fb9f2,0x213865,0xcf242a)):
            z=.95-j*.017
            curve(tint,[(z,.619),(z+.016,.646)],.006,.026)
    else:
        c.ball('black',side(s,1.035,.731,.006),(.009,.049,.099),12)
        c.ball(STEEL,side(s,1.003,.731,.015),(.006,.022,.021),8)
    mz = .532 if bmw else .594
    mx = 1.004 if bmw else 1.036
    my = .988 if bmw else .995
    c.tube('trim',[side(s,mz+.11,.795), (s*(mx-.102),.90,mz+.037),
                   (s*(mx-.062),my-.026,mz)],.026)
    c.ball('black',(s*mx,my,mz),(.132,.071,.084),14)
    c.ball('black' if bmw else 'paint',(s*mx,my+.021,mz+.006),(.131,.057,.083),14)
    c.ball(0x96aeb9,(s*mx,my,mz-.067),(.105,.049,.021),12)
    c.tube('left' if s>0 else 'right',[(s*(mx+.128*cos(a)),my+.009,mz+.09*sin(a))
                                        for a in seq(.19,1.71,8)],.005,5)
    if bmw:
        c.tube('black',[(s*(mx+.071),my+.037,mz+.03),(s*(mx-.028),my+.093,mz+.031),
                        (s*(mx-.156),my+.084,mz+.057)],.014)


def _ends(c,bmw,L,flank,deck,end):
    # All overlays use the same curved surface as the underlying bumper.
    def point(f,x,y,lift=.007):
        return (x,y,end(f*L,x,y)+f*lift)
    def path(f,mat,xy,r=.007,lift=.014,closed=False):
        pts=[]
        for (x,y),(u,v) in zip(xy,xy[1:]+(xy[:1] if closed else [])):
            steps=1+int(abs(u-x)*16)
            pts.extend(point(f,mix(x,u,t),mix(y,v,t),lift) for t in seq(0,1,steps)[:-1])
        if not closed:
            pts.append(point(f,*xy[-1],lift))
        c.tube(mat,pts,r,5,closed)
    def panel(f,mat,stations,offset=.006):
        # Vertical slices avoid straight chords cutting into a rounded fascia.
        row=[]
        for p,q in zip(stations,stations[1:]):
            n=max(1,int((q[0]-p[0])/.037))
            row.extend(tuple(mix(a,b,t) for a,b in zip(p,q)) for t in seq(0,1,n)[:-1])
        row.append(stations[-1])
        c.grid(mat,[[point(f,x,mix(y,z,t),offset) for x,y,z in row[::f]] for t in seq(0,1,4)])
    for f in SIDES:
        def end_point(u,v):
            y=mix(.145,deck(f*L,u)[1],v)
            edge=mix(.145,deck(f*L,1)[1],v)
            return point(f,u*flank(f*L,edge),y,0)
        c.grid('paint',[[end_point(u,v) for u in seq(-f,f,50)] for v in seq(0,1,13)])
        c.grid('black',[[point(f,u*.836,.136+h,offset) for u in seq(-f,f,36)]
                 for h,offset in ((-.025,-.15),(-.022,.023),(.002,.027),(.037,.014),(.045,-.025))])
    for s in SIDES:
        blink = 'left' if s>0 else 'right'
        def stripe(f,mat,xy,*args):
            path(f,mat,[(x*s,y) for x,y in xy],*args)
        def lens(f,mat,rows,*args):
            panel(f,mat,[(x*s,y,z) for x,y,z in rows[::s]],*args)
        if bmw:
            # Tall divided kidneys with horizontal double louvres and a
            # separate frame. The outer air curtains rake towards the brake ducts.
            rows=[(.014,.282,.578),(.027,.207,.641),(.057,.186,.663),
                  (.295,.181,.635),(.341,.201,.617),(.402,.463,.547),(.406,.501,.528)]
            lens(1,DARK,rows)
            stripe(1,'black',[(x,y) for x,y,_ in rows]+[(x,t) for x,_,t in rows[::-1]],.017,.018,True)
            for j in range(7):
                y=.229+.058*j
                x=.334+.062*(1-abs(y-.5)/.31)
                for k,mat in enumerate((0x313a46,0x171d26)):
                    stripe(1,mat,[(.029,y+.018*k),(x,y+.018*k-.006)],.007,.017)
            lens(1,DARK,[(.407,.201,.221),(.514,.18,.418),(.589,.192,.441),
                         (.784,.21,.45),(.826,.271,.426)])
            stripe(1,'black',[(.407,.21),(.549,.43),(.774,.469),(.826,.448),(.818,.247)],.017)
            for i in range(3):
                stripe(1,STEEL,[(.575,.245+i*.052),(.787,.254+i*.055)],.006)
            stripe(1,'paint',[(.425,.438),(.521,.352),(.632,.224),(.821,.214)],.023,.023)
            lens(1,'black',[(.352,.597,.621),(.465,.524,.635),(.576,.514,.664),
                            (.752,.543,.659),(.832,.572,.636)])
            for i in (0,1):
                x=.447+i*.164
                c.ball(STEEL,point(1,s*(x+.062),.594,.012),(.039,.035,.019),10)
                stripe(1,'lamp',[(x,.602+i*.015),(x+.036,.552+i*.018),
                                 (x+.104,.552+i*.018),(x+.131,.609+i*.012)],.01,.027)
            stripe(1,blink,[(.692,.621),(.762,.633),(.819,.617)],.008,.025)
            stripe(1,0x799dc3,[(.478,.629),(.609,.648),(.716,.642)],.006,.021)
            lens(-1,0x2d0811,[(.273,.688,.774),(.404,.673,.804),(.691,.668,.806),(.805,.693,.77)])
            stripe(-1,'brake',[(.295,.747),(.453,.774),(.707,.773),(.786,.747),
                              (.728,.709),(.524,.705),(.441,.69)],.014,.019)
            stripe(-1,blink,[(.551,.738),(.72,.746)],.006,.021)
            stripe(-1,'trim',[(.313,.739),(.276,.556),(.222,.515),(.006,.514)],.004)
            lens(-1,'black',[(0,.125,.277),(.29,.133,.287),(.527,.15,.305),
                              (.732,.154,.333),(.81,.226,.247)])
            stripe(-1,'brake',[(.638,.373),(.773,.393)],.009)
            for i in (0,1):
                x=.346+.12*i
                z=point(-1,x,.227)[2]
                for mat,r,depth in [('chrome',.056,.049),(DARK,.047,.053)]:
                    c.rod(mat,(s*x,.221,z+.074),(s*x,.221,z-depth),r,16)
        else:
            # The SU7's lenses sit on the sloping wings, not on a vertical
            # nose. Lines are parameterised in local bonnet UV coordinates.
            def hood(u,z,d=.008):
                return deck(z,s*u,d)
            hull=[(.461,2.378,2.404),(.53,2.269,2.468),(.65,2.135,2.489),
                  (.762,1.998,2.466),(.836,1.963,2.349),(.886,2.049,2.243),(.907,2.126,2.161)]
            c.grid('black',[[hood(u,mix(a,b,t)) for u,a,b in hull[::-s]] for t in seq(0,1,13)])
            def led(mat,pts,r=.009):
                c.tube(mat,[hood(x,z,.023) for x,z in pts],r,5)
            led('lamp',[(.532,2.399),(.573,2.423),(.648,2.438),(.733,2.416),
                        (.806,2.333),(.844,2.237),(.857,2.158)],.012)
            led('lamp',[(.528,2.373),(.621,2.263),(.761,2.072),(.814,2.044)],.007)
            for i in range(4):
                u=.6+i*.06
                led(0xc8efff,[(u,2.334-.062*i),(u+.035,2.375-.042*i)],.012)
            led(blink,[(.824,2.076),(.848,2.105),(.857,2.148)],.007)
            lens(1,DARK,[(0,.166,.383),(.308,.164,.374),(.53,.175,.345),
                         (.68,.209,.313),(.715,.244,.273)])
            for j in range(4):
                stripe(1,0x252e39,[(0,.206+j*.04),(.51-.01*j,.202+j*.039)],.006)
            stripe(1,'black',[(.355,.427),(.525,.393),(.681,.339),(.732,.29)],.012)
            lens(1,'black',[(.731,.231,.327),(.774,.209,.458),(.795,.248,.471),(.804,.383,.437)])
            stripe(1,'paint',[(.664,.188),(.737,.216),(.802,.455)],.014)
            lens(-1,'black',[(0,.641,.739),(.514,.639,.768),(.682,.64,.766),
                            (.749,.657,.739),(.793,.692,.714)])
            stripe(-1,'brake',[(0,.712),(.384,.722),(.615,.744),(.716,.739),(.765,.709),
                                (.73,.681),(.613,.656),(.316,.662),(0,.664)],.012,.018)
            for i in range(12):
                x=.421+i*.022
                stripe(-1,0xed2c36,[(x,.676),(x+.022,.709)],.0035,.016)
            stripe(-1,blink,[(.55,.72),(.694,.721)],.006,.023)
            lens(-1,'black',[(0,.128,.251),(.419,.13,.248),(.668,.159,.285),(.797,.22,.346)])
            stripe(-1,'brake',[(.606,.334),(.74,.357)],.008)
        for x in (.121,.236):
            c.box('black',(s*x,.173,-L+.057),(.018,.117,.164))
    if bmw:
        c.grid('black',[[deck(-L+.035+.121*t,u,.014+.023*(1-t)) for u in seq(-.955,.955,28)]
                        for t in [1,.62,.25,0]])
    else:
        c.grid('black',[[deck(-L+.138+.154*t,u,.008) for u in seq(-.841,.841,32)]
                        for t in seq(1,0,4)])
    _badges(c,bmw,L,deck,point)


def _badges(c,bmw,L,deck,point):
    # Enamel and raised lettering, all geometry, no external typeface.
    def hood(x,v,h):
        z=L-(.106 if bmw else .154)-v
        return x,deck(z,0)[1]+h,z
    def tail(x,v,h):
        return point(-1,-x,(.783 if bmw else .809)+v,h)
    if bmw:
        for place in (hood,tail):
            r=.046
            for m,radius,depth in [('chrome',r,.006),('black',r*.91,.008)]:
                c.rod(m,place(0,0,-.004),place(0,0,depth),radius,24)
            for j in range(4):
                rim=[place(.029*cos(a),.029*sin(a),.013) for a in seq(j*pi/2,(j+1)*pi/2,6)]
                c.face(0x108ce2 if j%2 else 0xf1f9ff,[place(0,0,.013)]+rim)
        for f,x,y in [(1,.226,.563),(-1,-.524,.844)]:
            for j,m in enumerate([0x208ae9,0x273e84,0xd82132]):
                a=x+f*.017*j
                c.face(m,[point(f,a+f*u,y+v,.036 if f>0 else .009)
                          for u,v in [(0,0),(.014,0),(.029,.039),(.015,.039)]])
            for stroke in [[(0,0),(.01,1),(.44,.24),(.92,1),(.96,0)],
                           [(1.69,0),(1.69,1),(1.04,.34),(1.84,.34)]]:
                c.tube('chrome',[point(f,x+f*(.06+.044*u),y+.039*v,.037 if f>0 else .011)
                                 for u,v in stroke],.004,4)
    else:
        c.box('chrome',hood(0,0,.006),(.076,.011,.074),.005,(.55,0,0))
        for stroke in [[(-.025,-.013),(-.025,.014),(-.004,.014),(.007,.009),(.007,-.012)],
                       [(-.009,-.013),(-.009,.003)],[(.02,-.013),(.02,.014)]]:
            c.tube('black',[hood(x,z,.017) for x,z in stroke],.004,5)
        font={
            'X': [[(0,0),(1,1)],[(0,1),(1,0)]], 'I': [[(.5,0),(.5,1)]],
            'A': [[(0,0),(.5,1),(1,0)],[(.21,.36),(.79,.36)]],
            'O': [[(.2,0),(0,.17),(0,.83),(.2,1),(.8,1),(1,.83),(1,.17),(.8,0),(.2,0)]],
            'M': [[(0,0),(0,1),(.5,.32),(1,1),(1,0)]],
            'S': [[(1,.95),(.19,1),(0,.83),(.03,.63),(.94,.4),(1,.16),(.79,0),(0,.05)]],
            'U': [[(0,1),(0,.16),(.2,0),(.8,0),(1,.16),(1,1)]],
            '7': [[(0,1),(1,1),(.19,0)]],
        }
        for text,start,spacing,h,sz in [('XIAOMI',-.204,.074,.568,.043),('SU7',.512,.058,.556,.043)]:
            for i,letter in enumerate(text):
                for stroke in font[letter]:
                    c.tube('chrome',[point(-1,-(start+i*spacing+sz*u),h+v*sz,.01)
                                     for u,v in stroke],.0038,5)
