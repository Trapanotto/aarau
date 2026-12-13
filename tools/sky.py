"""Bake hemispherical sky visibility at eight elevations over the local town."""
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from affine import Affine
from scipy.ndimage import gaussian_filter
from shapely.geometry import Polygon

assets = Path('public/assets')
triangles = np.fromfile(assets/'city.bin', dtype='<i2').reshape(-1,10)
surfaces = []
for t in triangles[triangles[:,0]==1]:
    vertices = t[1:].reshape(3,3)*.01
    face = Polygon(vertices[:,[0,2]])
    if face.area > .03:
        surfaces.append((face, float(vertices[:,1].mean())))
# Hand-modelled turret and arch are outside the roof triangle buffer.
surfaces.extend([(Polygon([(-14,2),(-2,-1),(1,10),(-11,14)]),36.),
                 (Polygon([(-1,3),(8,0),(11,11),(1,14)]),10.)])
roofs = rasterize(sorted(surfaces,key=lambda s:s[1]),out_shape=(768,768),transform=Affine(.5,0,-256,0,.5,-256),fill=-42,dtype='float32')
# For each azimuth, integrate projected solid angle up to the highest roof slope.
levels = np.arange(-2,22,3,dtype='float32')[:,None,None]
visibility = np.zeros((len(levels),384,384),dtype='float32')
for a in np.arange(32)*np.pi/16:
    slopes = np.zeros_like(visibility)
    for d in [1,2,3,4,5.5,7,9,11,14,17,21,26,32,40,52,68]:
        dx, dz = np.rint([2*d*np.cos(a),2*d*np.sin(a)]).astype(int)
        h = np.roll(roofs,(-dz,-dx),axis=(0,1))[1::2,1::2]
        np.maximum(slopes,(h-levels)/d,out=slopes)
    visibility += 1./(1.+slopes**2)/32
visibility = gaussian_filter(visibility,(0,.63,.63))
np.rint(visibility*255).astype('uint8').tofile(assets/'sky.bin')
print('Sky visibility', visibility.shape, visibility[1,198,218])