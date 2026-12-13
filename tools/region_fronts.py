"""Match OSM business points to surveyed street fronts. Keep ambiguous points searchable."""

from pathlib import Path
import gzip, json, math
import numpy as np
import shapely as shp
from shapely.geometry import Point, LineString

folder = Path("public/region")
assets = Path("public/assets")
catalog = json.loads(Path(".work/region/shops.json").read_text(encoding="utf8"))
solids, facades = json.loads((assets / "city.json").read_text())
# Street numbers and the positions of the individual shop windows on the hand-built blocks.
# No commercial name or inferred tenant is stored here.
curated = {
    111: 7770943916,
    769: 602156750,
    740: 8114246256,
    24: 1477602997,
    375: 382382208,
    478: 1675844186,
    646: 2316351754,
    50: 1406302261,
    678: 8074725931,
    26: 1477601116,
    673: 1675814655,
    319: 8074725930,
    602: 2316351767,
    638: 292613626,
    373: 8875653581,
    571: 1675814637,
    58: 1675799604,
    203: 1675799586,
    215: 1675799602,
    95: 5401214355,
    214: 1675799579,
    660: 3870656339,
    527: 3896672842,
    454: 12511088253,
    716: 3733089727,
    473: 1675849856,
    187: 1675844179,
    447: 1675814658,
    545: 1676368901,
    355: 4197434990,
    664: 1675814608,
    100: 11897307487,
    729: 1676354234,
    390: 3927147320,
    255: 13183659585,
    96: 1675765998,
    460: 7471782489,
}
by_id = {"n" + str(node): building for building, node in curated.items()}
manual = {
    95: [-19.17, -28.88, -21.99, -26.86],
    571: [-19.31, -35.81, -14.1, -28.68],
    527: [-0.1, 19.5, -2.3, 11.1],
}
# The OSM shop point and the entrance can be on different sides of a large parcel.
surface = (
    np.frombuffer(gzip.decompress((folder / "surface.bin").read_bytes()), "u1")
    .reshape(2816, 3840, 2, 2)
    .transpose(0, 2, 1, 3)
    .reshape(5632, 7680)
)


def path(x, z):
    return 133 <= int(surface[math.floor(z + 2816), math.floor(x + 2048)]) <= 136


segments = []
blocks = []
for b, x, z, u, v, *_ in facades:
    if b not in manual:
        segments.append((b, x, z, u, v))
for b, e in manual.items():
    segments.append((b, *e))


def polygon(b, edges):
    lines = [[(x, z), (u, v)] for x, z, u, v in edges]
    for poly in shp.get_parts(shp.polygonize([LineString(line) for line in lines])):
        if poly.area > 5:
            blocks.append((b, poly))


for b, edges, _ in solids:
    polygon(b, edges)
raw = np.frombuffer(gzip.decompress((folder / "buildings.bin").read_bytes()), "<i2")
i = 0
n = 0
while i < len(raw):
    tx, tz, total = map(int, raw[i : i + 3])
    i += 3
    for j in range(total):
        tri, count = map(int, raw[i : i + 2])
        i += 2 + tri * 10
        edges = (
            raw[i : i + 4 * count].reshape(-1, 4) * 0.02 + [256 * tx, 256 * tz] * 2
        ).tolist()
        i += 4 * count
        b = "r" + str(n)
        n += 1
        polygon(b, edges)
        segments.extend((b, *e) for e in edges)
tree = shp.STRtree([p for b, p in blocks])
fronts = {}
for b, x, z, u, v in segments:
    if math.hypot(x - u, z - v) > 3.35 or b == 527:
        fronts.setdefault(b, []).append([x, z, u, v])
matches = []
for row in catalog["shops"]:
    x, z = row["x"], row["z"]
    p = Point(x, z)
    manual_id = by_id.get(row["id"])
    if manual_id is not None:
        b = manual_id
        row["building"] = b
    else:
        hits = {blocks[k][0] for k in tree.query(p, predicate="within")}
        if len(hits) != 1:
            continue
        b = hits.pop()
        if b in curated or b in (
            143,
            145,
            201,
            268,
            501,
            709,
            490,
            394,
            747,
            591,
            198,
            632,
            561,
            293,
            531,
        ):
            continue
    scores = []
    for edge in fronts.get(b, []):
        a, d, u, v = edge
        w = math.hypot(u - a, v - d)
        nx, nz = (d - v) / w, (u - a) / w
        cx, cz = (a + u) / 2, (d + v) / 2
        if b in (58, 638, 375, 769, 740) and (
            abs(nz) > 0.76 or (b == 58 and nx < 0) or (b != 58 and nx > 0)
        ):
            continue
        if b == 660 and nx > -0.75:
            continue
        if b == 214 and not (nx > 0.76 and v < d and a > -8):
            continue
        dist = LineString([(a, d), (u, v)]).distance(p)
        if not manual_id and (dist > 9 or math.hypot(cx - x, cz - z) > 12):
            continue
        paths = [r for r in (5, 4, 6, 3, 7, 2, 8, 9) if path(cx + nx * r, cz + nz * r)]
        if not paths and not manual_id:
            continue
        r = paths[0] if paths else 4
        if b == 96:
            r = 6
        score = (
            dist
            + 0.38 * math.hypot(cx - x, cz - z)
            + (0.15 * abs(r - 5) if paths else 14)
        )
        scores.append(
            (
                score,
                edge,
                [
                    round(cx + nx * r, 2),
                    round(cz + nz * r, 2),
                    round(math.atan2(-nx, nz), 4),
                ],
            )
        )
    scores.sort()
    if not scores:
        continue
    if manual_id is None and len(scores) > 1 and scores[1][0] - scores[0][0] < 1.6:
        continue
    score, edge, view = scores[0]
    matches.append((score, row["id"], row, edge, view, b))
used = set()
for _, _, row, edge, view, b in sorted(matches):
    key = "|".join(str(math.floor(t * 50 + 0.5)) for t in edge)
    if key in used:
        continue
    used.add(key)
    row.update(front=key, view=view)
catalog.update(
    source="© OpenStreetMap contributors",
    license="https://www.openstreetmap.org/copyright",
)
(assets / "businesses.json").write_text(
    json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
)
print(len(used), "matched facades,", len(catalog["shops"]), "POIs")
