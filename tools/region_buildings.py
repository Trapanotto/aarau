"""Quantize swissBUILDINGS3D triangles and collision rings into 256 m cells."""

import json
import struct
import zipfile
from collections import defaultdict
from pathlib import Path

import mapbox_earcut
import numpy as np
from lxml import etree
from shapely import (
    affinity,
    from_geojson,
    get_parts,
    orient_polygons,
    Polygon,
    Point,
    union_all,
)

folder = Path(".work/region")
limits = affinity.scale(
    affinity.translate(
        from_geojson((folder / "boundary.json").read_text()), -2645746, -1249190
    ),
    1,
    -1,
    origin=(0, 0),
)
rim = limits.buffer(315).simplify(5)
omitted = {
    i for i, _, _ in json.loads(Path("public/assets/city.json").read_text())[0]
} | {182, 492, 527}
cells = defaultdict(list)
seen = set()
count = 0
inside = 0
for file in [Path(".work/buildings.zip"), *sorted(folder.glob("1089*.zip"))]:
    data = zipfile.ZipFile(file)
    key = 0
    for _, building in etree.iterparse(
        data.open(data.namelist()[0]), events=("end",), tag="{*}Building"
    ):
        raw = building.find(".//{*}posList")
        if raw is None:
            building.clear()
            continue
        x, n = map(float, raw.text.split()[:2])
        core = (
            file.name == "buildings.zip"
            and abs(x - 2645680) < 405
            and abs(n - 1249270) < 400
        )
        if core and building.find(".//{*}Polygon") is not None:
            key += 1
            if key - 1 in omitted:
                building.clear()
                continue
        if not rim.contains(Point(x - 2645746, 1249190 - n)):
            building.clear()
            continue
        polys = []
        bottoms = []
        for face in building.iter():
            if face.tag.endswith("}GroundSurface"):
                kind = -1
            elif face.tag.endswith("}WallSurface"):
                kind = 0
            elif face.tag.endswith("}RoofSurface"):
                kind = 1
            else:
                continue
            for poly in face.findall(".//{*}Polygon"):
                parts = []
                for pts in poly.findall(".//{*}posList"):
                    p = np.fromstring(pts.text, sep=" ").reshape(-1, 3)[:-1]
                    if len(p) < 3:
                        continue
                    p = p[:, [0, 2, 1]] - [2645746, 384, 1249190]
                    p[:, 2] *= -1
                    parts.append(p)
                if not parts:
                    continue
                if kind == -1:
                    shape = Polygon(
                        parts[0][:, [0, 2]], [a[:, [0, 2]] for a in parts[1:]]
                    )
                    if shape.area > 0.16:
                        bottoms.append((parts[0][:, 1].min(), shape.buffer(0)))
                    continue
                p = parts[0]
                if len(p) == 3:
                    polys.append((kind, p))
                else:
                    normal = np.cross(p[1] - p[0], p[2] - p[0])
                    xyz = np.concatenate(parts)
                    flat = np.delete(xyz, np.argmax(abs(normal)), axis=1)
                    ids = mapbox_earcut.triangulate_float64(
                        flat, np.cumsum(list(map(len, parts)), dtype="uint32")
                    )
                    polys.extend((kind, xyz[q]) for q in ids.reshape(-1, 3))
        building.clear()
        if not polys or not bottoms:
            continue
        low = min(t[0] for t in bottoms)
        base = union_all([t[1] for t in bottoms if t[0] < low + 1.65]).simplify(0.19)
        if base.is_empty:
            continue
        c = base.centroid
        ident = (round(c.x, 1), round(c.y, 1), round(base.area))
        if ident in seen:
            continue
        seen.add(ident)
        if limits.intersects(base):
            inside += 1
        edges = []
        for poly in get_parts(orient_polygons(base, exterior_cw=True)):
            if poly.area < 0.25:
                continue
            for ring in [poly.exterior, *poly.interiors]:
                coords = np.asarray(ring.coords)
                edges.extend(
                    [
                        [*a, *b]
                        for a, b in zip(coords[:-1], coords[1:])
                        if np.linalg.norm(b - a) > 0.18
                    ]
                )
        if not edges:
            continue
        tx, tz = int(c.x // 256), int(c.y // 256)
        geom = np.asarray([p.flatten() for k, p in polys])
        tri = np.empty((len(geom), 10), dtype="<i2")
        tri[:, 0] = [k for k, p in polys]
        tri[:, 1:] = np.rint((geom - [256 * tx, 0, 256 * tz] * 3) * 50)
        walls = np.rint((np.array(edges) - [256 * tx, 256 * tz] * 2) * 50).astype("<i2")
        cells[tx, tz].append(
            struct.pack("<HH", len(tri), len(edges)) + tri.tobytes() + walls.tobytes()
        )
        count += 1
    print(file.name, count, inside, flush=True)
with open(folder / "buildings.raw", "wb") as file:
    for (x, z), blobs in sorted(cells.items()):
        file.write(struct.pack("<hhH", x, z, len(blobs)))
        file.writelines(blobs)
(folder / "buildingStats.json").write_text(
    json.dumps(dict(models=count, municipalModels=inside, cells=len(cells)))
)

import gzip

Path("public/region").mkdir(parents=True, exist_ok=True)
Path("public/region/buildings.bin").write_bytes(
    gzip.compress((folder / "buildings.raw").read_bytes(), compresslevel=7, mtime=0)
)
