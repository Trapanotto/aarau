import pickle
import zipfile

import numpy as np
from lxml import etree as e

f = zipfile.ZipFile(".work/buildings.zip")
structures = []
for i, (_, bldg) in enumerate(
    e.iterparse(f.open(f.namelist()[0]), events=("end",), tag="{*}Building")
):
    pl = bldg.find(".//{*}posList")
    if pl is not None:
        x, n = map(float, pl.text.split()[:2])
        if abs(x - 2645680) < 405 and abs(n - 1249270) < 400:
            sides = {}
            for el in bldg.findall(".//{*}Polygon"):
                t = el
                while not t.tag.endswith("Surface") or t.tag.endswith("MultiSurface"):
                    t = t.getparent()
                key = t.tag.split("}")[1].split("Surface")[0]

                def local(p):
                    a = np.fromstring(p.text, sep=" ").reshape(-1, 3)[:-1] - [
                        2645746,
                        1249190,
                        384,
                    ]
                    return np.round(a[:, [0, 2, 1]] * [1, 1, -1], 3)

                sides.setdefault(key, []).append(
                    [local(p) for p in el.findall(".//{*}posList")]
                )
            if sides:
                structures.append(sides)
    bldg.clear()
    if i % 1000 == 0:
        print(i, len(structures))
pickle.dump(structures, open(".work/structures", "wb"))
