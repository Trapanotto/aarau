"""Fit missing OSM footprints, addresses and garden boundaries to the Aarau survey."""

import gzip
import itertools
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

import mapbox_earcut
import numpy as np
import osmium
import shapely as shp
from pyproj import Transformer
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon

work = Path(".work/region")
output = Path("public/region")
limit = affinity.scale(
    affinity.translate(
        shp.from_geojson((work / "boundary.json").read_text()), -2645746, -1249190
    ),
    1,
    -1,
    origin=(0, 0),
)
limit = shp.force_2d(limit)
shp.prepare(limit)
project = Transformer.from_crs(4326, 2056, always_xy=True).transform


def local(loc):
    x, y = project(loc.lon, loc.lat)
    return [round(x - 2645746, 2), round(1249190 - y, 2)]


def in_area(n):
    return 8.009 < n.lon < 8.132 and 47.358 < n.lat < 47.425


def read_osm():
    houses, lines, addresses = [], [], {}
    for item in osmium.FileProcessor(str(work / "aargau.pbf")).with_locations():
        t = item.tags
        if not len(t):
            continue
        addr = t.get("addr:street")
        num = t.get("addr:housenumber")
        if item.is_node():
            if addr and num and in_area(item):
                pos = local(item)
                if limit.covers(Point(pos)):
                    addresses[addr, num] = pos
            continue
        if not item.is_way() or len(item.nodes) < 2:
            continue
        kind = t.get("building")
        wall = t.get("barrier")
        if t.get("natural") == "tree_row":
            wall = "tree_row"
        if wall not in ("hedge", "wall", "fence", "retaining_wall", "tree_row"):
            wall = None
        if not (wall or kind or (addr and num)):
            continue
        start = item.nodes[0]
        if not start.location.valid() or not in_area(start):
            continue
        pts = [local(n) for n in item.nodes if n.location.valid()]
        if len(pts) < 2 or not limit.intersects(LineString(pts)):
            continue
        if wall and t.get("indoor") != "yes":
            lines.append([wall, t.get("height"), pts])
        if not item.is_closed() or len(pts) < 4:
            continue
        poly = Polygon(pts).buffer(0)
        if poly.is_empty:
            continue
        if addr and num:
            q = poly.representative_point()
            if limit.covers(q):
                addresses.setdefault((addr, num), [round(q.x, 2), round(q.y, 2)])
        if kind and limit.covers(poly.representative_point()):
            tags = {
                k: t.get(k)
                for k in (
                    "building",
                    "roof:shape",
                    "height",
                    "building:levels",
                    "layer",
                    "location",
                    "building:material",
                    "amenity",
                    "shop",
                    "min_height",
                    "building:min_level",
                    "building:colour",
                )
                if t.get(k)
            }
            houses.append([item.id, tags, pts])
    return houses, lines, [[a, n, *p] for (a, n), p in sorted(addresses.items())]


cache = work / "urban-osm.json"
if not cache.exists() or cache.stat().st_mtime < (work / "aargau.pbf").stat().st_mtime:
    cache.write_text(json.dumps(read_osm(), ensure_ascii=False), encoding="utf8")
houses, lines, addresses = json.loads(cache.read_text(encoding="utf8"))
print(
    len(houses),
    len(addresses),
    Counter(t for t, h, p in lines),
    Counter(t["building"] for _, t, p in houses).most_common(30),
)


def measured():
    def outline(edges):
        ring = shp.polygonize([LineString([(x, z), (u, v)]) for x, z, u, v in edges])
        return shp.union_all(shp.buffer(shp.get_parts(ring), 0))

    city = json.loads(Path("public/assets/city.json").read_text())[0]
    for _, edges, _ in city:
        yield -1, outline(edges)
    raw = np.frombuffer(gzip.decompress((output / "buildings.bin").read_bytes()), "<i2")
    i = 0
    number = 0
    while i < len(raw):
        tx, tz, total = map(int, raw[i : i + 3])
        i += 3
        for _ in range(total):
            triangles, count = map(int, raw[i : i + 2])
            i += 2 + triangles * 10
            edges = (
                raw[i : i + 4 * count].reshape((-1, 4)) * 0.02
                + [256 * tx, 256 * tz] * 2
            )
            i += 4 * count
            yield number, outline(edges)
            number += 1


numbers, polys = zip(*measured())
index = shp.STRtree(polys)
styles = {}


def group(t):
    k = t["building"]
    if k in (
        "garage",
        "garages",
        "shed",
        "allotment_house",
        "farm_auxiliary",
        "carport",
        "service",
        "greenhouse",
        "barn",
        "hut",
    ):
        return "outbuilding"
    if k in (
        "school",
        "kindergarten",
        "university",
        "hospital",
        "civic",
        "college",
        "office",
        "hotel",
        "public",
    ):
        return "public"
    if k in (
        "warehouse",
        "industrial",
        "storage_tank",
        "hangar",
        "supermarket",
        "sports_centre",
    ):
        return "hall"
    if k in ("commercial", "retail", "kiosk"):
        return "business"
    if k in ("apartments", "residential", "dormitory", "terrace"):
        return "flats"
    if k in ("detached", "house", "semidetached_house", "bungalow"):
        return "house"
    return ""


missing = []
for wid, t, pts in houses:
    if (
        wid in (400224819, 400224820)
        or t["building"]
        in (
            "roof",
            "construction",
            "ruins",
            "no",
            "demolished",
            "tent",
            "bridge",
            "carport",
            "underground_parking",
            "canopy",
        )
        or t.get("location") == "underground"
        or t.get("layer", "0").startswith("-")
        or "min_height" in t
        or "building:min_level" in t
    ):
        continue
    p = Polygon(pts).buffer(0)
    if p.geom_type != "Polygon" or p.area < 8 or not p.is_valid:
        continue
    hits = index.query(p, predicate="intersects")
    area = sum(polys[k].intersection(p).area for k in hits)
    if area < 0.12 * p.area:
        missing.append((wid, t, p, area / p.area))
    label = group(t)
    if label:
        for k in hits:
            n = numbers[k]
            if n < 0:
                continue
            part = p.intersection(polys[k]).area / max(1, polys[k].area)
            if part > max(0.52, styles.get(n, (0, ""))[0]):
                styles[n] = (part, label)
print("matched", Counter(value[1] for value in styles.values()))
print("missing", len(missing), Counter(t["building"] for _, t, _, _ in missing))


# Add a second, independently packed series. Retain all existing survey IDs,
# and leave room for the separately modelled station, gate and Rain.


def raw(name, dtype):
    return np.frombuffer(
        gzip.decompress((output / (name + ".bin")).read_bytes()), dtype
    )


height = raw("relief", "<i2").reshape(2816, 3840).cumsum(axis=1, dtype=np.int32) * 0.1


def alt(x, z):
    return height[math.floor((z + 2816) * 0.5), math.floor((x + 2048) * 0.5)]


def numeric(v, default):
    try:
        n = float(str(v).lower().replace("m", "").strip())
        if 0 < n <= 100:
            return n
    except ValueError:
        pass
    return default


def reserved(x, z):
    return (
        (
            abs(0.926 * (x - 516.7) - 0.3775 * (z - 34.6)) < 104
            and -57 < 0.3775 * (x - 516.7) + 0.926 * (z - 34.6) < 83
        )
        or (-45 < x < -15 and 97 < z < 124)
        or (-30 < x < 21 and -40 < z < 35)
    )


def patch(poly, t, style):
    poly = shp.orient_polygons(poly, exterior_cw=True)
    xy = np.array(poly.exterior.coords)
    # Along the long axis of the minimum bounding rectangle for a gable.
    corners = np.array(poly.minimum_rotated_rectangle.exterior.coords)
    delta = np.diff(corners, axis=0)
    lengths = np.linalg.norm(delta, axis=1)
    ux, uz = delta[lengths.argmax()] / lengths.max()
    cx, cz = corners[:4].mean(axis=0)
    width = lengths.min()
    flat = t.get("roof:shape") in ("flat", "skillion", "round") or style in (
        "hall",
        "public",
        "business",
        "outbuilding",
    )
    rise = 0 if flat else min(width * 0.274, 3.72)
    base = np.median([alt(x, z) for x, z in xy])
    levels = numeric(
        t.get("building:levels"),
        {"public": 3, "business": 3, "house": 2, "flats": 3}.get(
            style, 1 if poly.area < 95 else 2
        ),
    )
    wall = base + max(
        2.3,
        numeric(
            t.get("height"),
            (
                6.1
                if style == "hall"
                else 2.64
                if style == "outbuilding"
                else 3.03 * levels
            )
            + rise,
        )
        - rise,
    )
    low = min(alt(x, z) for x, z in xy) - 1.25

    def crest(x, z):
        return wall + rise * max(0, 1 - 2 * abs((z - cz) * ux - (x - cx) * uz) / width)

    def peak(v):
        x, z = v
        return [x, crest(x, z), z]

    parts = [poly]
    if rise:
        from shapely.ops import split

        parts = split(
            poly,
            LineString(
                [(cx - ux * 500, cz - uz * 500), (cx + ux * 500, cz + uz * 500)]
            ),
        ).geoms
    tri = []
    edges = []
    for part in parts:
        for ring in [part.exterior, *part.interiors]:
            points = list(ring.coords)
            for a, b in itertools.pairwise(points):
                line = LineString([a, b])
                if line.length < 0.05 or poly.boundary.distance(line.centroid) > 0.02:
                    continue
                l, r = peak(a), peak(b)
                p, q = [a[0], low, a[1]], [b[0], low, b[1]]
                tri.extend([(0, p, q, r), (0, p, r, l)])
        rings = [part.exterior, *part.interiors]
        locs = np.concatenate([np.array(r.coords)[:-1] for r in rings])
        ids = mapbox_earcut.triangulate_float64(
            locs, np.cumsum([len(r.coords) - 1 for r in rings], dtype="uint32")
        )
        for triple in ids.reshape(-1, 3):
            tri.append((1, *[peak(locs[i]) for i in triple]))
    for ring in [poly.exterior, *poly.interiors]:
        coords = list(ring.coords)
        edges.extend([*a, *b] for a, b in itertools.pairwise(coords))
    tx, tz = math.floor(cx / 256), math.floor(cz / 256)
    result = [tx, tz, 1, len(tri), len(edges)]
    for tag, *xyz in tri:
        row = np.rint((np.array(xyz) - [tx * 256, 0, tz * 256]) * 50).astype(int)
        result.extend([tag, *row.ravel().tolist()])
    result.extend(
        np.rint((np.array(edges) - [tx * 256, tz * 256] * 2) * 50)
        .astype(int)
        .ravel()
        .tolist()
    )
    return result


def exclusions():
    # Use roofs to veto apparent omissions when a surveyed ground ring is open.
    models = raw("buildings", "<i2")
    i = 0
    while i < len(models):
        tx, tz, total = map(int, models[i : i + 3])
        i += 3
        for _ in range(total):
            n, e = map(int, models[i : i + 2])
            t = models[i + 2 : i + 2 + 10 * n].reshape(-1, 10)
            i += 2 + n * 10 + e * 4
            pts = t[t[:, 0] == 1, 1:].reshape(-1, 3)[:, [0, 2]] * 0.02 + [
                tx * 256,
                tz * 256,
            ]
            if len(pts):
                yield shp.MultiPoint(pts).convex_hull


roof_index = shp.STRtree(list(exclusions()))
survey_count = max(numbers) + 1
patches = []
packed = []
added = []
roads = json.loads((work / "streets.json").read_text(encoding="utf8"))[2]
widths = {
    "residential": 5.3,
    "service": 3.4,
    "primary": 8.4,
    "secondary": 7.4,
    "tertiary": 6.8,
    "unclassified": 5.4,
    "living_street": 4.9,
}
streets = [
    (LineString(pts), widths[t], t)
    for t, _, bridge, _, pts in roads
    if t in widths and not bridge and len(pts) > 1
]
street_index = shp.STRtree([l for l, w, t in streets])
for wid, t, p, _ in sorted(missing, key=lambda q: -q[2].area):
    x, z = p.centroid.coords[0]
    if reserved(x, z) or p.area < 11:
        continue
    if not limit.covers(p.representative_point()):
        continue
    if roof_index.query(p.buffer(-0.42), predicate="intersects").size:
        covered = sum(
            p.intersection(roof_index.geometries[k]).area for k in roof_index.query(p)
        )
        if covered > p.area * 0.23:
            continue
    if any(
        streets[k][2] != "service"
        for k in street_index.query(p.buffer(-0.5), predicate="intersects")
    ):
        continue
    if any(q.intersects(p) and q.intersection(p).area > p.area * 0.1 for q in patches):
        continue
    for k in index.query(p, predicate="intersects"):
        p = p.difference(polys[k].buffer(0.025))
    p = max(shp.get_parts(p), key=lambda q: q.area, default=None)
    if p is None or p.geom_type != "Polygon" or p.area < 10:
        continue
    p = p.simplify(0.16)
    style = group(t) or ("house" if p.area > 73 else "outbuilding")
    blob = patch(p, t, style)
    if not blob[3] or max(blob) > 32767 or min(blob) < -32768:
        continue
    styles[survey_count + len(added)] = (1, style)
    packed.extend(blob)
    patches.append(p)
    added.append(wid)
print("added", len(added), round(sum(p.area for p in patches)), added[:15], flush=True)


# Build the kerbs from the same widths as region_ground. Union before
# extracting outlines so that a kerb never runs across a junction.
street_areas = [
    line.buffer(width / 2, quad_segs=3)
    for line, width, _ in streets
    if limit.intersects(line)
]
pavement = shp.union_all(street_areas, grid_size=0.03)
driveways = shp.union_all(
    [
        line.buffer(2.02, quad_segs=2)
        for line, _, kind in streets
        if kind == "service" and limit.intersects(line)
    ],
    grid_size=0.03,
)
kerbs = shp.intersection(pavement.boundary, limit).difference(driveways).simplify(0.135)
furniture = []
lengths = Counter()


def save_lines(kind, geometry, h):
    for section in shp.get_parts(geometry):
        if (
            section.geom_type not in ("LineString", "LinearRing")
            or section.length < 0.5
        ):
            continue
        coords = [[round(x, 2), round(z, 2)] for x, z in section.coords]
        furniture.append([kind, h, coords])
        lengths[kind] += round(section.length, 2)


save_lines("kerb", kerbs, 0.105)
defaults = {
    "hedge": 1.39,
    "wall": 0.87,
    "retaining_wall": 0.72,
    "tree_row": 6,
    "fence": 1.12,
}
for kind, h, pts in lines:
    length = round(min(3.25, numeric(h, defaults[kind])), 2)
    save_lines(kind, LineString(pts).intersection(limit).simplify(0.11), length)
print("line metres", lengths)
surface = (
    raw("surface", "u1")
    .reshape(2816, 3840, 2, 2)
    .transpose(0, 2, 1, 3)
    .reshape(5632, 7680)
)
addresses = [
    a
    for a in addresses
    if surface[math.floor(a[3] + 2816), math.floor(a[2] + 2048)] >= 128
]
# A building centroid is a look-at point, not a suitable place to stand.
# Prefer the nearest segment with the correct street name over a backyard path.
named = defaultdict(list)
for typ, name, bridge, _, points in roads:
    if (
        name
        and not bridge
        and (typ in widths or typ in ("pedestrian", "path", "footway", "cycleway"))
    ):
        named[name.casefold()].append(LineString(points))
trees = {name: shp.STRtree(items) for name, items in named.items()}
mapped = 0
for row in addresses:
    street, _, x, z = row
    tree = trees.get(street.casefold())
    if tree is None:
        continue
    centre = Point(x, z)
    line = tree.geometries[tree.nearest(centre)]
    view = line.interpolate(line.project(centre))
    if view.distance(centre) > 36 or view.distance(centre) < 2:
        continue
    if surface[math.floor(view.y + 2816), math.floor(view.x + 2048)] not in (
        133,
        134,
        135,
        136,
    ):
        continue
    row.extend([round(view.x, 2), round(view.y, 2)])
    mapped += 1
print("matched to street", mapped)
print("addresses", len(addresses), len({a[0] for a in addresses}))
print("classes added", Counter(styles[survey_count + i][1] for i in range(len(added))))
info = {
    "addresses": addresses,
    "surveyCount": survey_count,
    "osmIds": added,
    "models": packed,
    "styles": {n: label for n, (_, label) in styles.items()},
    "lines": furniture,
}
payload = json.dumps(info, separators=(",", ":"), ensure_ascii=False).encode()
(output / "urban.bin").write_bytes(gzip.compress(payload, compresslevel=8, mtime=0))
