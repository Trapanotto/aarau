"""Extract names and locations of ground-level shops from the Aargau OSM PBF."""

import json, osmium, shapely
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import Point, Polygon

folder = Path(".work/region")
file = folder / "aargau.pbf"
limit = shapely.from_geojson((folder / "boundary.json").read_text())
shapely.prepare(limit)
lv = Transformer.from_crs(4326, 2056, always_xy=True).transform
stamp = osmium.io.Reader(str(file)).header().get("osmosis_replication_timestamp")
print("source", stamp, flush=True)
shops = []
for item in osmium.FileProcessor(str(file)).with_locations():
    t = item.tags
    if not item.is_node() and not item.is_way():
        continue
    name = t.get("name")
    if not name or t.get("level") not in (None, "0", "0;1", "-1;0", "0;1;2"):
        continue
    shop = t.get("shop") or t.get("craft")
    if not shop and t.get("amenity") in (
        "fast_food",
        "ice_cream",
        "bank",
        "bar",
        "pub",
        "cafe",
        "restaurant",
        "pharmacy",
        "food_court",
    ):
        shop = t["amenity"]
    if not shop or shop in ("vacant", "no", "closed", "disused", "empty", "abandoned"):
        continue
    if item.is_node():
        e, n = lv(item.lon, item.lat)
        code = "n"
    else:
        points = [lv(p.lon, p.lat) for p in item.nodes if p.location.valid()]
        if len(points) < 3:
            continue
        center = Polygon(points).representative_point()
        e, n = center.x, center.y
        code = "w"
    if not limit.covers(Point(e, n)):
        continue
    shopInfo = dict(
        id=code + str(item.id),
        name=name,
        type=shop,
        x=round(e - 2645746, 2),
        z=round(1249190 - n, 2),
        street=t.get("addr:street", ""),
        no=t.get("addr:housenumber", ""),
    )
    shops.append(shopInfo)
shops.sort(key=lambda s: s["z"])
print("businesses", len(shops))
(folder / "shops.json").write_text(
    json.dumps(dict(stamp=stamp, shops=shops), ensure_ascii=False), encoding="utf8"
)
