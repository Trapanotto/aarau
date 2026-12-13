"""Reduce swissBUILDINGS3D LoD2 triangles to the walkable sector and find street-facing spans."""

import json
import pickle
from pathlib import Path

import mapbox_earcut
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely import (
    LineString,
    Point,
    Polygon,
    STRtree,
    get_parts,
    orient_polygons,
    union_all,
)

assets = Path("public/assets")
assets.mkdir(exist_ok=True)
data = pickle.load(open(".work/structures", "rb"))
objects, streets = json.load(open(".work/roads.json"))
# Coordinates use an east / up / south frame in metres.
x0, z0 = -256, -256
with rasterio.open(".work/height.tif") as tile:
    m = tile.read(1) - 384
    # Interpolate the pixel-centred 0.5 m grid at metre intervals.
    g = gaussian_filter(m, 1.8)
    heights = (g[1:, 1:] + g[1:, :-1] + g[:-1, 1:] + g[:-1, :-1]) * 0.25
    heights = heights[1107:1876:2, 979:1748:2]


def alt(x, z):
    return heights[
        np.clip(round(z) - z0, 0, 384), np.clip(round(x) - x0, 0, 384)
    ].item()


np.round(heights * 100).astype("<i2").tofile(assets / "terrain.bin")
structures = {}
footprints = []
for i, b in enumerate(data):
    if "Ground" not in b:
        continue
    roofs = np.concatenate([p[0] for p in b["Roof"]])
    center = (roofs.min(0) + roofs.max(0)) * 0.5
    if not (-270 < center[0] < 147 and -260 < center[2] < 144):
        continue
    polygons = [
        Polygon(p[0][:, [0, 2]]).buffer(0)
        for p in b["Ground"]
        if len(p[0]) >= 3 and p[0][:, 1].min() < alt(*p[0][0, [0, 2]]) + 1.3
    ]
    if not polygons:
        continue
    base = (
        union_all(polygons)
        .buffer(0.06, join_style=2)
        .buffer(-0.06, join_style=2)
        .simplify(0.125)
    )
    if base.is_empty:
        continue
    structures[i] = (b, base, roofs)
    footprints.append(base)
tree = STRtree(footprints)


def obstructed(p):
    return len(tree.query(Point(p), predicate="within")) > 0


walls = []
solids = []
for i, (b, base, roofs) in structures.items():
    if i in (182, 492, 527):
        continue  # manually modelled landmarks
    edges = []
    surfaces = []
    for t in ["Wall", "Roof"]:
        for group in b[t]:
            p = group[0]
            if p.shape[0] == 3:
                surfaces.append((int(t == "Roof"), p))
            elif len(p) > 3:
                normal = np.cross(p[1] - p[0], p[2] - p[0])
                flat = np.delete(np.concatenate(group), abs(normal).argmax(), axis=1)
                indices = mapbox_earcut.triangulate_float64(
                    flat, np.cumsum(list(map(len, group)), dtype="uint32")
                )
                for tri in indices.reshape(-1, 3):
                    surfaces.append((int(t == "Roof"), np.concatenate(group)[tri]))
    bottom = np.concatenate([p[0] for p in b["Wall"]])
    for poly in get_parts(orient_polygons(base, exterior_cw=True)):
        if poly.area < 0.6:
            continue
        ring = np.array(poly.exterior.coords)
        for a, c in zip(ring[:-1], ring[1:]):
            d = c - a
            w = np.linalg.norm(d)
            if w < 0.05:
                continue
            edges.append([*a, *c])
            if w < 2.05:
                continue
            u = d / w
            normal = np.array([-u[1], u[0]])
            if sum(obstructed(a + d * t + normal * 1.1) for t in [0.2, 0.5, 0.8]) >= 2:
                continue
            center = (a + c) * 0.5
            y = alt(*center)
            # Find the top of the wall at both ends, avoiding roof ridges.
            proj = bottom[:, [0, 2]] - a
            sel = (
                (np.abs(proj @ normal) < 0.25)
                & (proj @ u > -0.18)
                & (proj @ u < w + 0.18)
            )
            if not sel.any():
                continue
            candidates = bottom[sel, 1]
            at = (proj @ u)[sel]

            def edgehigh(mask):
                return candidates[mask].max() if mask.any() else candidates.max()

            ends = [edgehigh(at < w * 0.32), edgehigh(at > w * 0.68)]
            eave = min(ends)
            if eave - y < 3.1:
                eave = np.percentile(roofs[:, 1], 8)
            if eave - y < 2.6:
                continue
            walls.append([i, *a, *c, float(eave), int(abs(ends[0] - ends[1]) < 0.42)])
    if surfaces:
        solids.append([i, edges, len(surfaces)])
        with open(".work/triangles", "ab" if len(solids) > 1 else "wb") as out:
            np.rint(np.array([[f, *p.flatten() * 100] for f, p in surfaces])).astype(
                "<i2"
            ).tofile(out)


def clean(a):
    if isinstance(a, list):
        return [clean(t) for t in a]
    return round(float(a), 3) if isinstance(a, (float, np.floating)) else a


(assets / "city.bin").write_bytes(Path(".work/triangles").read_bytes())
(assets / "city.json").write_text(
    json.dumps(clean([solids, walls]), separators=(",", ":"))
)
(assets / "streets.json").write_text(
    json.dumps([objects, streets], separators=(",", ":"))
)
# Small-scale ambient visibility and broad sky occlusion. Height uses the same datum as the player.
aff = Affine(0.5, 0, x0, 0, 0.5, z0)
shapes = [(base, 1) for i, (b, base, r) in structures.items() if i != 492]
mask = rasterize(shapes, out_shape=(768, 768), transform=aff, dtype="float32")
distance = distance_transform_edt(1 - mask) * 0.5
ao = np.stack(
    [
        np.exp(-distance * 0.98),
        gaussian_filter(mask, 8),
        gaussian_filter(mask, 26),
        np.clip((heights.repeat(2, 0).repeat(2, 1)[:768, :768] + 32) / 48, 0, 1),
    ],
    -1,
)
np.rint(ao * 255).astype("uint8").tofile(assets / "ambient.bin")
# Distances to street centres allow seamless paving transitions and drainage bands at intersections.
lines = [
    (LineString(pts), 1)
    for name, kind, material, pts in streets
    if kind in ("tertiary", "residential", "living_street", "pedestrian", "service")
    and name
    and len(pts) > 1
]
m = rasterize(
    lines,
    out_shape=(3072, 3072),
    transform=Affine(0.125, 0, x0, 0, 0.125, z0),
    dtype="uint8",
)
dist = distance_transform_edt(1 - m) * 0.125
np.rint(np.clip(dist, 0, 12) * 20).astype("uint8").tofile(assets / "lanes.bin")
print(
    len(solids),
    "buildings",
    len(walls),
    "street walls",
    sum(p[2] for p in solids),
    "triangles",
)
print("Height check", alt(0, 0), alt(-16, -38), alt(-114, -149))
