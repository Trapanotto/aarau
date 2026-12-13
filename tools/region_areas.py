"""Assemble mapped multipolygons such as the Aare river banks."""

from pathlib import Path
import osmium, shapely
from pyproj import Transformer
from shapely.geometry import box

folder = Path(".work/region")
factory = osmium.geom.WKBFactory()
lv = Transformer.from_crs(4326, 2056, always_xy=True)
extent = box(8.01, 47.35, 8.129, 47.425)
areas = []
for obj in (
    osmium.FileProcessor(str(folder / "aargau.pbf"))
    .with_locations()
    .with_areas()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
):
    kind = obj.tags.get("natural", "") or obj.tags.get("landuse", "")
    if kind not in ("wood", "forest", "water", "basin"):
        continue
    try:
        a = shapely.from_wkb(factory.create_multipolygon(obj))
        if not a.intersects(extent):
            continue
        a = shapely.transform(a.intersection(extent), lv.transform, interleaved=False)
        if a.area > 2500:
            areas.append((kind, a))
    except (RuntimeError, shapely.errors.GEOSException):
        continue
print(len(areas), sum(a.area for k, a in areas if k == "water"))
with (folder / "areas.txt").open("w") as file:
    for k, area in areas:
        file.write(k + " " + area.wkb_hex + "\n")
