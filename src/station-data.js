// Station axes fitted to the surveyed northern curtain wall. Positive x follows the tracks east.
export const ux = 0.92604,
  uz = -0.377426;
export const stationPoint = (x, z) => [516.7 + ux * x - uz * z, 34.6 + uz * x + ux * z];
export const stationLocal = (x, z) => [
  ux * (x - 516.7) + uz * (z - 34.6),
  -uz * (x - 516.7) + ux * (z - 34.6),
];
export function viewAt(x, z, a, d) {
  const p = stationPoint(x, z),
    q = stationPoint(a, d);
  return [...p, Math.atan2(q[0] - p[0], p[1] - q[1])];
}
export const stationFootprints = new Set([2759, 2764, 3597, 3600]);
export const inSquare = (x, z) => {
  if (x < 350 || x > 695 || z < -90 || z > 180) return false;
  const [a, b] = stationLocal(x, z);
  return Math.abs(a) < 98 && b >= -51 && b < 79;
};
// Street level only. OSM room outlines and the SBB directory are complementary.
// The letter suffixes of the addresses identify different parts of the same station.
export const units = [
  ['w382687276', 'Pizzeria Peppino', -93, -60, '3a', '#3d2b22', '#fbeccb'],
  ['dao', 'DAO asian eatery', -60, -50, '3b', '#191f21', '#efae66'],
  ['w382687275', 'Bäckerei Hug', -50, -36, '3b', '#702729', '#fff4df'],
  ['w382688008', 'Confiserie Sprüngli', -32, -18, '3b', '#473732', '#f4dab2'],
  ['ombak', 'Ombak Coffee', -18, -5.2, '3b', '#eee9df', '#1f292b'],
  ['w382688010', 'k kiosk', -5.2, 5.6, '3b', '#fafafa', '#c32038'],
  ['n11770851943', 'SBB Reisezentrum', 66, 91, '3', '#113378', '#fff'],
];
export function stationDirectory(rows) {
  const entries = new Map(rows.map((x) => [x.id, x]));
  for (const [id, name, a, b, no] of units) {
    const x = (a + b) * 0.5,
      [e, n] = stationPoint(x, 2);
    entries.set(id, { id, name, x: e, z: n, street: 'Bahnhofplatz', no, view: viewAt(x, -8, x, 0) });
  }
  for (const [id, x, z, tx, tz] of [
    ['n5209868400', 74, -8, 74, 0],
    ['w382674793', 32, -5, 32, -12],
    ['n5896641987', 11, -30, 21, -30],
    ['n12161436001', -61, -20, -61, -29],
    ['n9476776876', -47, -28, -54, -28],
  ]) {
    const row = entries.get(id);
    if (row) entries.set(id, { ...row, front: undefined, view: viewAt(x, z, tx, tz) });
  }
  entries.set('mkphoto', {
    id: 'mkphoto',
    name: 'MKPHOTO',
    x: -19.24,
    z: 103.48,
    street: 'Rain',
    no: '16',
    view: [-15.89, 104.8, -1.203],
    pitch: -0.05,
  });
  entries.set('n1675849855', {
    id: 'n1675849855',
    name: 'Kim Strebel Architekten',
    x: -23.137,
    z: 107.472,
    street: 'Rain',
    no: '18',
    view: [-14.02, 112.29, -1.24],
    pitch: 0.265,
  });
  entries.set('farfalla', {
    id: 'farfalla',
    name: 'farfalla',
    street: 'Rain',
    no: '20',
    x: -25.64,
    z: 118.6,
    view: [-17.33, 121.3, -1.26],
    pitch: 0.23,
  });
  return [...entries.values()];
}
export function stationAtlas(ctx, paint, rect, text) {
  let i = 0;
  const slot = (key, draw) => {
    const j = i++;
    paint(key, (j % 6) * 680, 1420 + Math.floor(j / 6) * 162, 680, 162, draw);
  };
  const label = (key, name, bg = '#113471', fg = '#fff', font = 'bold 86px Arial') =>
    slot(key, () => {
      rect(0, 0, 680, 162, bg);
      text(name, 340, 87, fg, font, 627);
    });
  for (const [id, name, , , , paper, ink] of units)
    label(
      id,
      name,
      paper,
      ink,
      id === 'w382688008' || id === 'w382687276' ? 'italic 86px Georgia' : 'bold 83px Arial',
    );
  slot('mk', () => {
    rect(0, 0, 680, 162, '#242424');
    ctx.letterSpacing = '6px';
    text('MKPHOTO', 340, 86, '#f8f7f5', 'bold 109px Arial', 600);
  });
  label('bottoni', 'BottoniPiù', '#313332', '#f1dcb3', 'italic 112px Georgia');
  slot('rain16', () => {
    rect(0, 0, 680, 162, '#2d383c');
    ctx.scale(3.15, 1);
    text('16', 108, 87, '#f8f8f2', 'bold 111px Arial', 164);
  });
  label('migrolino', 'migrolino', '#ffffff', '#ee5122');
  label('momo', 'MOMO LOCO', '#c83929', '#fff2c7');
  label('gleis', 'GLEIS BIER', '#373326', '#ebbf60');
  label('station', 'Aarau');
  label('rail', '↑  Gleis   1   2–7');
  label('exit', '↑  Altstadt   City');
  label('ticket', 'Billette   Tickets');
  label('change', 'WESTERN UNION', '#161815', '#ffd83c');
  label('under', '↓  Shopping   2–7');
  label('busStop', 'Aarau, Bahnhof', '#fff', '#2c3856');
  label('dest', '136   Frick', '#16191b', '#ffac35', 'bold 88px Courier New');
  label('bank', 'Migros Bank', '#fcfbf8', '#33824a');
  label('post', 'POST', '#ffcd00', '#221e18');
  for (let j = 0; j < 7; j++) label('gate' + j, j + 1 + '   Aarau    ' + (j === 0 ? 'A' : 'B'));
  slot('sbb', () => {
    rect(0, 0, 680, 162, '#eaecee');
    rect(4, 5, 228, 152, '#de1217');
    rect(25, 71, 184, 20, '#fff');
    rect(106, 28, 22, 106, '#fff');
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        ctx.save();
        ctx.translate(118 + 92 * a, 81);
        ctx.rotate(a * b * 0.79);
        rect(a === 1 ? -63 : 0, -10, 63, 20, '#fff');
        ctx.restore();
      }
    text('SBB CFF FFS', 455, 86, '#181b20', 'bold 77px Arial', 410);
  });
  slot('departures', () => {
    rect(0, 0, 680, 162, '#122b56');
    ['12:02    IC 5     Zürich HB', '12:08    IR 16   Bern', '12:12    S 23     Baden'].forEach((v, j) => {
      rect(11, 52 * j + 2, 658, 2, '#6087a9');
      text(v, 335, j * 52 + 28, '#fdf5cf', 'bold 38px Courier New', 625);
    });
  });
  slot('schedule', () => {
    rect(0, 0, 680, 162, '#f4ecd8');
    rect(0, 0, 680, 28, '#eab329');
    for (let k = 0; k < 13; k++)
      for (let j = 0; j < 12; j++) rect(k * 52 + 6, 34 + j * 10, 45 - ((j * 71 + k * 13) % 20), 4, '#4c5159');
  });
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
    label('bus' + id, id + '    Aarau, Bahnhof', '#272e33', '#fff');
  }
}
