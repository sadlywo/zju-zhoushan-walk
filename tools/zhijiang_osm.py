"""Extract the Zhijiang road network. python tools/zhijiang_osm.py [map.osm]

© OpenStreetMap contributors, ODbL 1.0. Coordinates in metres, X east, Z
south. The central quadrangle and the reservoir paths are rebuilt separately
in zhijiang.js because the OSM centre lines run through the tower and lake.
"""
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=120.110,30.189,120.128,30.204'
OUT = Path(__file__).resolve().parents[1] / 'src/branches/zhijiang.json'


def export(root):
    positions = {n.get('id'): [round((float(n.get('lon'))-120.119)*96200, 2),
                               round((30.196-float(n.get('lat')))*110850, 2)]
                 for n in root.findall('node')}
    ways = {int(w.get('id')): w for w in root.findall('way')}

    def path(i):
        return [positions[n.get('ref')] for n in ways[i].findall('nd')]

    meta = dict(credit='© OpenStreetMap contributors', license='ODbL 1.0',
                copyright='https://www.openstreetmap.org/copyright',
                source=URL, origin=[120.119, 30.196], unit='m', rotationDegrees=0,
                boundaryId=506752910, type='way')
    roads = []

    def road(i, points, width=5, role='local'):
        roads.append(dict(id=i, name='之江路' if role == 'city' else '',
                          role=role, width=width, points=points,
                          kind='footway' if role == 'walk' else 'service'))

    # Keep room beside the south courts and the west dormitory fronts.
    a = path(1107037561)
    road(1107037561, a[1:22], 7.6, 'main')
    road(1107037562, path(1107037562))
    road(1107037563, path(1107037563)[:13])
    road(1107037564, path(1107037564))
    road(1107037565, path(1107037565)[:-1])
    road(1107037566, path(1107037566))
    road(1107037567, path(1107037567), 3.6, 'walk')
    road(1107037571, path(1107037571)[1:-2])
    road(1107037572, path(1107037572))
    road(1107037573, path(1107037573))
    road(1427921248, path(1427921248), 2.1, 'walk')
    road(1106006445, path(1106006445)[2:25], 9.8, 'city')
    road(582232108, path(582232108)[3:19], 10, 'city')
    return dict(meta=meta, boundary=path(506752910)[:-1], roads=roads)


if __name__ == '__main__':
    if len(sys.argv) > 1:
        xml = ET.parse(sys.argv[1])
    else:
        with urlopen(Request(URL, headers={'User-Agent': 'ZJUCampusWalk/1.0'}), timeout=45) as r:
            xml = ET.parse(r)
    OUT.write_text(json.dumps(export(xml), ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
