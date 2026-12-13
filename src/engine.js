import { sources } from './photos.js';
import { shopPrints } from './shops.js';
import * as shaders from './shaders.js';
import { PI, unit, mul, basis, viewProjection, lightMatrix, hypot, min, max } from './math.js';
import { makeAtlas } from './atlas.js';
import { buildWorld } from './world.js';

const zurich = new Intl.DateTimeFormat('de-CH', {
  timeZone: 'Europe/Zurich',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
let lastSecond = -1,
  hands = [0, 0, 0];
function stationTime() {
  const now = Date.now(),
    s = Math.floor(now / 1000);
  if (lastSecond !== s) {
    lastSecond = s;
    const [hour, minute, sec] = zurich
      .formatToParts(new Date(now))
      .filter((p) => p.type !== 'literal')
      .map((p) => Number(p.value));
    hands = [((hour + minute / 60) * PI) / 6, (minute * PI) / 30, (sec * PI) / 30];
  }
  return hands;
}
const weather = [
  { sun: [0.29, 0.59, 0.94], light: [2.22, 1.745, 1.25], sky: [0.665, 0.821, 1.08], wet: 1, dusk: 0 },
  { sun: [0.16, 0.87, 0.47], light: [0.24, 0.235, 0.23], sky: [0.84, 0.929, 1.052], wet: 0, dusk: 0 },
  { sun: [0.72, 1, 0.47], light: [2.65, 2.36, 2.04], sky: [0.72, 0.883, 1.14], wet: 0, dusk: 0 },
  { sun: [-0.42, 0.23, -0.84], light: [0, 0, 0], sky: [0.444, 0.588, 1.14], wet: 0.685, dusk: 1 },
];
async function fetchAsset(name, format = 'arrayBuffer') {
  if (typeof bundledAssets !== 'undefined') {
    const encoded = bundledAssets[name];
    if (!encoded) throw Error('Fehlende Datei ' + name);
    const raw = atob(encoded);
    const data = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    const blob = new Blob([data], { type: 'image/jpeg' });
    if (format === 'blob') return blob;
    const unpacked = blob.stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(unpacked)[format]();
  }
  if (name.startsWith('region/')) {
    const response = await fetch('./public/' + name);
    if (!response.ok) throw Error('Fehlende Stadtdatei ' + name);
    if (format === 'blob') return response.blob();
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip')))[format]();
  }
  if (name.endsWith('.bin') && location.protocol === 'https:' && typeof DecompressionStream !== 'undefined') {
    const packed = await fetch('./public/packed/' + name + '.gz');
    if (packed.ok) {
      const data = await packed.arrayBuffer();
      // Some static hosts set Content-Encoding and already decompress .gz files.
      if (new DataView(data).getUint16(0) !== 0x1f8b) return data;
      return new Response(
        new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
    }
  }
  const result = await fetch('./public/assets/' + name);
  if (!result.ok) throw Error('Fehlende Datei ' + name);
  return result[format]();
}
async function jpeg(name) {
  return createImageBitmap(await fetchAsset(name + '.jpg', 'blob'), { colorSpaceConversion: 'none' });
}
function program(gl, v, f) {
  const target = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(target, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(target);
  if (!gl.getProgramParameter(target, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(target));
  const loc = new Map();
  return (uniforms = {}, textures = {}) => {
    gl.useProgram(target);
    const location = (name) => {
      if (!loc.has(name)) loc.set(name, gl.getUniformLocation(target, name));
      return loc.get(name);
    };
    for (const [name, val] of Object.entries(uniforms)) {
      const u = location(name);
      if (u === null) continue;
      if (name === 'pass') gl.uniform1i(u, val);
      else if (typeof val === 'number') gl.uniform1f(u, val);
      else if (val.length === 16) gl.uniformMatrix4fv(u, false, val);
      else if (val.length === 9) gl.uniformMatrix3fv(u, false, val);
      else if (val.length === 2) gl.uniform2fv(u, val);
      else gl.uniform3fv(u, val);
    }
    let k = 0;
    for (const [name, texture] of Object.entries(textures)) {
      const u = location(name);
      if (u === null) continue;
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(texture.type, texture.id);
      gl.uniform1i(u, k++);
    }
  };
}

export async function createEngine(canvas, onProgress) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  if (!gl) throw Error('WebGL 2 ist nicht verfügbar. Bitte aktiviere die Hardwarebeschleunigung im Browser.');
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  const T = gl.TEXTURE_2D,
    A = gl.TEXTURE_2D_ARRAY,
    C = gl.TEXTURE_CUBE_MAP,
    F = gl.FRAMEBUFFER;
  const params = (type, mip, repeat) => {
    gl.texParameteri(type, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(type, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (let p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(type, p, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (ext && (type === A || repeat) && mip)
      gl.texParameterf(
        type,
        ext.TEXTURE_MAX_ANISOTROPY_EXT,
        min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      );
  };
  const tex = (type = T, mip = true, repeat = false) => {
    const id = gl.createTexture();
    gl.bindTexture(type, id);
    params(type, mip, repeat);
    return { id, type };
  };
  function imageTex(bitmap, repeat = false) {
    const t = tex(T, true, repeat);
    gl.texImage2D(T, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(T);
    bitmap.close?.();
    return t;
  }
  function arrayTex(images, repeat = true) {
    const t = tex(A, true, repeat);
    const { width: w, height: h } = images[0];
    gl.texStorage3D(A, 1 + Math.floor(Math.log2(max(w, h))), gl.RGBA8, w, h, images.length);
    images.forEach((img, i) => {
      gl.texSubImage3D(A, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
      img.close();
    });
    gl.generateMipmap(A);
    return t;
  }
  function grid(data, n, format, h = n) {
    const t = tex(T, false);
    gl.texImage2D(
      T,
      0,
      format === gl.RED ? gl.R8 : gl.RGBA8,
      n,
      h,
      0,
      format,
      gl.UNSIGNED_BYTE,
      new Uint8Array(data),
    );
    return t;
  }
  function depth(w, h, comparison = false) {
    const d = tex(T, false);
    gl.texImage2D(T, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    if (comparison) gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    else
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T, key, gl.NEAREST);
    gl.framebufferTexture2D(F, gl.DEPTH_ATTACHMENT, T, d.id, 0);
    return d;
  }
  function framebuffer(w, h, kind = 'scene') {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(F, fb);
    let color, depthTex;
    if (kind !== 'shadow') {
      color = tex(kind === 'cube' ? C : T, kind !== 'meter');
      const side = kind === 'cube' ? gl.TEXTURE_CUBE_MAP_POSITIVE_X : T;
      for (let i = 0; i < (kind === 'cube' ? 6 : 1); i++)
        gl.texImage2D(side + i, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(F, gl.COLOR_ATTACHMENT0, side, color.id, 0);
    } else {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }
    if (kind !== 'meter') depthTex = depth(w, h, kind === 'shadow');
    if (gl.checkFramebufferStatus(F) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Renderziel konnte nicht erstellt werden.');
    return {
      fb,
      color,
      depthTex,
      w,
      h,
      bind() {
        gl.bindFramebuffer(F, fb);
        gl.viewport(0, 0, w, h);
      },
      mip() {
        gl.bindTexture(color.type, color.id);
        gl.generateMipmap(color.type);
      },
      dispose() {
        gl.deleteFramebuffer(fb);
        if (color) gl.deleteTexture(color.id);
        if (depthTex) gl.deleteTexture(depthTex.id);
      },
    };
  }
  function multisample(w, h) {
    const R = gl.RENDERBUFFER;
    const supported = (format) => Array.from(gl.getInternalformatParameter(R, format, gl.SAMPLES));
    const color = supported(gl.RGBA8),
      depth = supported(gl.DEPTH_COMPONENT24);
    const samples = [4, 2].find((n) => color.includes(n) && depth.includes(n));
    if (!samples) return null;
    const fb = gl.createFramebuffer(),
      buffers = [];
    gl.bindFramebuffer(F, fb);
    for (const [attachment, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA8],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
    ]) {
      const rb = gl.createRenderbuffer();
      buffers.push(rb);
      gl.bindRenderbuffer(R, rb);
      gl.renderbufferStorageMultisample(R, samples, format, w, h);
      gl.framebufferRenderbuffer(F, attachment, R, rb);
    }
    const dispose = () => {
      buffers.forEach((rb) => gl.deleteRenderbuffer(rb));
      gl.deleteFramebuffer(fb);
    };
    if (gl.checkFramebufferStatus(F) !== gl.FRAMEBUFFER_COMPLETE) {
      dispose();
      return null;
    }
    return {
      fb,
      w,
      h,
      dispose,
      bind() {
        gl.bindFramebuffer(F, fb);
        gl.viewport(0, 0, w, h);
      },
      resolve(target) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.fb);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(F, target.fb);
      },
    };
  }
  onProgress(0.1);
  const series = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
  const loading = Promise.all([
    fetchAsset('city.json', 'json'),
    fetchAsset('streets.json', 'json'),
    fetchAsset('city.bin'),
    fetchAsset('terrain.bin'),
    fetchAsset('ambient.bin'),
    fetchAsset('lanes.bin'),
    series(8, (i) => jpeg(i + 'd')),
    series(8, (i) => jpeg(i + 'n')),
    series(4, (i) => jpeg('env' + (i + 4))),
    series(4, (i) => jpeg('env' + i)),
    series(sources.length, (i) => jpeg('facade' + i)),
    fetchAsset('sky.bin'),
    fetchAsset('region/surface.bin'),
    fetchAsset('region/relief.bin'),
    fetchAsset('region/buildings.bin'),
    fetchAsset('region/features.bin', 'json'),
    jpeg('region/aerial'),
    fetchAsset('businesses.json', 'json'),
    fetchAsset('region/materials.bin'),
    fetchAsset('region/details.bin', 'json'),
    fetchAsset('region/urban.bin', 'json'),
  ]);
  const scene = program(gl, shaders.vertex, shaders.fragment),
    sky = program(gl, shaders.screenVertex, shaders.skyFragment);
  const shadows = program(gl, shaders.vertex, shaders.shadowFragment);
  const meter = program(gl, shaders.screenVertex, shaders.meter),
    post = program(gl, shaders.screenVertex, shaders.grade);
  const { canvas: sheet, uv } = makeAtlas();
  const atlas = imageTex(sheet);
  onProgress(0.32);
  const [
    city,
    streets,
    tris,
    heights,
    ao,
    lanes,
    diffuse,
    pbr,
    rooms,
    skies,
    photos,
    visibility,
    surface,
    relief,
    models,
    features,
    aerial,
    catalog,
    materials,
    details,
    urban,
  ] = await loading;
  const signs = shopPrints(catalog, details);
  Object.assign(uv, signs.rects);
  const horizon = tex(gl.TEXTURE_3D, false);
  gl.texParameteri(horizon.type, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  gl.texImage3D(horizon.type, 0, gl.R8, 384, 384, 8, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(visibility));
  onProgress(0.61);
  const maps = {
    regionTex: grid(materials, 3840, gl.RGBA, 2816),
    aerialTex: imageTex(aerial),
    diffuseTex: arrayTex(diffuse),
    pbrTex: arrayTex(pbr),
    interiors: arrayTex(rooms),
    facadeTex: arrayTex(photos, false),
    shopTex: imageTex(signs.sheet),
    horizon,
    atlas,
    ambientMap: grid(ao, 768, gl.RGBA),
    laneMap: grid(lanes, 3072, gl.RED),
  };
  const skyMaps = skies.map((img) => imageTex(img, true));
  const size = min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
  const shadow = framebuffer(size, size, 'shadow'),
    probe = framebuffer(256, 256, 'cube');
  const blank = { type: T, id: null },
    noCube = { type: C, id: null };
  const meters = [framebuffer(1, 1, 'meter'), framebuffer(1, 1, 'meter')];
  const world = buildWorld(gl, {
    catalog,
    region: {
      surface: new Uint8Array(surface),
      relief: new Int16Array(relief),
      models: new Int16Array(models),
      features,
      details,
      urban,
    },
    city,
    streets,
    triangles: new Int16Array(tris),
    heights: new Int16Array(heights),
    uv,
  });
  onProgress(0.85);
  let msaa,
    main,
    reflection,
    lightVP,
    oldWeather = -1,
    lightPos = [999, 999],
    probePos = [999, 999],
    previousVP,
    first = true;
  const triangle = () => {
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  function render(camera, time, dt, settings) {
    const dpr = min(devicePixelRatio, 1.6),
      factor = min(dpr * settings.quality, Math.sqrt(3200000 / (innerWidth * innerHeight)));
    const width = max(2, Math.round(innerWidth * factor)),
      height = max(2, Math.round(innerHeight * factor));
    if (!main || canvas.width !== width || canvas.height !== height) {
      main?.dispose();
      reflection?.dispose();
      msaa?.dispose();
      msaa = settings.quality >= 1 ? multisample(width, height) : null;
      canvas.width = width;
      canvas.height = height;
      main = framebuffer(width, height);
      reflection = framebuffer(max(1, width >> 1), max(1, height >> 1));
    }
    const { eye, yaw, pitch, roll, fov } = camera;
    const [x, y, z] = eye,
      ground = world.height(x, z);
    const axis = basis(yaw, pitch, roll);
    const { light, sky: skyColor, wet, dusk, sun: dir } = weather[settings.weather],
      sun = unit(dir);
    const changed = oldWeather !== settings.weather;
    world.prepare(x, z);
    oldWeather = settings.weather;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    if (changed || !lightVP || hypot(lightPos[0] - x, lightPos[1] - z) > 19) {
      lightPos = [x, z];
      lightVP = lightMatrix([x, ground + 7, z], sun, 157);
      shadow.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.55, 1.74);
      shadows({ vp: lightVP, pass: 0, stationHands: stationTime() });
      world.draw(eye, axis[2], true);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    const distance = ([a, b, c]) => (a - x) ** 2 + (c - z) ** 2;
    const lamps = world.allLights
      .slice()
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 10)
      .flat();
    while (lamps.length < 30) lamps.push(999, 999, 999);
    const common = {
      stationHands: stationTime(),
      elevation: Math.max(0, eye[1] - ground - 1.61),
      sun,
      sunColor: light,
      skyColor,
      wet,
      dusk,
      clockTime: time,
      ground,
      lightVP,
      lamps,
    };
    const skyTex = skyMaps[settings.weather];
    function drawView(target, axes, pass, fov) {
      const aspect = target.w / target.h;
      const t = Math.tan(fov / 2);
      const rays = new Float32Array([...mul(axes[0], aspect * t), ...mul(axes[1], t), ...axes[2]]);
      target.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      sky({ ...common, pass, rays }, { skyTex });
      triangle();
      const vp = viewProjection(eye, axes, aspect, fov, 0.055, 5300);
      const from = pass === 1 ? [x, 2 * ground - y, z] : eye;
      scene(
        {
          ...common,
          pass,
          eye: from,
          probeEye: [probePos[0], ground + 1.61, probePos[1]],
          vp,
          resolution: [target.w, target.h],
        },
        {
          ...maps,
          skyTex,
          shadowMap: shadow.depthTex,
          probe: pass === 2 ? noCube : probe.color,
          mirrorMap: pass === 0 && wet ? reflection.color : blank,
        },
      );
      world.draw(eye, axes[2], false, pass === 1, pass === 2);
      return { rays, vp };
    }
    if (changed || hypot(x - probePos[0], z - probePos[1]) > (camera.flying ? 25 : 6)) {
      probePos = [x, z];
      const faces = [
        [
          [0, 0, -1],
          [0, -1, 0],
          [1, 0, 0],
        ],
        [
          [0, 0, 1],
          [0, -1, 0],
          [-1, 0, 0],
        ],
        [
          [1, 0, 0],
          [0, 0, 1],
          [0, 1, 0],
        ],
        [
          [1, 0, 0],
          [0, 0, -1],
          [0, -1, 0],
        ],
        [
          [1, 0, 0],
          [0, -1, 0],
          [0, 0, 1],
        ],
        [
          [-1, 0, 0],
          [0, -1, 0],
          [0, 0, -1],
        ],
      ];
      probe.bind();
      faces.forEach((axes, i) => {
        gl.framebufferTexture2D(
          F,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_CUBE_MAP_POSITIVE_X + i,
          probe.color.id,
          0,
        );
        drawView(probe, axes, 2, PI / 2);
      });
      probe.mip();
    }
    if (wet) {
      drawView(reflection, axis, 1, fov);
      reflection.mip();
    }
    const { rays, vp } = drawView(msaa || main, axis, 0, fov);
    msaa?.resolve(main);
    main.mip();
    gl.disable(gl.DEPTH_TEST);
    meters[0].bind();
    meter({ seconds: first ? 5 : dt }, { previous: meters[1].color, frameTex: main.color });
    triangle();
    gl.bindFramebuffer(F, null);
    gl.viewport(0, 0, width, height);
    post(
      {
        pixel: [1 / width, 1 / height],
        clockTime: time,
        amount: settings.camera,
        dusk,
        previousVP: previousVP ?? vp,
        eye,
        rays,
        shutter: changed || dt > 0.105 || dt <= 0 ? 0 : min(0.73, (0.0065 + 0.007 * dusk) / dt),
      },
      { frameTex: main.color, depthTex: main.depthTex, meterTex: meters[0].color },
    );
    triangle();
    previousVP = vp;
    meters.reverse();
    first = false;
  }
  return { render, world };
}
