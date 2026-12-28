"""Build the Xixi campus sketch using an OSM XML extract (Python 3.9+).

Usage: python tools/xixi_osm.py [local-map.osm]
© OpenStreetMap contributors, ODbL 1.0. Widths, heights, river banks and
unmapped paths and buildings are estimates. Negative IDs denote additions.
Cross-checked against Zhejiang University's 2025 International Faculty Manual
(p. 75, Xixi campus) and the 3D campus map in UWA Study Centre@ZJU (p. 20).
"""
import math
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from export_osm import tags, rectangle

URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=120.130,30.273,120.142,30.284'
OUT = Path(__file__).resolve().parents[1] / 'src' / 'branches' / 'xixi.json'
LON, LAT = 120.13575, 30.2775


def export(root):
    xy = {p.get('id'): [round((float(p.get('lon')) - LON) * 96200, 2),
                        round((LAT - float(p.get('lat'))) * 110850, 2)]
          for p in root.findall('node')}
    ways = {int(w.get('id')): w for w in root.findall('way')}

    def points(wid):
        return [xy[n.get('ref')] for n in ways[wid].findall('nd')]

    south, north = (points(i)[:-1] for i in [672164247, 672164248])
    # Connect both gardens along Wensan Road while preserving OSM polygons.
    data = dict(meta=dict(credit='© OpenStreetMap contributors', license='ODbL 1.0',
                          copyright='https://www.openstreetmap.org/copyright',
                          source=URL, origin=[LON, LAT], unit='m', rotationDegrees=0,
                          boundaryId=9346819, type='relation'),
                boundaries=[south, north],
                boundary=south[1:] + [[-200, -202], [-404, -190], north[-1]] + north[:-1] + [[85, -270]],
                roads=[], buildings=[], water=[], sports=[], green=[], parking=[], pois=[])

    def shape(key, wid, name, kind, pts, **props):
        data[key].append(dict(id=wid, name=name, kind=kind, points=pts, **rectangle(pts), **props))

    def block(key, wid, name, kind, x, z, w, d, rot, **props):
        c, s = math.cos(rot), math.sin(rot)
        pts = [[round(x + u * c + v * s, 2), round(z + v * c - u * s, 2)]
               for u, v in [(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)]]
        shape(key, wid, name, kind, pts, **props)

    names = {29724376: '圆正·西溪宾馆', 29724379: '田家炳书院', 29724411: '西四教学楼',
             29724414: '西六教学楼', 29724417: '西七教学楼', 29724418: '东二教学楼',
             29724427: '教学主楼', 29724409: '行政楼', 29724407: '图书馆北楼', 29724404: '图书馆南楼',
             29724391: '学生宿舍12舍', 29724395: '学生宿舍11舍',
             29724399: '学生宿舍10舍', 29724401: '学生宿舍9舍',
             30125762: '学生宿舍15舍', 30125763: '学生宿舍16舍', 30125765: '学生宿舍17舍',
             1535333492: '艺术楼', 1413025902: '北园食堂'}
    custom = {29724377, 29724379, 29724404, 29724427}
    for i, floors in [
        (29724375, 5), (29724376, 6), (29724377, 4), (29724379, 6), (29724386, 5),
        (29724391, 6), (29724395, 6), (29724399, 6), (29724401, 6), (29724404, 9),
        (29724407, 6), (29724409, 5), (29724411, 5), (29724414, 4), (29724416, 5),
        (29724417, 4), (29724418, 4), (29724420, 6), (29724427, 9), (500329242, 3),
        (500329243, 4), (30125757, 5), (30125758, 4), (30125759, 6), (30125760, 6),
        (30125761, 6), (30125762, 6), (30125763, 6), (30125765, 6), (164139989, 5),
        (1413025902, 3), (1535333492, 7), (1535333493, 3),
    ]:
        p = points(i)
        if i == 29724411:
            p += points(500329241)[1:]
        shape('buildings', i, names.get(i, tags(ways[i]).get('name', '')), 'university',
              p[:-1], floors=floors, custom=i in custom)

    # Areas not yet covered by building polygons. Scale the hand-drawn map
    # locally from adjacent OSM roads and courts, keeping the measured roads.
    for k, (x, z, w, d, floors, name) in enumerate([
        (-390, -389, 44, 16, 6, '学生宿舍18舍'), (-392, -431, 44, 16, 6, '学生宿舍19舍'),
        (-395, -475, 44, 16, 6, '学生宿舍20舍'), (-334, -501, 54, 23, 4, '东大楼'),
        (-266, -497, 32, 32, 2, '菜鸟驿站'), (50, -208, 60, 18, 3, '校医院'),
        (66, -149, 75, 53, 3, '南园食堂'), (70, -93, 75, 19, 4, ''),
        (130, -43, 63, 15, 4, ''), (133, -12, 58, 14, 4, ''), (138, 26, 58, 20, 4, ''),
        (214, -27, 44, 14, 4, ''), (230, 3, 71, 17, 4, ''),
        (253, 39, 80, 17, 4, ''), (322, 87, 53, 47, 3, '体育馆'),
        (239, 167, 58, 18, 11, '启真名苑'), (248, 215, 56, 20, 10, ''),
        (255, 266, 71, 17, 12, ''), (269, 322, 94, 20, 10, ''), (328, 208, 55, 17, 10, ''),
        (343, 295, 18, 42, 12, ''), (400, 262, 76, 18, 11, ''), (414, 317, 61, 17, 10, ''),
    ]):
        block('buildings', -k-1, name, 'university', x, z, w, d, .06, floors=floors)

    for wid in (29724368, 29724370, 29724371, 29724373):
        shape('green', wid, '', 'grass', points(wid)[:-1])
    # OSM covers the whole basketball enclosure. Subdivide into playable courts.
    block('sports', 447977348, '田径运动场', 'soccer', -144, -135, 97, 171, .03)
    for j in range(2):
        for i in range(3):
            block('sports', -10-j*3-i, '北园篮球场', 'basketball',
                  -345+i*16+j*2.7, -413-i*1.3+j*32, 15.5, 30, .083)
    for j in range(3):
        block('sports', -20-j, '北园网球场', 'tennis', -341+j*16, -345-j, 15.3, 26, .06)
    for j in range(2):
        block('sports', -30-j, '南园网球场', 'tennis', 27+j*17, -11-j, 16, 27, .06)
    block('water', -40, '游泳池', 'pool', 266, 82, 25, 49, .06)
    # Approximate banks 11 m either side of the waterway centreline.
    river = points(27751963)[:13]
    shape('water', 27751963, '西溪河', 'river',
          [[x-11, z+4] for x, z in river] + [[x+11, z-4] for x, z in reversed(river)])

    def road(i, name, role, width, pts):
        data['roads'].append(dict(id=i, name=name, points=pts, role=role,
                                  width=width, kind='footway' if role == 'walk' else 'service'))

    for i in [29724359, 29724361, 29724364, 29724367, 29724429, 29724432, 29724434, 29724435,
              29724437, 29724439, 29724441, 29724444, 29724445, 29724450, 29724451, 29724454,
              30125766, 30125767, 30125768, 30125769, 30125770, 632056412]:
        width = {29724361: 9, 29724441: 8, 29724451: 8, 29724450: 8, 29724437: 8}.get(i, 6.5)
        p = points(i)
        # Leave turning room at the academy portico and hotel service wing.
        if i == 29724451:
            p = p[:-5] + [[203, 367], [93, 371], p[-1]]
        if i == 29724434:
            p[-1] = [98, 182]
        if i == 29724435:
            p[1:3] = [[98, 182], [99, 201]]
        road(i, '', 'main' if width > 7 else 'local', width, p)
    for i in [418290589, 571884281, 571884276, 572774518, 576780851, 1370934398]:
        road(i, tags(ways[i])['name'], 'city', 11.5, points(i))
    for i, (name, role, width, p) in enumerate([
        ('', 'local', 8, [[20,397], [22,353]]), ('', 'local', 8, [[73,393], [72,349]]),
        ('', 'walk', 6, [[45,393], [45,377], [36,374], [36,362], [44,355], [42,304]]),
        ('', 'walk', 6, [[45,377], [54,374], [54,362], [44,355]]),
        ('', 'walk', 5, [[39,286], [27,103]]), ('', 'walk', 3, [[-10,220], [79,216]]),
        ('', 'walk', 3, [[-15,144],[32,187],[75,140]]), ('', 'walk', 3, [[-13,178],[31,140],[77,179]]),
        ('', 'walk', 3, [[-5,258],[37,224],[84,250]]),
        ('', 'walk', 3, [[-93,-60],[-85,-223]]), ('', 'walk', 3, [[-87,-186],[7,-191]]),
        ('', 'walk', 3, [[-87,-141],[4,-146]]), ('', 'walk', 3, [[-87,-99],[8,-105]]),
        ('', 'local', 7, [[6,-191],[112,-197],[145,-173],[153,-76]]),
        ('', 'local', 6, [[10,-110],[149,-119]]), ('', 'walk', 3, [[-36,5],[82,-1]]),
        ('', 'walk', 3, [[-34,59],[17,57]]), ('', 'walk', 3, [[-30,94],[-129,92]]),
        ('', 'walk', 3, [[-7,250],[-118,257]]), ('', 'walk', 3, [[-2,325],[-110,331]]),
        ('', 'local', 6, [[180,23],[288,17]]), ('', 'local', 6, [[250,58],[336,52]]),
        ('', 'local', 6, [[191,196],[293,190],[302,350]]), ('', 'local', 6, [[198,240],[433,225]]),
        ('', 'local', 6, [[369,128],[381,218],[356,233],[356,279],[363,289],[365,344]]),
        ('', 'local', 7, [[-319,-229],[-318,-214]]),
    ]):
        road(-i-1, name, role, width, p)
    return data


if __name__ == '__main__':
    if len(sys.argv) > 1:
        xml = ET.parse(sys.argv[1]).getroot()
    else:
        with urlopen(Request(URL, headers={'User-Agent': 'ZJUCampusWalk/1.0'}), timeout=45) as resp:
            xml = ET.parse(resp).getroot()
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(export(xml), ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
