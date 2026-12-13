import json

from lxml import etree as e
from pyproj import Transformer

transform = Transformer.from_crs(4326, 2056, always_xy=True).transform
root = e.parse(".work/osm.xml")
pos = {}
objects = []


def props(el):
    return {t.get("k"): t.get("v") for t in el.findall("tag")}


for n in root.iter("node"):
    x, z = transform(float(n.get("lon")), float(n.get("lat")))
    p = [round(x - 2645746, 2), round(1249190 - z, 2)]
    pos[n.get("id")] = p
    t = props(n)
    if (
        -205 < p[0] < 105
        and -200 < p[1] < 100
        and (
            t.get("amenity") in ("fountain", "drinking_water", "bench")
            or t.get("natural") == "tree"
            or t.get("highway") == "street_lamp"
        )
    ):
        objects.append([t.get("amenity") or t.get("natural") or t.get("highway"), p])
streets = []
for w in root.iter("way"):
    t = props(w)
    if "highway" not in t:
        continue
    pts = [pos[n.get("ref")] for n in w.findall("nd")]
    if not any(-205 < x < 105 and -200 < z < 100 for x, z in pts):
        continue
    name = t.get("name", "")
    streets.append([name, t["highway"], t.get("surface", ""), pts])
json.dump([objects, streets], open(".work/roads.json", "w"), ensure_ascii=True)
