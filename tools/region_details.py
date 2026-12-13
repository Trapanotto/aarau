"""OSM street furniture and road-aligned Swiss pedestrian crossings."""

import json, gzip, math, osmium, shapely
from pathlib import Path
from collections import Counter
from pyproj import Transformer
from shapely.geometry import LineString, Point

folder = Path(".work/region")
limit = shapely.from_geojson((folder / "boundary.json").read_text())
shapely.prepare(limit)
lv = Transformer.from_crs(4326, 2056, always_xy=True).transform
roads = json.loads((folder / "streets.json").read_text(encoding="utf8"))[2]
width = dict(
    residential=5.3,
    service=3.4,
    primary=8.4,
    secondary=7.4,
    tertiary=6.8,
    unclassified=5.4,
    living_street=4.9,
)
segments = [
    (LineString([a, b]), width[t])
    for t, n, bridge, s, pts in roads
    if t in width
    for a, b in zip(pts, pts[1:])
    if a != b
]
index = shapely.STRtree([s for s, w in segments])
points = []
for node in osmium.FileProcessor(str(folder / "aargau.pbf"), osmium.osm.NODE):
    if not (8.008 < node.lon < 8.132 and 47.358 < node.lat < 47.425):
        continue
    tags = node.tags
    t = (
        tags.get("amenity")
        or tags.get("highway")
        or tags.get("barrier")
        or tags.get("emergency")
    )
    if t not in (
        "waste_basket",
        "post_box",
        "bus_stop",
        "bicycle_parking",
        "traffic_signals",
        "bollard",
        "fire_hydrant",
        "crossing",
        "parking_meter",
    ):
        continue
    if t == "crossing" and (
        tags.get("crossing") in ("unmarked", "no", "informal")
        or tags.get("crossing:markings") == "no"
    ):
        continue
    if tags.get("level", "0") != "0" or tags.get("indoor") == "yes":
        continue
    e, n = lv(node.lon, node.lat)
    if not limit.covers(Point(e, n)):
        continue
    x, z = round(e - 2645746, 2), round(1249190 - n, 2)
    if (
        abs(0.926 * (x - 516.7) - 0.3775 * (z - 34.6)) < 103
        and -51 < 0.3775 * (x - 516.7) + 0.926 * (z - 34.6) < 80
    ):
        continue
    p = Point(x, z)
    seg, w = segments[index.nearest(p)]
    (a, b), (c, d) = seg.coords
    angle = math.atan2(d - b, c - a)
    if t == "crossing" and (seg.distance(p) > 1.8 or w < 4):
        continue
    if t == "traffic_signals" and seg.distance(p) < 1:
        x = round(x - math.sin(angle) * (w / 2 + 0.48), 2)
        z = round(z + math.cos(angle) * (w / 2 + 0.48), 2)
    if (x - a) * (d - b) > (z - b) * (c - a):
        angle += math.pi
    points.append(
        [t, x, z, round(angle, 4), w, tags.get("name", "") if t == "bus_stop" else ""]
    )
print(Counter(q[0] for q in points))
Path("public/region/details.bin").write_bytes(
    gzip.compress(
        json.dumps(points, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0
    )
)
