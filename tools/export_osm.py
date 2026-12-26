"""Rebuild src/osm.json from an OpenStreetMap XML extract (Python 3.9+).

Run python tools/export_osm.py [path-to-local-map.osm]. The optional local
extract avoids another network request. Projected outlines and inferred widths
are intended for visualization. The origin and heading are fixed to match the
hand-built models, even if an editor moves an OSM feature.

Data © OpenStreetMap contributors, licensed under ODbL 1.0.
https://www.openstreetmap.org/copyright
"""

import argparse
import json
import math
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

URL = "https://api.openstreetmap.org/api/0.6/map?bbox=122.154,29.996,122.164,30.006"
OUTPUT = Path(__file__).resolve().parents[1] / "src" / "osm.json"
LON, LAT = 122.15893175, 30.000964
ROTATION = 26.7
COS, SIN = math.cos(math.radians(ROTATION)), math.sin(math.radians(ROTATION))
CAMPUS = 482783619

# Local labels fill in unnamed footprints and correct a few map labels.
LABELS = {
    543896213: "圆正·海际酒店",
    543898179: "知味馆",
    543898182: "港工楼",
    543899775: "圆池馆",
    543899776: "近海馆",
    548839016: "龙泉楼连廊",
    548839017: "遵义楼连廊",
    548839019: "水声馆",
    548839021: "实验附楼",
}


def project(node):
    """Local WGS84 tangent plane, in metres. The south entrance faces +Z."""
    east = (float(node.get("lon")) - LON) * 96486
    south = (LAT - float(node.get("lat"))) * 110852
    return [round(COS * east + SIN * south, 2), round(COS * south - SIN * east, 2)]


def tags(element):
    return {t.get("k"): t.get("v") for t in element.findall("tag")}


def rectangle(points, preferred=0):
    """Oriented bounds from the longest wall. Angle uses Three.js rotation.y."""
    a, b = max(zip(points, points[1:] + points[:1]), key=lambda pair: math.dist(*pair))
    angle = math.atan2(a[1] - b[1], b[0] - a[0])
    angle -= round((angle - preferred) / (math.pi / 2)) * math.pi / 2
    c, s = math.cos(angle), math.sin(angle)
    u, v = zip(*[(x * c - z * s, x * s + z * c) for x, z in points])
    mid_u, mid_v = (min(u) + max(u)) / 2, (min(v) + max(v)) / 2
    return {
        "x": round(c * mid_u + s * mid_v, 2),
        "z": round(c * mid_v - s * mid_u, 2),
        "w": round(max(u) - min(u), 2),
        "d": round(max(v) - min(v), 2),
        "angle": round(angle, 6),
    }


def point_inside(point, polygon):
    x, z = point
    hits = 0
    for (ax, az), (bx, bz) in zip(polygon, polygon[1:] + polygon[:1]):
        if (az > z) != (bz > z) and x < ax + (z - az) * (bx - ax) / (bz - az):
            hits += 1
    return hits % 2 == 1


def road_info(kind, way_id, inside):
    # Suggested drawing widths are visual estimates, not surveyed lane widths.
    if kind in ("footway", "path", "pedestrian", "steps"):
        return "walk", 2.6 if kind == "path" else 3.6
    if not inside:
        return "city", {"primary": 11, "secondary": 9, "tertiary": 10}.get(kind, 6)
    if way_id in (543898185, 543898186, 543898192, 543898193, 543898194, 543898195,
                  543898202, 543898945, 543898946, 543898947):
        return "main", 8
    return "local", 6


def export(root):
    data = {
        "meta": {
            "credit": "© OpenStreetMap contributors",
            "copyright": "https://www.openstreetmap.org/copyright",
            "license": "ODbL 1.0",
            "source": URL,
            "origin": [LON, LAT],
            "rotationDegrees": ROTATION,
            "unit": "m",
            "boundaryId": CAMPUS,
        },
        "boundary": [], "buildings": [], "roads": [], "water": [],
        "sports": [], "green": [], "parking": [], "pois": [],
    }
    positions = {node.get("id"): project(node) for node in root.findall("node")}

    def vertices(way):
        pts = [positions[nd.get("ref")] for nd in way.findall("nd")]
        if pts and pts[-1] == pts[0]:
            pts.pop()
        return pts

    perimeter = root.find(f"way[@id='{CAMPUS}']")
    if perimeter is None:
        raise ValueError("The map does not include the Zhoushan campus boundary")
    boundary = data["boundary"] = vertices(perimeter)

    for way in root.findall("way"):
        t, wid = tags(way), int(way.get("id"))
        pts = vertices(way)
        if len(pts) < 2 or wid == CAMPUS:
            continue
        obj = {"id": wid, "name": LABELS.get(wid, t.get("name", "")), "points": pts}
        if "highway" in t:
            # Retain the immediate surrounding roads for the approach to campus.
            if not any(-400 <= x <= 520 and -560 <= z <= 400 for x, z in pts):
                continue
            kind = t["highway"]
            inside = any(point_inside(pt, boundary) for pt in pts)
            role, width = road_info(kind, wid, inside)
            if way.findall("nd")[0].get("ref") == way.findall("nd")[-1].get("ref"):
                pts.append(pts[0])
            data["roads"].append(dict(obj, kind=kind, role=role, width=width))
            continue
        if len(pts) < 3:
            continue
        # Align the four residence halls, their connectors and clinic along
        # the diagonal dormitory street, and the track along its long axis.
        preferred = 0
        if 543894008 <= wid <= 543894017 or wid in (548839016, 548839017):
            preferred = math.pi / 4
        if wid == 543893532:
            preferred = -math.pi / 4
        obj.update(rectangle(pts, preferred))
        if wid != 1116729990 and not point_inside((obj["x"], obj["z"]), boundary):
            continue
        if "building" in t:
            data["buildings"].append(dict(obj, kind=t["building"]))
        elif t.get("natural") == "water":
            data["water"].append(dict(obj, kind=t.get("water", "water")))
        elif t.get("leisure") == "pitch":
            data["sports"].append(dict(obj, kind=t.get("sport", "pitch")))
        elif t.get("natural") == "wood" or t.get("landuse") == "grass":
            data["green"].append(dict(obj, kind=t.get("natural", "grass")))
        elif t.get("amenity") == "parking":
            data["parking"].append(dict(obj, kind="parking"))
    for node in root.findall("node"):
        t = tags(node)
        if "name" not in t:
            continue
        x, z = positions[node.get("id")]
        if point_inside((x, z), boundary):
            kind = t.get("man_made", t.get("amenity", "poi"))
            data["pois"].append(dict(id=int(node.get("id")), name=t["name"], kind=kind, x=x, z=z))
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    if args.source:
        root = ET.parse(args.source).getroot()
    else:
        request = Request(URL, headers={"User-Agent": "ZhoushanCampusViewer/1.0"})
        with urlopen(request, timeout=35) as response:
            root = ET.parse(response).getroot()
    data = export(root)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(" ".join(f"{key}={len(els)}" for key, els in data.items() if isinstance(els, list)))


if __name__ == "__main__":
    main()
