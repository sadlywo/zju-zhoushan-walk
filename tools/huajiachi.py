"""Build src/branches/huajiachi.json from the specified OSM .osm extract.

Usage: python tools/huajiachi.py [local.osm]
Map data © OpenStreetMap contributors (ODbL 1.0). See meta in the output.
The university's gallery and schematic campus map informed the estimates.
Road widths, floor counts, extra paths and infill are visual estimates.
"""
import json
import math
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from export_osm import rectangle, tags, point_inside

URL = "https://api.openstreetmap.org/api/0.6/map?bbox=120.186,30.266,120.196,30.276"
ORIGIN = (120.191, 30.2715)
BOUNDARY = 331677437
OUTPUT = Path(__file__).resolve().parents[1] / "src/branches/huajiachi.json"


def project(n):
    return [round((float(n.get("lon")) - ORIGIN[0]) * 96200, 1),
            round((ORIGIN[1] - float(n.get("lat"))) * 110850, 1)]


def panel(x, z, w, d, rot=0):
    c, s = math.cos(rot), math.sin(rot)
    return [[round(x + u*c + v*s, 2), round(z - u*s + v*c, 2)]
            for u, v in [(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)]]


def export(root):
    positions = {n.get("id"): project(n) for n in root.findall("node")}

    def points(way):
        return [positions[n.get("ref")] for n in way.findall("nd")]

    boundary = points(root.find(f"way[@id='{BOUNDARY}']"))[:-1]
    data = dict(meta=dict(credit="© OpenStreetMap contributors", license="ODbL 1.0",
                          copyright="https://www.openstreetmap.org/copyright", source=URL,
                          origin=ORIGIN, rotationDegrees=0, unit="m", boundaryId=BOUNDARY,
                          references=["https://sce.zju.edu.cn/79511/list.htm",
                                      "https://zdpx.zju.edu.cn/news1_5658_301.html",
                                      "https://news.yjrb.com.cn/articles/shenghuo/20190719/96260.html",
                                      "https://www.uwa.edu.au/study/-/media/UWAFS/Accordions/International/UWA-Learning-Centres/Brochures/UWA-Study-Centre-ZJUV2.pdf#page=11"],
                          estimates="高度、建筑立面、配景与道路宽度按照片估算，estimated 标记补绘的街区和支路。水域在紫藤长廊处分开以保持桥面通行。"),
                boundary=boundary, buildings=[], roads=[], water=[], sports=[], green=[], parking=[], pois=[])

    def area(category, name, pts, kind, wid=0, **extra):
        data[category].append(dict(id=wid or -len(data[category])-1, name=name, points=pts, kind=kind,
                                   **rectangle(pts), **extra))

    def road(pts, role, width, wid=0, name="", kind=""):
        data["roads"].append(dict(id=wid or -len(data["roads"])-1, name=name, points=pts,
                                  kind=kind or role, role=role, width=width, estimated=not wid))

    for way in root.findall("way"):
        wid, t, pts = int(way.get("id")), tags(way), points(way)
        name = t.get("name", "")
        if wid in [572777362, 1570354235]:
            road([p for p in pts if -400 < p[1] < 430], "city", 14, wid, name, t["highway"])
        if not any(point_inside(p, boundary) for p in pts):
            continue
        if "highway" in t:
            kind = t["highway"]
            if wid == 338125062:
                # Route south of the centre entrance canopy and steps.
                pts[1:3] = [[67.5,-348.4],[-125.5,-345.5]]
            if wid == 338125073:
                name = "紫藤长廊"
            if wid in [338125074, 516169236]:
                road(pts, "local", 5.8, wid, name, kind)
            elif kind in ["cycleway", "track"]:
                road(pts, "walk", 4, wid, name, kind)
            elif name.startswith("华池"):
                road(pts, "main", 10 if wid == 338125048 else 8, wid, name, kind)
            else:
                road(pts, "local", 6.4, wid, name, kind)
            continue
        if len(pts) < 4:
            continue
        pts = pts[:-1]
        if "building" in t:
            custom = 338125053 <= wid <= 338125056
            floors = {338125053: 4, 338125054: 4, 338125055: 7, 338125056: 6, 338125057: 5,
                      338125067: 3, 338149665: 5, 338149667: 2, 780162040: 6}.get(wid, 3 if wid < 780162035 else 5)
            if wid == 780162032:  # leave space for the shared track model
                pts = panel(-52, 34, 60, 8, .02)
            if wid == 338125057:
                name = "图书馆"
            if wid in [338149669, 338149671]:
                name = "培训楼" + ("一" if wid == 338149669 else "二")
            area("buildings", name, pts, t["building"], wid, floors=floors, custom=custom)
        elif wid == 338125047:  # relation 4781641, split at the walkable causeway
            area("water", "小西湖 · 西池", pts[:4] + [[-334.0,-163], [-326.7,-65], [-333,-59]] + pts[-2:], "pond", -wid)
            # Interpolate the two banks beneath the Peace Island footbridge.
            island = []
            for point in pts[5:-2]:
                island.append(point)
                if point == [-42.1,-212.9]:
                    island.extend([[-35.5,-210],[-37.6,-201.4]])
                elif point == [-3,-203.1]:
                    island.extend([[-33.3,-200.4],[-31.2,-209]])
            area("water", "华家池", [[-329.4,-169]] + island + [[-321.2,-70]], "pond", wid)
        elif wid in [338125060, 338125061] or t.get("natural") == "water" or t.get("leisure") == "swimming_pool":
            # A small retreat of the pond edge keeps the stadium and running lanes dry.
            if wid == 338125060:
                pts = [[x, min(z, 36) if x < 5 else z] for x,z in pts]
            area("water", name, pts, "pond", wid)
        elif wid in [338149654, 338125071, 516169258]:
            area("green", name or ("试验田" if wid == 338125071 else ""), pts, "grass", wid)
        elif wid == 338149668:
            area("parking", "东南广场", pts, "square", wid)

    # Connect lakeside paths, garden and minor residential lanes missing in the extract.
    for pts in [
        [[-382,-174],[-375,-198],[-375,-232],[-386,-254],[-349,-262],[-328,-251]],
        [[-324,-204],[-290,-221],[-252,-246],[-219,-274],[-189,-291]],
        [[-252,-246],[-286,-272],[-290,-307],[-256,-319],[-216,-327]],
        [[-26,-248],[-26,-231],[-32,-215],[-36,-199],[-52,-189]],
        [[-319,-49],[-303,-67],[-278,-70],[-257,-78],[-229,-90],[-209,-92],[-178,-80],
         [-137,-65],[-109,-40],[-84,-25],[-72,-21],[-38,-39],[-14,-62],[27,-72],[79,-98]],
        [[-234,-21],[-221,-62],[-229,-90]],
        [[-86,-12],[-84,-25]], [[145,-138],[94,-123],[81,-123]],
        [[167,-67],[169,39],[195,39]], [[228,-68],[231,26],[227,66]],
        [[165,14],[231,14],[310,12]], [[50,-250],[83,-246],[95,-239]],
    ]:
        road(pts, "walk", 3.1)
    for pts in [
        [[-295,280],[-342,284],[-342,365],[-295,360]],
        [[-206,282],[-127,280],[-124,366],[-203,365]],
        [[-242,-46],[-259,-28],[-257,41],[-252,121],[-235,214]],
        [[-257,41],[-320,43]], [[-252,121],[-320,124]],
        [[-147,204],[-153,112],[-97,107]],
        [[310,41],[313,117],[315,215]],
        [[390,-260],[390,-336],[243,-338],[231,-258]],
        [[305,-262],[306,-392]], [[145,290],[149,226]],
    ]:
        road(pts, "local", 5.6)

    # Infill massing estimated from the campus bird's-eye map. Negative IDs are local.
    def block(x, z, w, d, angle=.025, floors=5, name=""):
        area("buildings", name, panel(x,z,w,d,angle), "university", estimated=True, floors=floors)

    for x, z, w, d, angle in [
        (-157,-388,43,13,.36), (72,-420,66,16,-.08), (143,-382,48,14,-.32),
        (211,-356,56,16,-.22), (268,-383,55,18,.04), (266,-312,48,16,.04),
        (345,-367,60,16,.03), (349,-302,51,14,.03), (170,-312,44,17,-.39),
        (264,-111,60,15,.02), (268,-88,54,14,.02), (181,-90,13,38,.02),
        (112,-116,36,13,.05), (115,-147,40,15,.02), (124,-91,34,11,.05),
        (274,110,48,15,.03), (278,137,50,16,.03),
    ]:
        block(x,z,w,d,angle,3)
    for z in [-50,-20,10,40,70,100,130,160,190]:
        block(365,z,73,14)
    for z in [60,90,148,176]:
        block(-286,z,41,13,.04,3)
    for z in [78,105,137,166]:
        for x in [-225,-185]:
            block(x,z,20,12,.04,2)
    for z in [291,317,344]:
        block(-368,z,33,13)
        if z != 291:
            block(-253,z,56,13)
        block(-163,z+6,48,12)
        block(-45,z-23,62,12,.04,4)
    for z in [242,265,294]:
        block(278,z,48,12)
    for z in [380,406,433]:
        block(121,z,28,13)
        block(182,z,41,14)
    for z in [486,515,544]:
        block(104,z,48,14)
    block(122,254,36,17,.02,3,"校区医院")

    # The shared sports atlas has eight court slots in addition to the field.
    area("sports", "田径场", panel(-37,128,96,178,.04), "soccer", 338125070)
    for x in [32, 67]:
        for z in [100, 121, 142]:
            area("sports", "篮球场", panel(x,z,31,17,.02), "basketball")
    area("sports", "排球场", panel(51,166,23,12,.02), "volleyball")
    area("sports", "网球场", panel(53,198,34,17,.02), "tennis")
    area("parking", "西门停车带", panel(-373,-170,45,3,.314), "parking")
    return data


if __name__ == "__main__":
    source = sys.argv[1] if len(sys.argv)>1 else urlopen(Request(URL, headers={"User-Agent": "CampusViewer/1.0"}), timeout=35)
    data = export(ET.parse(source).getroot())
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",",":")) + "\n", encoding="utf-8")
    print({k: len(v) for k,v in data.items() if isinstance(v,list)})
