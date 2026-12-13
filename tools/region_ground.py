"""Build a continuous SwissIMAGE and swissALTI3D mosaic and classify roads and river banks."""

import gzip, json
from pathlib import Path
import numpy as np, rasterio, shapely
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import gaussian_filter, binary_closing, binary_opening
from shapely.geometry import LineString, Polygon
from shapely import affinity

folder = Path(".work/region")
target = Path("public/region")
target.mkdir(exist_ok=True)


def save(name, data):
    payload = gzip.compress(data, compresslevel=6, mtime=0)
    (target / (name + ".bin")).write_bytes(payload)
    print(name, len(payload), flush=True)


e0 = 2645746 - 2048
n0 = 1249190 + 2816
height = np.zeros((2816, 3840), dtype=np.float32)
rgb = np.full((2816, 3840, 3), [75, 95, 65], dtype="uint8")
for path in sorted(folder.glob("dtm*.tif")):
    with rasterio.open(path) as img:
        x = int(img.bounds.left - e0) // 2
        z = int(n0 - img.bounds.top) // 2
        a, b = max(0, x), max(0, z)
        u, v = min(3840, x + 500), min(2816, z + 500)
        if a >= u or b >= v:
            continue
        sl = np.s_[b - z : v - z, a - x : u - x]
        height[b:v, a:u] = img.read(1)[sl] - 384
        with rasterio.open(str(path).replace("dtm", "aerial")) as photo:
            rgb[b:v, a:u] = photo.read().transpose(1, 2, 0)[sl]
with rasterio.open(
    target / "aerial.jpg",
    "w",
    driver="JPEG",
    width=3840,
    height=2816,
    count=3,
    dtype="uint8",
    quality=86,
) as photo:
    photo.write(rgb.transpose(2, 0, 1))


def local(poly):
    return affinity.scale(
        affinity.translate(poly, -2645746, -1249190), 1, -1, origin=(0, 0)
    )


boundary = local(shapely.from_geojson((folder / "boundary.json").read_text()))
points, areas, roads = json.loads((folder / "streets.json").read_text(encoding="utf8"))
features = []
edges = []
for typ, pts in areas:
    features.append(
        (
            Polygon(pts),
            1 if typ in ("wood", "forest") else 3 if typ in ("water", "basin") else 2,
        )
    )
for line in (folder / "areas.txt").read_text().splitlines():
    typ, x = line.split()
    features.append((local(shapely.from_wkb(x)), 1 if typ in ("wood", "forest") else 3))


def raster(shapes, step=1):
    return rasterize(
        shapes,
        out_shape=(5632 // step, 7680 // step),
        transform=Affine(step, 0, -2048, 0, step, -2816),
        dtype="uint8",
    )


def alt(x, z):
    return float(
        height[
            np.clip(int((z + 2816) / 2), 0, 2815), np.clip(int((x + 2048) / 2), 0, 3839)
        ]
    )


# OSM river centrelines constrain the colour classification, including reaches
# where a water polygon has been clipped at the cantonal boundary.
waterlines = [LineString(p) for t, n, b, s, p in roads if t == "river" and n == "Aare"]
vicinity = raster([(line.buffer(142), 1) for line in waterlines], 2)
r, g, b = rgb.astype("int16").transpose(2, 0, 1)
water = (
    (vicinity == 1)
    & (g - r > 10)
    & (g - r < 48)
    & (g - b < 26)
    & (b - r > 1)
    & (g < 160)
    & (height < -12)
)
water = binary_closing(binary_opening(water, iterations=1), iterations=4)
surf = raster(sorted(features, key=lambda e: e[1]))
surf[water.repeat(2, 0).repeat(2, 1)] = 3
widths = dict(
    path=1.75,
    rail=2.05,
    residential=5.3,
    service=3.4,
    primary=8.4,
    secondary=7.4,
    tertiary=6.8,
    cycleway=2.65,
    track=2.7,
    footway=1.8,
    steps=1.8,
    pedestrian=4.3,
    unclassified=5.4,
    living_street=4.9,
    platform=4.1,
    motorway=10.4,
    stream=1.9,
)
features = []
bridges = []
for t, n, bridge, material, pts in roads:
    if t in ("drain", "ditch", "weir", "dam"):
        continue
    line = LineString(pts)
    if line.length < 0.1:
        continue
    if t == "river":
        features.append((line.buffer(14 if n == "Aare" else 4), 3))
        continue
    width = widths.get(t, 3.6)
    major = t in ("primary", "secondary", "tertiary", "motorway")
    trail = t in (
        "footway",
        "path",
        "track",
        "steps",
        "cycleway",
        "pedestrian",
        "platform",
    )
    code = (
        3 if t == "stream" else 4 if t == "rail" else 5 if trail else 7 if major else 6
    )
    if bridge:
        code = 8
        if line.length > 12:
            y0, y1 = alt(*pts[0]), alt(*pts[-1])
            lift = 1.0 if line.length > 60 else 0.26
            bridges.append([pts, y0, y1, width, lift])
    if code in (6, 7):
        features.append((line.buffer(width / 2 + 1.36), 5))
    features.append((line.buffer(width / 2), code))
    if major and not bridge and line.length > 8:
        edges.append([pts, width])
    if t == "rail":
        edges.append([pts, 0])
# Separate anti-aliased material coverage from the unfiltered walking mask.
# Four by four samples per texel keep the diagonal edges of narrow roads smooth.
features.sort(key=lambda e: e[1])
road = raster(features)
tree = shapely.STRtree([p for p, t in features])
coverage = np.zeros((2816, 3840, 4), dtype="uint8")
for row in range(0, 2816, 128):
    top = row * 2 - 2816
    hits = sorted(tree.query(shapely.box(-2048, top, 5632, top + 256)))
    if hits:
        hi = rasterize(
            [features[k] for k in hits],
            out_shape=(512, 15360),
            transform=Affine(0.5, 0, -2048, 0, 0.5, top),
            dtype="uint8",
        )
        for ch, mask in enumerate([hi >= 6, hi >= 5, hi == 4]):
            coverage[row : row + 128, :, ch] = np.rint(
                mask.reshape(128, 4, 3840, 4).mean(axis=(1, 3)) * 255
            )
coverage[:, :, 3] = (
    np.where(surf == 3, 255, np.where(surf == 1, 64, np.where(surf == 2, 116, 0)))
    .reshape(2816, 2, 3840, 2)
    .mean(axis=(1, 3))
)
save("materials", coverage.tobytes())
surf[road != 0] = road[road != 0]
municipal = raster([(boundary, 128)])
surf += municipal
save("surface", surf.reshape(2816, 2, 3840, 2).transpose(0, 2, 1, 3).tobytes())
# Decimetre deltas at 2 m spacing. Bilinear interpolation is shared by the player
# and the terrain. Blend the original 1 m old-town patch at runtime.
samples = np.rint(gaussian_filter(height, 0.55) * 10).clip(-32000, 32000).astype("<i2")
samples[:, 1:] -= samples[:, :-1]
save("relief", samples.tobytes())
limit = boundary.buffer(340).simplify(2)
shapely.prepare(limit)
points = [
    p
    for p in points
    if limit.contains(shapely.Point(p[1:]))
    and not (-205 < p[1] < 105 and -200 < p[2] < 100)
]
# Sparse canopy estimates using green local minima in the aerial image outside the old town.
from scipy.ndimage import minimum_filter

candidate = (
    (g > r + 8) & (g > b + 6) & (g > 35) & (g < 108) & (g == minimum_filter(g, size=5))
)
taken = {(round(x / 4), round(z / 4)) for t, x, z in points if t == "tree"}
for iz, ix in zip(*np.nonzero(candidate)):
    x, z = int(2 * ix - 2047), int(2 * iz - 2815)
    if -185 < x < 100 and -190 < z < 117:
        continue
    if (surf[2 * iz, 2 * ix] not in (128, 130)) or np.max(
        road[2 * iz - 1 : 2 * iz + 2, 2 * ix - 1 : 2 * ix + 2], initial=0
    ) > 0:
        continue
    if (
        np.mean(
            g[iz - 1 : iz + 2, ix - 1 : ix + 2] - r[iz - 1 : iz + 2, ix - 1 : ix + 2]
        )
        < 8
    ):
        continue
    key = (round(x / 4), round(z / 4))
    if key in taken:
        continue
    points.append(["tree", x, z])
    taken.add(key)
meta = dict(
    points=points,
    bridges=bridges,
    markings=edges,
    boundary=shapely.geometry.mapping(boundary.simplify(2)),
    area=boundary.area,
)
save("features", json.dumps(meta, separators=(",", ":")).encode())
print(
    len(points), "points", len(bridges), "bridges", len(edges), "markings", flush=True
)
print("municipality pixels", int((municipal > 0).sum()), flush=True)
