"""Collect local OSM road lines, land use and trees in the Aarau reference frame."""

import json
import osmium
import requests
from pyproj import Transformer
from pathlib import Path

folder = Path(".work/region")
folder.mkdir(parents=True, exist_ok=True)
pbf = folder / "aargau.pbf"
if not pbf.exists():
    r = requests.get(
        "https://download.openstreetmap.fr/extracts/europe/switzerland/aargau-latest.osm.pbf",
        timeout=100,
    )
    r.raise_for_status()
    pbf.write_bytes(r.content)
lv = Transformer.from_crs(4326, 2056, always_xy=True).transform


def pos(x, y):
    e, n = lv(x, y)
    return [round(e - 2645746, 2), round(1249190 - n, 2)]


def inside(x, y):
    return 8.009 < x < 8.132 and 47.358 < y < 47.425


roads = []
points = []
areas = []
for obj in osmium.FileProcessor(str(pbf)).with_locations():
    tags = obj.tags
    if obj.is_node():
        x, y = obj.lon, obj.lat
        if inside(x, y):
            typ = tags.get("natural") or tags.get("amenity") or tags.get("highway")
            if typ in ("tree", "fountain", "drinking_water", "street_lamp", "bench"):
                points.append([typ, *pos(x, y)])
    elif obj.is_way() and len(obj.nodes) > 1:
        road = tags.get("highway")
        line = "rail" if tags.get("railway") == "rail" else tags.get("waterway")
        area = tags.get("natural") or tags.get("landuse") or tags.get("leisure")
        if not (
            road
            or line
            or area
            in (
                "wood",
                "water",
                "forest",
                "grass",
                "meadow",
                "park",
                "pitch",
                "riverbank",
                "basin",
                "garden",
                "farmland",
            )
        ):
            continue
        if not any(n.location.valid() and inside(n.lon, n.lat) for n in obj.nodes):
            continue
        pts = [pos(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
        if len(pts) < 2:
            continue
        if area and pts[0] == pts[-1] and len(pts) > 3:
            areas.append([area, pts])
        if (road or line) and tags.get("tunnel", "no") == "no":
            roads.append(
                [
                    road or line,
                    tags.get("name", ""),
                    tags.get("bridge", "no") != "no",
                    tags.get("surface", ""),
                    pts,
                ]
            )
print(len(points), len(areas), len(roads))
(folder / "streets.json").write_text(
    json.dumps([points, areas, roads], ensure_ascii=False), encoding="utf8"
)
