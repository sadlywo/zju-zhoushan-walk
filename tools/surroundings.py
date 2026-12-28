"""Resample public streets and block envelopes for the non-playable city.

Usage: python tools/surroundings.py [directory containing <id>-city.osm]
Map data © OpenStreetMap contributors, licensed under ODbL 1.0.
"""
import json
import math
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from export_osm import rectangle, tags, point_inside

DEST = Path(__file__).resolve().parents[1] / 'src' / 'branches'
WIDTH = dict(primary=12, secondary=10, tertiary=9, trunk=14, residential=6,
             service=5, unclassified=6, cycleway=3, pedestrian=4)


def context(campus):
    data = json.loads((DEST / (campus + '.json')).read_text(encoding='utf-8'))
    lon, lat = data['meta']['origin']
    url = 'https://api.openstreetmap.org/api/0.6/map?bbox=%.5f,%.5f,%.5f,%.5f' % (
        lon - .011, lat - .010, lon + .011, lat + .010)
    if len(sys.argv) > 1:
        root = ET.parse(Path(sys.argv[1]) / (campus + '-city.osm'))
    else:
        with urlopen(Request(url, headers={'User-Agent': 'ZJUwalk-3d-model/1.0'}), timeout=50) as src:
            root = ET.parse(src)
    positions = {n.get('id'): [round((float(n.get('lon')) - lon) * 96200, 1),
                                round((lat - float(n.get('lat'))) * 110850, 1)]
                 for n in root.findall('node')}
    known = {f['id'] for k in ('buildings', 'roads', 'water') for f in data[k]}
    roads, blocks, water = [], [], []
    for way in root.findall('way'):
        wid, attrs = int(way.get('id')), tags(way)
        if wid in known or attrs.get('tunnel') == 'yes':
            continue
        pts = [positions[n.get('ref')] for n in way.findall('nd')]
        if len(pts) < 2 or all(max(abs(x), abs(z)) > 1160 for x, z in pts):
            continue
        kind = attrs.get('highway', '').replace('_link', '')
        if kind in WIDTH or attrs.get('waterway') in ('river', 'canal'):
            width = WIDTH.get(kind, -18)
            for a, b in zip(pts, pts[1:]):
                if math.dist(a,b) < 1 or math.dist(a,b) > 540:
                    continue
                mid = [(u + v) * .5 for u, v in zip(a, b)]
                if not any(point_inside(p, data['boundary']) for p in (a, mid, b)):
                    roads.append([width, *a, *b])
        elif len(pts) >= 4 and pts[0] == pts[-1]:
            if any(point_inside(p, data['boundary']) for p in pts):
                continue
            if attrs.get('natural') == 'water':
                water.append(pts[:-1])
            if attrs.get('building', 'no') in ('no', 'roof', 'transportation'):
                continue
            r = rectangle(pts[:-1])
            w, d = r['w'], r['d']
            if min(w,d) < 4 or max(w,d) > 145:
                continue
            # Heights are illustrative where OSM does not specify storeys.
            floors = attrs.get('building:levels', '')
            h = int(floors) if floors.isdigit() else (5 + wid % 3 if min(w,d)<19 else 7 + wid % 13)
            blocks.append([r['x'], r['z'], w, d, round(r['angle'], 4), h])
    print(campus, len(blocks), len(roads), len(water))
    return dict(source=url, blocks=blocks, roads=roads, water=water)


if __name__ == '__main__':
    output = {name: context(name) for name in ('xixi', 'huajiachi')}
    output['meta'] = dict(license='ODbL 1.0', credit='© OpenStreetMap contributors',
                          copyright='https://www.openstreetmap.org/copyright')
    (DEST / 'surroundings.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')),
                                             encoding='utf-8')
