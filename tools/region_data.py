"""Collect swisstopo open data for the municipality and its horizon. Run at repo root."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json, sqlite3, zipfile
import requests
import shapely
from pyproj import Transformer
from shapely.geometry import box

out = Path(".work/region")
out.mkdir(parents=True, exist_ok=True)
headers = {
    "User-Agent": "AarauWalk/1.2 (open 3D town model; https://github.com/Trapanotto/aarau)"
}


def retrieve(pair):
    dest, link = pair
    if dest.exists():
        return
    response = requests.get(link, headers=headers, timeout=120)
    response.raise_for_status()
    dest.write_bytes(response.content)
    print(dest.name, len(response.content), flush=True)


def catalog(product):
    file = out / (product + ".json")
    if file.exists():
        return json.loads(file.read_text())
    url = f"https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.{product}/items"
    page = requests.get(
        url,
        params={"bbox": "8.014,47.358,8.126,47.423", "limit": 100},
        headers=headers,
        timeout=35,
    ).json()
    results = []
    while True:
        results += page["features"]
        link = next((i for i in page["links"] if i["rel"] == "next"), None)
        if not link:
            break
        page = requests.get(link["href"], headers=headers, timeout=35).json()
    file.write_text(json.dumps(results))
    return results


def perimeter():
    if not (out / "boundary.json").exists():
        item = next(
            i for i in catalog("swissboundaries3d") if i["id"].endswith("2026-01")
        )
        retrieve(
            (
                out / "gemeinde.zip",
                next(v["href"] for k, v in item["assets"].items() if "gpkg" in k),
            )
        )
        with zipfile.ZipFile(out / "gemeinde.zip") as archive:
            path = archive.extract(
                next(n for n in archive.namelist() if n.endswith(".gpkg")), out
            )
        db = sqlite3.connect(path)
        shapes = []
        for (v,) in db.execute("select geom from tlm_hoheitsgebiet where name='Aarau'"):
            offset = 8 + [0, 32, 48, 48, 64][(v[3] >> 1) & 7]
            shapes.append(shapely.from_wkb(v[offset:]))
        (out / "boundary.json").write_text(
            shapely.to_geojson(shapely.union_all(shapes))
        )
    return shapely.from_geojson((out / "boundary.json").read_text())


if __name__ == "__main__":
    margin = perimeter().buffer(420)
    toLV = Transformer.from_crs(4326, 2056, always_xy=True)
    tasks = {}
    for product, suffix in [
        ("swissbuildings3d_3_0", "citygml.zip"),
        ("swissalti3d", "_2_2056_5728.tif"),
        ("swissimage-dop10", "_2_2056.tif"),
    ]:
        for item in sorted(catalog(product), key=lambda v: v["id"]):
            if not margin.intersects(box(*toLV.transform_bounds(*item["bbox"]))):
                continue
            for name, a in item["assets"].items():
                if not name.endswith(suffix):
                    continue
                key = item["id"].split("_")[-1]
                if "-" not in key:
                    continue
                if product.startswith("swissbuildings"):
                    if "_2024_" not in item["id"]:
                        continue
                    dest = out / (key + ".zip")
                    if key == "1089-14":
                        dest = out.parent / "buildings.zip"
                elif product == "swissalti3d":
                    dest = out / ("dtm" + key + ".tif")
                else:
                    dest = out / ("aerial" + key + ".tif")
                tasks[dest] = a["href"]
    print(len(tasks), "files", flush=True)
    (out / "sources.json").write_text(
        json.dumps({f.name: u for f, u in tasks.items()}, indent=2)
    )
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(retrieve, tasks.items()))
