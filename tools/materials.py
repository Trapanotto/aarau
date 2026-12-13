"""Fetch original CC0 material maps and photographic environments from Poly Haven."""

import concurrent.futures
import hashlib
from pathlib import Path

import requests

folder = Path(".work/materials")
folder.mkdir(exist_ok=True)


def fetch(name):
    files = requests.get(
        "https://api.polyhaven.com/files/" + name,
        headers={"User-Agent": "AarauWalk/1.0 (local WebGL scenery project)"},
    ).json()
    if "tonemapped" in files:
        variants = [("", files["tonemapped"])]
    else:
        size = (
            "2k"
            if name
            in [
                "cobblestone_floor_02",
                "cobblestone_pavement",
                "rough_block_wall",
                "castle_wall_varriation",
            ]
            else "1k"
        )
        variants = [
            ("_" + k, files[k][size]["jpg"])
            for k in ["Diffuse", "nor_gl", "arm"]
            if k in files
        ]
    for suffix, entry in variants:
        path = folder / (name + suffix + ".jpg")
        if path.exists():
            continue
        r = requests.get(entry["url"], timeout=60)
        r.raise_for_status()
        assert hashlib.md5(r.content).hexdigest() == entry["md5"]
        path.write_bytes(r.content)
        print(path, len(r.content))


names = "cobblestone_floor_02 cobblestone_pavement rough_block_wall castle_wall_varriation plastered_wall_03 grey_plaster_02 clay_roof_tiles_02 old_wood_floor kloppenheim_02_puresky kloofendal_overcast_puresky qwantani_dusk_2_puresky kloofendal_48d_partly_cloudy_puresky comfy_cafe decor_shop warm_restaurant gear_store".split()
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    for task in concurrent.futures.as_completed([pool.submit(fetch, n) for n in names]):
        task.result()
