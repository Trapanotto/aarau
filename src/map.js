// World metres relative to the Obertorturm. Labels also act as teleport targets.
import { viewAt, stationDirectory } from './station-data.js';
export const places = [
  ['Obertorturm', 11, 51, -0.298, 0.292],
  ['Rathausgasse', -42, -62, 2.54, 0.198],
  ['Vordere Vorstadt', 13, 65, 1.99, 0.255],
  ['Aarebrücke', -179, -356, -0.482, 0.068],
  ['Bahnhof', ...viewAt(-12, -17, 11, 0), 0.375],
  ['Bahnhofplatz', ...viewAt(-43, -12, -13, -29), 0.135],
  ['Gleis 1', ...viewAt(-34, 28.5, 14, 28.5), 0.049],
  ['Rain 16', -13.62, 103.86, -1.1221, 0.14],
  ['Schachen', -561, -119, -2.12, 0.089],
  ['Telli', 761, -547, 1.067, 0.148],
  ['Rohr', 3286, -1426, 1.594, 0.11],
  ['Gönhard', 528, 567, 2.427, 0.135],
  ['Zelgli', -33, 744, -2.047, 0.137],
  ['Auenwald', 3837, -1710, -2.23, 0.105],
];

const scale = 0.218,
  left = -1600,
  top = -2520;
const sx = (x) => (x - left) * scale,
  sy = (z) => (z - top) * scale;

// Keep named establishments ahead of duplicate addresses. An exact number
// always beats a prefix (e.g. 5 before 50) even with several hundred hits.
export function addressSearch(shops, addresses) {
  const fold = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('ß', 'ss')
      .replace(/\s+/g, ' ')
      .trim();
  const byName = stationDirectory(shops).sort((a, b) => Number(!!b.front) - Number(!!a.front));
  const seen = new Set(),
    terms = [];
  function add(row) {
    const address = fold([row.street, row.no].filter(Boolean).join(' '));
    const term = fold((row.name || '') + ' ' + address);
    if (!term || seen.has(term)) return;
    seen.add(term);
    terms.push({ row, term, address });
  }
  byName.forEach(add);
  const collator = new Intl.Collator('de-CH', { numeric: true });
  for (const [street, no, x, z, sx, sz] of [...addresses].sort(
    (a, b) => collator.compare(a[0], b[0]) || collator.compare(a[1], b[1]),
  ))
    add({ street, no, x, z, sx, sz });
  return (input) => {
    const q = fold(input);
    if (!q) return [];
    const hits = [[], [], []];
    for (const { term, address, row } of terms) {
      if (!term.includes(q)) continue;
      const rank = address === q || term === q ? 0 : term.startsWith(q) || address.startsWith(q) ? 1 : 2;
      if (hits[rank].length < 60) hits[rank].push(row);
    }
    return hits.flat().slice(0, 60);
  };
}

export function initMap(player, go) {
  const dialog = document.querySelector('#cityMap'),
    canvas = document.querySelector('#mapView'),
    c = canvas.getContext('2d');
  const { region } = player.world;
  let bitmap;
  function drawBase() {
    const w = canvas.width,
      h = canvas.height;
    const data = c.createImageData(w, h);
    const colors = [
      [64, 79, 85],
      [35, 81, 69],
      [63, 103, 85],
      [48, 134, 175],
      [130, 123, 115],
      [96, 107, 110],
      [147, 156, 155],
      [193, 193, 175],
      [194, 195, 184],
    ];
    for (let i = 0; i < w * h; i++) {
      const x = left + (i % w) / scale,
        z = top + Math.floor(i / w) / scale;
      const v = region.sample(x, z),
        color = colors[v % 128] || colors[0];
      const slope = region.altitude(x - 6, z - 6) - region.altitude(x + 6, z + 6);
      const light = (v < 128 ? 0.448 : 0.99) * (1 + 0.028 * clampSlope(slope));
      for (let j = 0; j < 3; j++) data.data[i * 4 + j] = color[j] * light;
      data.data[i * 4 + 3] = 255;
    }
    c.putImageData(data, 0, 0);
    c.strokeStyle = '#e6ede63b';
    c.lineWidth = 1.5;
    c.beginPath();
    for (const cell of region.cells.values())
      for (const { edges, ox, oz } of cell.buildings) {
        if (region.sample(ox + edges[0] / 50, oz + edges[1] / 50) < 128) continue;
        for (let i = 0; i < edges.length; i += 4) {
          c.moveTo(sx(ox + edges[i] / 50), sy(oz + edges[i + 1] / 50));
          c.lineTo(sx(ox + edges[i + 2] / 50), sy(oz + edges[i + 3] / 50));
        }
      }
    c.stroke();
    c.strokeStyle = '#dce7d5cf';
    c.lineWidth = 2;
    c.beginPath();
    for (const ring of region.features.boundary.coordinates) {
      for (const [i, [x, y]] of ring.entries()) c[i ? 'lineTo' : 'moveTo'](sx(x), sy(y));
      c.closePath();
    }
    c.stroke();
    c.font = 'bold 25px Arial';
    c.lineJoin = 'round';
    c.textAlign = 'center';
    for (const [label, x, y] of [
      ['Altstadt', -165, -28],
      ['Aare', -330, -445],
      ['Bahnhof', 567, 78],
      ['Schachen', -786, 215],
      ['Rohr', 3372, -1326],
      ['Telli', 1030, -635],
      ['Gönhard', 825, 802],
      ['Zelgli', -222, 887],
      ['Auenwald', 3273, -1796],
      ['Zurlinde', 147, -876],
      ['Goldern', -727, 1527],
    ]) {
      c.strokeStyle = '#172a33cf';
      c.lineWidth = 7;
      c.strokeText(label, sx(x), sy(y));
      c.fillStyle = '#f0f4ed';
      c.fillText(label, sx(x), sy(y));
    }
    c.fillStyle = '#f1f4ee';
    c.fillRect(54, h - 49, scale * 500, 5);
    c.fillText('500 m', 54 + scale * 250, h - 66);
    c.fillText('N', w - 58, 59);
    c.beginPath();
    c.moveTo(w - 58, 71);
    c.lineTo(w - 45, 111);
    c.lineTo(w - 58, 103);
    c.lineTo(w - 71, 111);
    c.fill();
    bitmap = c.getImageData(0, 0, w, h);
  }
  function select(x, z, yaw, pitch, front) {
    if (region.sample(x, z) < 128) {
      document.querySelector('#mapInfo').textContent =
        'Bitte wähle einen Punkt innerhalb der hellen Gemeindegrenze.';
      return;
    }
    const p = player.flying ? [x, z] : player.world.findPath(x, z);
    if (!p) {
      document.querySelector('#mapInfo').textContent = 'In der Nähe wurde kein freier Weg gefunden.';
      return;
    }
    if (front) {
      const [a, d, u, v] = front.split('|').map((t) => Number(t) / 50);
      const x0 = (a + u) / 2,
        z0 = (d + v) / 2;
      yaw = Math.atan2(x0 - p[0], p[1] - z0);
      pitch = Math.atan2(1.12, Math.max(1, Math.hypot(x0 - p[0], z0 - p[1])));
    }
    dialog.close();
    go(p[0], p[1], yaw, pitch);
  }
  for (const [name, x, z, yaw, pitch] of places) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => select(x, z, yaw, pitch);
    document.querySelector('#destinations').append(button);
  }
  const search = document.querySelector('#businessSearch'),
    results = document.querySelector('#results');
  const lookup = addressSearch(player.world.catalog.shops, region.addresses);
  function searchShops() {
    results.replaceChildren();
    if (!search.value.trim()) return;
    for (const row of lookup(search.value)) {
      const address = [row.street, row.no].filter(Boolean).join(' ');
      const entry = document.createElement('button'),
        desc = document.createElement('span');
      entry.textContent = row.name || address;
      desc.textContent = row.name ? address || 'Standort auf der Karte' : 'Adresse';
      entry.append(desc);
      entry.onclick = () => {
        if (row.view) select(...row.view, row.pitch ?? 0.18, row.front);
        else {
          const p = player.world.findPath(row.sx ?? row.x, row.sz ?? row.z);
          if (p) {
            const distance = Math.hypot(row.x - p[0], row.z - p[1]);
            const pitch = row.name ? 0.12 : Math.min(0.312, Math.atan2(2.17, Math.max(1, distance)));
            select(...p, Math.atan2(row.x - p[0], p[1] - row.z), pitch);
          } else document.querySelector('#mapInfo').textContent = 'Kein freier Weg im Umkreis gefunden.';
        }
      };
      results.append(entry);
    }
    results.scrollTop = 0;
    if (!results.childElementCount) results.textContent = 'Kein passender Eintrag gefunden.';
  }
  search.oninput = searchShops;
  search.onkeydown = (e) => {
    if (e.key === 'Enter') results.querySelector('button')?.click();
  };
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect();
    select(
      left + ((e.clientX - rect.left) * canvas.width) / rect.width / scale,
      top + ((e.clientY - rect.top) * canvas.height) / rect.height / scale,
      player.yaw,
      0.09,
    );
  };
  return () => {
    document.querySelector('#mapInfo').textContent = '© swisstopo · © OpenStreetMap-Mitwirkende';
    if (!bitmap) drawBase();
    else c.putImageData(bitmap, 0, 0);
    c.save();
    c.translate(sx(player.x), sy(player.z));
    c.rotate(player.yaw);
    c.strokeStyle = 'white';
    c.lineWidth = 4;
    c.fillStyle = '#ff4139';
    c.beginPath();
    c.moveTo(0, -25);
    c.lineTo(17, 18);
    c.lineTo(0, 12);
    c.lineTo(-17, 18);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    search.value = '';
    searchShops();
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
function clampSlope(x) {
  return Math.max(-9, Math.min(9, x));
}
