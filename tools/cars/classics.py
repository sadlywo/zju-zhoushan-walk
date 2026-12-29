"""G-Class and three-door Cooper coachwork. Dimensions in metres, +Z forward."""
from math import cos, pi, sin, sqrt, tau


def blend(a, b, t):
    return tuple(v + (w - v) * t for v, w in zip(a, b))


def rounded(corners, radius, steps=4):
    """Quadratic corner fillets, including the two raked corners on door glass."""
    outline = []
    for i, corner in enumerate(corners):
        tangents = []
        for other in (corners[i - 1], corners[(i + 1) % len(corners)]):
            distance = sqrt(sum((a - b) ** 2 for a, b in zip(corner, other)))
            tangents.append(blend(corner, other, min(.48, radius / distance)))
        for j in range(steps + 1):
            t = j / steps
            outline.append(blend(blend(tangents[0], corner, t), blend(corner, tangents[1], t), t))
    return outline


def ring(center, dx, dy, n=32):
    return [tuple(v + a * cos(i * tau / n) + b * sin(i * tau / n)
                  for v, a, b in zip(center, dx, dy)) for i in range(n)]


def band(c, mat, a, b):
    c.grid(mat, [a + a[:1], b + b[:1]])


def glass_panel(c, corners, width, radius, gasket='black'):
    outer = rounded(corners, radius)
    centre = tuple(sum(axis) / len(corners) for axis in zip(*corners))
    inner = [blend(p, centre, width) for p in outer]
    band(c, gasket, outer, inner)
    c.face('glass', inner)
    c.tube('trim', outer, .008, 5, True)


def disk(c, mat, x, y, z, r, rx=None, tilt=0, n=32):
    path = ring((x, y, z), (rx or r, 0, 0), (0, r, -tilt * r), n)
    c.face(mat, path)
    return path


def headlight(c, x, y, z, radius, mini):
    # The Cooper lenses roll up into the bonnet. The G has a flat bucket.
    tilt = .43 if mini else 0
    def lens(mat, size, depth):
        return disk(c, mat, x, y, z + depth, size * radius, size * radius * (1.11 if mini else 1), tilt)
    outer = lens('black', 1.12, 0)
    if mini:
        # Loft the wing *behind* the lens plane, leaving a circular opening.
        # A full ellipsoid here would bury the top half of the LED ring.
        rings = [outer]
        for dx, dy, dz, rw, rh in ((.001, -.008, -.042, .172, .161),
                                   (.009, -.023, -.111, .177, .168),
                                   (.020, -.038, -.206, .174, .157),
                                   (.018, -.047, -.297, .167, .145),
                                   (.011, -.074, -.373, .144, .122)):
            rings.append(ring((x + (dx if x > 0 else -dx), y + dy, z + dz),
                              (rw, 0, 0), (0, rh, -rh * tilt)))
        c.grid('paint', [r + r[:1] for r in rings[::-1]])
    band(c, 'chrome' if mini else 'paint', outer, lens('black', 1.015, .027))
    rim = lens('trim', .966, .03)
    c.tube('chrome', rim, .009, 6, True)
    c.tube('lamp', lens('black', .829, .038), .012, 6, True)
    c.tube('chrome', lens(0x385268, .53, .044), .006, 5, True)
    lens('black', .406, .048)
    lens('lamp', .28, .051)
    for s in (-1, 1):
        c.box('chrome', (x + radius * .639 * s, y, z + .048), (.036, .016, .009))


def star(c, x, y, z, r, direction=1):
    disk(c, 'black', x, y, z, r)
    rim = ring((x, y, z + direction * .009), (r, 0, 0), (0, r, 0))
    c.tube('chrome', rim, r * .062, 7, True)
    for i in range(3):
        a = i * tau / 3
        tip = x + r * sin(a), y + r * cos(a), z + direction * .014
        for s in (-1, 1):
            side = a + s * pi / 3
            c.face('chrome' if s == 1 else 0x969fa5, [
                (x, y, z + direction * .028),
                (x + r * .175 * sin(side), y + r * .175 * cos(side), z + direction * .012), tip])


def wings(c, y, z, direction):
    # Stamped wing blades and four block letters on a black enamel centre.
    rim = disk(c, 'black', 0, y, z, .052, n=24)
    c.tube('chrome', rim, .0045, 5, True)
    for s in (-1, 1):
        for i in range(4):
            v = y + .023 - i * .011
            c.face('chrome', [(s * u, v + h, z) for u, h in (
                (.049, 0), (.142 - .017 * i, 0), (.133 - .017 * i, -.006), (.049, -.006))])
    for x, glyph in zip((-.024, -.009, .006, .022),
                         (((0, 0), (0, 1), (.5, .4), (1, 1), (1, 0)),
                          ((.5, 0), (.5, 1)), ((0, 0), (0, 1), (1, 0), (1, 1)), ((0, 0), (0, 1)))):
        path = [(x + (u - .5) * .011, y + (v - .5) * .017, z + .002 * direction) for u, v in glyph]
        c.tube('chrome', path, .0017, 4)


def side_width(y, z, mini):
    if not mini:
        end = max(0, abs(z) - 2.06) / .135
        return .908 - .056 * end ** 2 - .037 * max(0, (.5 - y) / .19) ** 2
    # A shallow waist and rounder haunches over the two wheel centres.
    end = max(0, abs(z) - 1.535) / .325
    return (.819 + .03 * max(0, 1 - ((abs(z) - 1.25) / .63) ** 2) -
            .133 * end ** 2 - .052 * ((y - .60) / .42) ** 2)


def belt(z, mini):
    if mini:
        return .923 - .113 * max(0, z - .8) ** 1.6 + .024 * max(0, -z - .36)
    return 1.255 - .059 * max(0, z - .86)


def wheelhouse(c, s, z0, mini, floor):
    # No solid panels through the tyre. Return the actual edge of the cutout
    # to use as the lower control curve for the entire side stamping.
    r, h = c.wheel + (.032 if mini else .047), c.wheel
    flare = .048 if mini else .079
    profile = [(-1, floor - h)] + [
        (-cos(i * pi / 20), sin(i * pi / 20)) for i in range(21)] + [(1, floor - h)]

    def arc(extra, x):
        points = []
        for u, v in profile:
            z = z0 + u * (r + extra)
            y = h + (v if v < 0 else v * (r + extra))
            width = side_width(y, z, mini) + .021 if mini else .988
            points.append((s * (width + x), y, z))
        return points

    inner = arc(0, -.004)
    root = [(s * (side_width(y, z, mini) - .009), y, z) for _, y, z in arc(flare, 0)]
    liner = [(s * (c.track - .158), y, z) for _, y, z in inner]
    c.grid('trim', [liner, inner])
    c.face('trim', liner)
    c.grid('trim' if mini else 'paint', [
        inner, arc(.011, .002), arc(flare * .73, .002), arc(flare, -.012), root])
    if not mini:
        c.tube('trim', [(s * .984, y, z) for _, y, z in inner], .009, 5)
    return [(y, z) for _, y, z in root]


def shell(c, mini):
    """Loft from the open wheel arches up to a common bonnet and waist."""
    floor = .189 if mini else .342
    end = 1.858 if mini else 2.19
    for s in (-1, 1):
        bottom = [(floor, -end + t) for t in (0, .041, .090)]
        bottom += wheelhouse(c, s, -c.axle, mini, floor)
        bottom += [(floor, z) for z in (-.68, -.43, -.1, .14, .43, .68)]
        bottom += wheelhouse(c, s, c.axle, mini, floor)
        bottom += [(floor, end - t) for t in (.090, .041, 0)]
        rows = []
        for f in (0, .115, .33, .62, .80, .942, 1):
            row = []
            for low, z in bottom:
                y = low + (belt(z, mini) - low) * f
                row.append((s * side_width(y, z, mini), y, z))
            rows.append(row[::-s])
        c.grid('paint', rows)
    x = c.track - .16
    c.box('trim', (0, floor + .034, 0), (2 * x, .076, end * 2))
    c.box('trim', (0, floor + .048, 0), (c.w - .22, .085, c.axle * 2 - c.wheel * 2 - .18))
    for direction in (-1, 1):
        z = end * direction
        top = belt(z, mini)
        face = []
        for f in (0, .115, .33, .62, .80, .942, 1):
            y = floor + (top - floor) * f
            face.append([(t * side_width(y, z, mini), y, z) for t in (-direction, direction)])
        c.grid('paint', face)

    # Cabin sill to front fascia. No hidden roof or bonnet inside the cabin.
    for direction in (1, -1):
        start = (.82 if mini else .89) if direction == 1 else (1.665 if mini else 2.07)
        def surface(u, t):
            z = direction * (start + (end - start) * t)
            y = belt(z, mini)
            if mini:
                crown = (.021 + .047 * t) * (1 - u ** 2)
            else:
                crown = (.017 + .079 * t) * max(0, min(1, (1 - abs(u)) * 5))
            return u * side_width(y, z, mini), y + crown, z
        row = (-1, -.91, -.84, -.79, -.735, -.54, -.34, 0, .34, .54, .735, .79, .84, .91, 1)
        c.grid('paint', [[surface(u, i / 14) for u in row[::-direction]] for i in range(15)])
        crest = [surface(u, 1) for u in row[::direction]]
        c.grid('paint', [[(x, belt(z, mini) - .002, z - direction * .001) for x, y, z in crest], crest])
        if direction == 1:
            for s in (-1, 1):
                if mini:
                    for a, b in ((.324, .517), (.535, .552)):
                        stripe = []
                        for i in range(15):
                            line = []
                            for j in range(4):
                                x, y, z = surface(s * (a + (b - a) * j / 3), i / 14)
                                line.append((x, y + .0038, z))
                            stripe.append(line[::-s])
                        c.grid(0xf6efe1, stripe)
                path = [surface(s * (.82 if mini else .78), i / 14) for i in range(15)]
                c.tube('trim', [(x, y + .003, z) for x, y, z in path], .005, 4)


def canopy(c, mini):
    # The side panes, windscreen and backlight share four actual corner rails.
    # Fill the pillars around the rounded panes rather than hiding solid panels
    # behind glass: the cockpit is used in first person.
    sill, top = (.94, 1.351) if mini else (1.267, 1.865)
    front, rear = ((.84, .46), (-1.685, -1.535)) if mini else ((.91, .66), (-2.08, -2.045))
    width = (.784, .666) if mini else (.887, .83)
    cap = 0xf8f4e8 if mini else 'paint'
    frame = 'black' if mini else 'paint'

    def edge(s, z, t):
        return (s * (width[0] + (width[1] - width[0]) * t), sill + t * (top - sill),
                z[0] + (z[1] - z[0]) * t)

    def pane(corners, radius, margin):
        # Keep the four painted corner patches and the rubber surround separate.
        centre = tuple(sum(axis) / 4 for axis in zip(*corners))
        border = [blend(corner, centre, margin) for corner in corners]
        a = [p for p in corners for _ in range(5)]
        b = rounded(border, radius)
        band(c, frame, a, b)
        glass_panel(c, border, .054, radius)

    for s in (-1, 1):
        cuts = [rear, (-.419, -.439), front] if mini else [
            rear, (-1.048, -1.048), (-.139, -.139), front]
        for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
            corners = [edge(s, a, 0), edge(s, b, 0), edge(s, b, 1), edge(s, a, 1)]
            pane(corners[::-s], .099 if mini and i == 0 else .049, .085 if mini else .113)
        path = [edge(s, rear, 0), edge(s, front, 0)]
        rows = []
        for i in range(21):
            p = blend(*path, i / 20)
            z = p[2]
            y = belt(z, mini)
            rows.append([(s * side_width(y, z, mini), y - .017, z), p])
        c.grid('paint', rows)
        c.tube('chrome' if mini else 'trim', path, .014 if mini else .009, 7)
        c.tube(frame, [edge(s, front, 0), edge(s, front, 1)], .031, 8)
        c.tube(frame, [edge(s, rear, 0), edge(s, rear, 1)], .044, 8)
    for side, depth in ((1, front), (-1, rear)):
        corners = [edge(-1, depth, 0), edge(1, depth, 0), edge(1, depth, 1), edge(-1, depth, 1)]
        pane(corners[::side], .096 if mini else .047, .098 if mini else .105)
        c.box(frame, (0, sill - .021, depth[0]), (width[0] * 2, .054, .089), .013)
        c.box('trim', (0, top - .007, depth[1]), (width[1] * 2, .042, .068), .009)
    # Wiper arms sit low enough to leave the instrument sightline open.
    slope = (front[0] - front[1]) / (top - sill)
    for s in (-1, 1):
        x = s * width[0] * .418
        path = [(x + dx, sill + h, front[0] + .019 - slope * h)
                for dx, h in ((-.244, .005), (-.111, .027), (.01, .056))]
        c.tube('trim', path, .009, 6)
        c.tube('trim', [(x + dx, sill + h, front[0] + .021 - slope * h)
                        for dx, h in ((-.28, .036), (.284, .076))], .011, 6)
    c.tube('trim', [(-.12, sill + .021, rear[0] - .018),
                    (.074, sill + .057, rear[0] - .015), (.46, sill + .085, rear[0] - .011)], .012, 6)

    # Rolled sheet-metal edge, dome and continuous rain gutter.
    def roof(inset, y):
        f, r = front[1] + .052 - inset, rear[1] - .063 + inset
        x = width[1] + .045 - inset
        return rounded([(-x, y, f), (x, y, f), (x, y, r), (-x, y, r)], .17 if mini else .078)
    rings = [roof(.018, top - .013), roof(-.005, top + .008), roof(.004, top + .039),
             roof(.067, c.h - .015), roof(.26, c.h)]
    c.grid(cap, [r + r[:1] for r in rings])
    c.face(cap, rings[-1])
    c.face('trim', rings[0][::-1])
    c.tube('black', rings[0], .012, 6, True)
    if mini:
        c.box(cap, (0, 1.372, -1.63), (1.224, .052, .196), .02)
        c.rod('black', (0, 1.414, -1.3), (0, 1.567, -1.4), .009)
        c.ball('black', (0, 1.423, -1.32), (.043, .022, .084), 10)
    else:
        for s in (-1, 1):
            for j in range(3):
                c.box('paint', (s * (.16 + j * .222), 1.946, -.696), (.049, .032, 2.476), .009)
    c.box('brake', (0, top - .035, rear[1] - .049), (.419, .03, .026), .006)


def doors(c, mini):
    for s in (-1, 1):
        signal = 'left' if s > 0 else 'right'
        def outside(z, y, off=.004):
            return (s * (side_width(y, z, mini) + off), y, z)

        def seam(points):
            line = []
            for (za, ya), (zb, yb) in zip(points, points[1:]):
                line += [outside(za + (zb - za) * t / 5, ya + (yb - ya) * t / 5) for t in range(5)]
            c.tube('trim', line + [outside(*points[-1])], .005, 5)

        if mini:
            seam([(-.416, .937), (-.425, .346), (-.367, .255), (.665, .255), (.745, .324), (.759, .921)])
            c.box('trim', (s * .811, .216, 0), (.088, .094, 1.735), .021)
            c.box('chrome', (s * .852, .218, 0), (.014, .019, 1.632), .006)
            c.ball('chrome', outside(.965, .782), (.021, .046, .133), 12)
            c.box('black', outside(.968, .781, .019), (.023, .052, .191), .009)
            c.box(signal, outside(.953, .788, .031), (.011, .017, .114))
            if s < 0:
                circle = [outside(-1.355 + .082 * cos(tau * i / 24), .809 + .082 * sin(tau * i / 24))
                          for i in range(24)]
                c.tube('chrome', circle, .006, 5, True)
            handles = [(-.29, .82)]
        else:
            seam([(-1.034, 1.252), (-1.034, .923), (-.902, .753), (-.891, .462),
                  (-.817, .415), (.777, .415), (.823, .464), (.823, 1.25)])
            seam([(-.135, .407), (-.135, 1.257)])
            for z in (-.141, .829):
                for y in (.631, 1.164):
                    c.box('paint', outside(z, y, .016), (.041, .056, .097), .009)
                    c.rod('trim', outside(z, y - .038, .035), outside(z, y + .038, .035), .017, 8)
            for z, d in ((-1.595, 1.013), (-.596, .867), (.343, .905), (1.458, 1.189)):
                c.box('trim', outside(z, .985, .012), (.026, .084, d), .008)
                c.box('chrome', outside(z, .989, .026), (.006, .016, d - .029))
            c.box('trim', (s * .919, .341, 0), (.179, .087, 1.899), .021)
            for k in range(4):
                c.box('chrome', (s * (.931 + .023 * k), .386, 0), (.011, .009, 1.778))
            c.box('chrome', (s * 1.004, .349, 0), (.012, .035, 1.784))
            for z in (-.79, -.61):
                c.rod('chrome', (.837 * s, .259, z), (1.002 * s, .259, z), .057, 14)
                c.rod('black', (s, .259, z), (1.004 * s, .259, z), .045, 14)
            handles = [(-.874, 1.119), (.009, 1.119)]
        for z, y in handles:
            c.ball('trim', outside(z, y), (.015, .034, .086), 12)
            c.tube('chrome' if mini else 'black',
                   [outside(z + dz, y, dist) for dz, dist in
                    ((-.087, .002), (-.059, .035), (.059, .035), (.087, .002))], .015, 7)

        # Forward shells, separate reflective panels and turn repeaters.
        x, y, z = (.934, 1.025, .622) if mini else (1.034, 1.378, .658)
        c.tube('black', [(s * (x - .161), y - .112, z + .059),
                         (s * (x - .102), y - .063, z), (s * x, y - .04, z)], .027, 8)
        if mini:
            c.ball(0xf8f4e8, (s * x, y, z), (.105, .072, .067))
            rim = disk(c, 0x97b4bf, s * x, y, z - .045, .055, .085, n=18)
            c.tube('trim', rim, .008, 5, True)
        else:
            c.box('paint', (s * x, y, z), (.235, .174, .122), .042)
            c.box('trim', (s * x, y, z - .055), (.22, .16, .028), .011)
            c.box(0x98b7c4, (s * x, y, z - .072), (.19, .133, .011), .004)
            c.box(signal, (s * x, y, z + .061), (.182, .022, .011), .004)


def grille(c, outline, z, rounding, surround, gauge):
    rim = rounded([(x, y, z) for x, y in outline], rounding)
    band(c, 'trim', [(x, y, z - .063) for x, y, _ in rim], rim)
    c.face('black', rim)
    c.tube(surround, rim, gauge, 7, True)


def gelandewagen(c):
    # Square wing caps flank the recessed vertical AMG bars.
    c.box('paint', (0, .965, 2.191), (1.773, .495, .102), .045)
    grille(c, [(-.554, .744), (.554, .744), (.562, 1.22), (-.562, 1.22)],
           2.256, .072, 'trim', .021)
    for s in (-1, 1):
        for j in range(6):
            x = s * (.044 + .088 * j)
            c.box('chrome', (x, .982, 2.273), (.027, .429, .023), .006)
        for j in range(5):
            c.box(0x262a30, (s * .28, .796 + .089 * j, 2.26), (.48, .009, .011))
        headlight(c, s * .723, .981, 2.249, .144, False)
        c.box('paint', (s * .758, 1.212, 1.543), (.284, .072, 1.291), .032)
        c.box('trim', (s * .771, 1.256, 2.033), (.178, .032, .235), .012)
        c.box('left' if s > 0 else 'right', (s * .771, 1.292, 2.033), (.157, .057, .198), .022)
        for i in range(3):
            c.box('chrome', (s * .771, 1.321, 2.001 + i * .037), (.131, .004, .005))
    star(c, 0, .986, 2.291, .179)
    c.box('trim', (0, .514, 2.174), (1.928, .354, .253), .067)
    c.box('black', (0, .544, 2.293), (1.704, .213, .044), .019)
    c.box('chrome', (0, .363, 2.25), (1.095, .073, .133), .026)
    c.box('trim', (0, .54, 2.315), (.568, .176, .028), .01)
    for s in (-1, 1):
        for j in range(3):
            c.box('trim', (s * .689, .47 + .069 * j, 2.319), (.29, .023, .018))
        c.box('paint', (s * .523, .543, 2.29), (.057, .259, .076), .018)
        c.box('paint', (s * .876, .543, 2.269), (.097, .285, .094), .024)
        c.rod('chrome', (s * .393, .536, 2.302), (s * .393, .536, 2.328), .044, 12)
        disk(c, 'trim', s * .393, .536, 2.329, .036, n=12)
    # Rear loading door, bumper step and wraparound taillight clusters.
    c.box('trim', (0, .483, -2.179), (1.93, .292, .268), .069)
    c.box('black', (0, .516, -2.303), (.562, .159, .039), .011)
    seam = rounded([(-.764, .678, -2.195), (.765, .678, -2.195),
                    (.765, 1.226, -2.195), (-.764, 1.226, -2.195)], .042)
    c.tube('trim', seam, .007, 5, True)
    c.box('black', (-.617, .997, -2.217), (.168, .048, .047), .015)
    for s in (-1, 1):
        x = s * .699
        c.box('trim', (x, .709, -2.209), (.345, .113, .071), .022)
        c.box('brake', (x, .709, -2.254), (.316, .092, .036), .017)
        c.box('brake', (x, .434, -2.31), (.162, .028, .014), .006)
        c.box('left' if s > 0 else 'right', (x + .055 * s, .716, -2.274), (.147, .024, .008))
        c.box('lamp', (x - .101 * s, .705, -2.275), (.049, .035, .009))
    for y in (.845, 1.188):
        c.box('paint', (.772, y, -2.211), (.084, .105, .055), .012)
        c.rod('chrome', (.772, y - .059, -2.244), (.772, y + .059, -2.244), .014, 8)
    # Full-diameter enclosed spare, satin latch band and raised central boss.
    c.rod('trim', (0, 1.098, -2.182), (0, 1.098, -2.355), .32, 36)
    c.rod('chrome', (0, 1.098, -2.259), (0, 1.098, -2.483), .414, 48)
    c.rod('black', (0, 1.098, -2.478), (0, 1.098, -2.501), .407, 48)
    for z in (-2.266, -2.47):
        path = ring((0, 1.098, z), (.414, 0, 0), (0, .414, 0), 48)
        c.tube('trim', path, .009, 5, True)
    c.tube('chrome', disk(c, 'paint', 0, 1.098, -2.508, .386, n=48), .012, 7, True)
    star(c, 0, 1.098, -2.521, .124, -1)


def cooper(c):
    # Projecting grille jaw with a rounded six-sided chrome frame.
    c.box('paint', (0, .422, 1.817), (1.436, .453, .166), .072)
    grille(c, [(-.389, .283), (.389, .283), (.549, .508), (.418, .707),
               (-.418, .707), (-.549, .508)], 1.914, .102, 'chrome', .019)
    for i, half in enumerate((.386, .431, .48, .506, .471, .433, .398)):
        c.box('trim', (0, .326 + i * .056, 1.921), (2 * half, .018, .013))
    c.box('chrome', (0, .538, 1.929), (1.01, .027, .019), .007)
    c.box('trim', (0, .425, 1.933), (.539, .154, .022), .008)
    c.box('trim', (0, .202, 1.781), (1.492, .093, .256), .04)
    c.box('black', (0, .216, 1.907), (.731, .054, .032), .012)
    # Round headlamp shells sit at the transition from wing to bonnet.
    for s in (-1, 1):
        x = .614 * s
        headlight(c, x, .778, 1.877, .131, True)
        c.ball('trim', (s * .627, .349, 1.871), (.094, .1, .037), 14)
        rim = disk(c, 'black', s * .627, .352, 1.905, .064, n=18)
        c.tube('chrome', rim, .006, 5, True)
        disk(c, 'lamp', s * .627, .352, 1.911, .045, n=18)
        c.box('left' if s > 0 else 'right', (x, .689, 1.961), (.099, .015, .009))
    wings(c, .787, 1.876, 1)
    c.box('trim', (0, .924, 1.379), (.405, .047, .143), .012, (.078, 0, 0))
    c.box('paint', (0, .95, 1.361), (.43, .036, .158), .017, (.098, 0, 0))
    # Sculpted hatch, chrome boot release and twin centre outlets.
    c.box('paint', (0, .608, -1.838), (1.319, .588, .129), .055)
    c.box('trim', (0, .65, -1.907), (.55, .165, .03), .012)
    c.box('chrome', (0, .769, -1.917), (.509, .046, .047), .018)
    wings(c, .851, -1.912, -1)
    seam = rounded([(-.473, .451, -1.908), (.473, .451, -1.908),
                    (.495, .872, -1.908), (-.495, .872, -1.908)], .087)
    c.tube('trim', seam, .005, 5, True)
    c.box('paint', (0, .341, -1.802), (1.522, .217, .211), .077)
    c.box('trim', (0, .224, -1.806), (1.481, .116, .198), .05)
    for s in (-1, 1):
        x = s * .592
        c.box('brake', (s * .554, .302, -1.909), (.181, .026, .011))
        c.rod('chrome', (s * .061, .19, -1.797), (s * .061, .19, -1.934), .051, 16)
        disk(c, 'black', s * .061, .19, -1.936, .042, n=16)
        # Split Union Jack lenses mirrored around the boot lid.
        c.box('trim', (x, .699, -1.874), (.202, .341, .078), .038)
        c.box(0x60121b, (x, .7, -1.912), (.168, .306, .024), .011)
        outline = rounded([(x + u, y, -1.931) for u, y in
                           ((-.082, .551), (.082, .551), (.082, .847), (-.082, .847))], .044)
        c.tube('chrome', outline, .006, 5, True)
        for k in (-1, 1):
            c.tube('brake', [(x - s * .056, .702, -1.931),
                             (x + s * .057, .702 + k * .114, -1.931)], .012, 6)
        c.box('brake', (x - s * .052, .702, -1.936), (.025, .247, .013))
        c.box('left' if s > 0 else 'right', (x, .702, -1.938), (.138, .026, .012))


def build(c):
    mini = c.id == 'mini'
    shell(c, mini)
    canopy(c, mini)
    doors(c, mini)
    if mini:
        cooper(c)
    else:
        gelandewagen(c)
