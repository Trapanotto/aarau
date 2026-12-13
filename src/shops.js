// Building keys refer to the 2024 swissBUILDINGS3D tile. Street numbers are
// independent of those keys. Each shop defines its own front rather than a random slot.
export const shops = {
  447: [7, '', 0xffefda, 0, 2, 'market', '#233d27', '#f9e9cb'],
  490: [3, '', 0xf0e6dc, 0x82786c, 4, 'fashion', '#ecebe2', '#30353a'],
  394: [5, '', 0xe4ad90, 0xede5de, 5, 'studio', '#cec0ae', '#332c2a'],
  24: [10, '', 0xe6dcc6, 0x703027, 4, 'fashion', '#272322', '#f5f1db'],
  747: [8, '', 0xf2eadd, 0x556961, 5, 'studio', '#e3ddce', '#393532'],
  100: [6, '', 0xe4d3ba, 0x404d51, 4, 'cafe', '#282e2d', '#f3ebd8'],
  111: [4, '', 0xe6dbca, 0x496255, 4, 'cafe', '#f1e6cd', '#262a24'],
  591: [0, '', 0xeadccd, 0x7f493c, 3, 'studio', '#6c4e37', '#f7ebdd'],
  478: [12, '', 0xfff3dd, 0x7d342c, 4, 'fashion', '#2c2a2a', '#faf7ee'],
  50: [14, '', 0xe9d6ac, 0x824031, 3, 'cafe', '#4f2621', '#e3bf89'],
  26: [16, '', 0xf4eee2, 0x324a4c, 3, 'cafe', '#fff4dd', '#483524'],
  255: [18, '', 0xecc1a1, 0x503e35, 3, 'record', '#282727', '#f8e2bb'],
  390: [20, '', 0xaaa7a0, 0, 3, 'optic', '#efece3', '#151c1e'],
  602: [22, '', 0xc17161, 0, 3, 'fashion', '#efe7d8', '#191c20'],
  373: [24, '', 0xe4dccb, 0x595750, 4, 'cafe', '#f3eddd', '#382d27'],
  58: [26, '', 0xdbe2df, 0x758485, 2, 'cafe', '#ede6d9', '#403633'],
  203: [28, '', 0xede4da, 0x7a4837, 3, 'fashion', '#3d3335', '#f2e9dc'],
  638: [29, '', 0xf3eee0, 0, 6, 'pharmacy', '#eceee7', '#006e59'],
  319: [27, '', 0xf6e9e3, 0, 1, 'fashion', '#513530', '#f1e6cd'],
  198: [25, '', 0xf6dea7, 0x48635a, 2, 'fashion', '#f6eddf', '#313936'],
  673: [23, '', 0xf4eee1, 0x863b2f, 5, 'books', '#ede5d9', '#624131'],
  678: [21, '', 0xffedd2, 0x7f4232, 2, 'studio', '#f4eade', '#494134'],
  632: [19, '', 0xf7f6eb, 0x667273, 2, 'fashion', '#e4e2de', '#404041'],
  646: [17, '', 0xf8dec9, 0x537079, 2, 'salon', '#133934', '#e7e2da'],
  375: [15, '', 0xf7f0df, 0x665134, 3, 'cafe', '#e9e2d2', '#272426'],
  740: [13, '', 0xf3e3c2, 0x3d4b44, 5, 'cafe', '#36281e', '#f1e0bb'],
  769: [9, '', 0xf3e7d4, 0x685c52, 4, 'cafe', '#39332a', '#f6edd9'],
  729: [5, '', 0xd7ded5, 0x394f4e, 2, 'salon', '#292c2d', '#f1ebdf'],
  561: [3, '', 0xeae3d7, 0x566764, 4, 'studio', '#d3c9b1', '#332f2a'],
  473: [1, '', 0xeee7dc, 0x697070, 3, 'jewels', '#142220', '#fff5df'],
  187: [1, '', 0xfff6e5, 0x75827d, 5, 'market', '#bf2524', '#ffffff'],
  454: [42, '', 0xf9efdb, 0, 1, 'studio', '#efece5', '#325175'],
  716: [35, '', 0xf4ddcb, 0x6b6353, 4, 'studio', '#e65e27', '#fff8ef'],
  660: [36, '', 0xffeedb, 0x38443e, 5, 'jewels', '#212322', '#d8b978'],
  215: [0, '', 0xe9e1d4, 0x768081, 3, 'studio', '#222224', '#f8f3e8'],
  571: [31, '', 0xe88874, 0, 3, 'fashion', '#e88e77', '#412919'],
  95: [30, '', 0xebdfd0, 0x68534a, 2, 'cafe', '#202936', '#d3bfaa'],
  293: [0, '', 0xedbc70, 0, 2, 'salon', '#485552', '#ffffff'],
  531: [0, '', 0xede9db, 0x5c5045, 2, 'studio', '#eee7de', '#272422'],
  214: [20, '', 0xf7ebd6, 0x483f3a, 4, 'fashion', '#f6f4f1', '#2a2d2e'],
};

export function shopPrints(catalog, details = []) {
  const tenants = new Map(catalog.shops.filter((p) => p.building).map((p) => [p.building, p.name]));
  for (const [id, info] of Object.entries(shops)) {
    info[1] = tenants.get(Number(id)) ?? '';
    if (!info[1]) info[5] = 'studio';
  }
  const sheet = document.createElement('canvas');
  sheet.width = 4096;
  sheet.height = 4096;
  const c = sheet.getContext('2d'),
    rects = {};
  function slot(key, x, y, w, h, draw) {
    const x0 = (x + 2) / sheet.width,
      x1 = (x + w - 2) / sheet.width,
      y0 = (y + 2) / sheet.height,
      y1 = (y + h - 2) / sheet.height;
    rects[key] = [x0, y1, x1, y1, x1, y0, x0, y0];
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    draw();
    c.restore();
  }
  // Keep type and source object linked even with multiple shops in the same building.
  const labels = catalog.shops.filter((p) => p.front);
  const stops = new Set(details.filter((p) => p[0] === 'bus_stop').map((p) => p[5]));
  for (const name of stops) labels.push({ id: 'stop:' + name, name: name || 'Bus', type: 'stop' });
  const slotHeight = Math.min(80, Math.floor(2048 / Math.ceil(labels.length / 16)));
  labels.forEach((row, i) => {
    slot(
      row.type === 'stop' ? row.id : 'osm' + row.id,
      (i % 16) * 256,
      2048 + slotHeight * Math.floor(i / 16),
      256,
      slotHeight,
      () => {
        const color =
          row.type === 'pharmacy'
            ? '#15604e'
            : ['bar', 'cafe', 'restaurant'].includes(row.type)
              ? '#50342a'
              : ['#214044', '#413a36', '#273753', '#7b3633'][i % 4];
        c.fillStyle = row.type === 'stop' ? '#123765' : i % 3 === 1 ? '#ebe7de' : color;
        c.fillRect(0, 0, 256, slotHeight);
        c.fillStyle = row.type === 'stop' ? '#fff' : i % 3 === 1 ? color : '#f9f5ea';
        c.font = 'bold ' + Math.min(35, slotHeight * 0.65) + 'px ' + (i % 3 ? 'Arial' : 'Georgia');
        c.fillText(row.name, 128, slotHeight / 2 + 1, 236);
      },
    );
  });
  Object.entries(shops).forEach(([key, [nr, name, , , , type, paper, ink]], i) => {
    const id = Number(key),
      x = (i % 4) * 1024,
      y = 160 * Math.floor(i / 4);
    slot('store' + id, x, y, 864, 160, () => {
      c.fillStyle = paper;
      c.fillRect(0, 0, 864, 160);
      c.fillStyle = ink;
      const serif = [100, 26, 111, 375, 95, 571, 24, 50, 454].includes(id);
      c.font =
        (id === 26 || id === 454 ? 'italic ' : '') +
        ([187, 638, 373, 716, 214].includes(id) ? 'bold ' : '') +
        (id === 473 ? 64 : 95) +
        'px ' +
        (serif ? 'Georgia' : 'Arial');
      c.fillText(name, 432, 83, 796);
    });
    slot('addr' + id, x + 864, y, 160, 160, () => {
      c.fillStyle = '#e8e6dd';
      c.fillRect(0, 0, 160, 160);
      c.strokeStyle = '#35434b';
      c.lineWidth = 5;
      c.strokeRect(10, 10, 140, 140);
      c.font = 'bold 91px Arial';
      c.fillStyle = '#253343';
      c.fillText(nr, 80, 85);
    });
  });
  for (let i = 0; i < 12; i++)
    slot('print' + i, i * 256, 1616, 256, 408, () => {
      const base = ['#c3543c', '#dbccaa', '#e1dfd3', '#256468', '#78302c', '#2e3c47'][i % 6];
      c.fillStyle = base;
      c.fillRect(0, 0, 256, 408);
      c.fillStyle = i % 6 === 1 || i % 6 === 2 ? '#252323' : '#f4e9cd';
      c.font = 'bold 39px Arial';
      c.fillText(
        [
          'AARAU',
          'HEUTE',
          'JAZZ',
          'FORM',
          'VINO',
          'NEU',
          'SOMMER',
          'KUNST',
          'STADT',
          'BUCH',
          'KAFFEE',
          'MODE',
        ][i],
        128,
        49,
        224,
      );
      c.font = '16px Georgia';
      c.fillText('A L T S T A D T', 128, 365);
      c.translate(128, 198);
      c.rotate(i * 0.71);
      for (let k = -4; k <= 4; k++) {
        c.fillRect(k * 21 - 3, -Math.sqrt(10000 - k * k * 460), 11, 2 * Math.sqrt(10000 - k * k * 460));
      }
    });
  slot('aarauBanner', 3088, 1616, 400, 400, () => {
    c.fillStyle = '#f7f6ed';
    c.fillRect(0, 0, 400, 400);
    c.fillStyle = '#bb1923';
    c.fillRect(0, 0, 400, 53);
    c.fillStyle = '#16191b';
    c.beginPath();
    c.ellipse(200, 201, 44, 88, 0, 0, 2 * Math.PI);
    c.fill();
    for (let s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(s * 200 + 18, 129 + i * 14);
        c.quadraticCurveTo(s * 200 + 64, 65 + i * 26, s * 200 + 170 - i * 13, 78 + i * 39);
        c.quadraticCurveTo(s * 200 + 155 - i * 13, 129 + i * 36, s * 200 + 18, 158 + i * 13);
        c.fill();
      }
      c.restore();
    }
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(200, 233);
      c.lineTo(179 + i * 32, 326 - Math.abs(i) * 9);
      c.lineTo(208 + i * 32, 328 - Math.abs(i) * 9);
      c.fill();
    }
    c.fillRect(181, 94, 36, 86);
    c.beginPath();
    c.moveTo(141, 101);
    c.lineTo(170, 79);
    c.lineTo(228, 81);
    c.lineTo(222, 117);
    c.lineTo(180, 110);
    c.lineTo(151, 109);
    c.lineTo(142, 117);
    c.fill();
    c.fillStyle = '#f7f6ed';
    c.fillRect(171, 88, 9, 6);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(200, 0);
      c.scale(s, 1);
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 9;
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(72, 117 + i * 29);
        c.quadraticCurveTo(119 - i * 6, 112 + i * 37, 170 - i * 11, 105 + i * 39);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(49, 169);
      c.quadraticCurveTo(48, 205, 80, 234);
      c.stroke();
      c.strokeStyle = '#16191b';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(29, 238);
      c.lineTo(83, 286);
      c.lineTo(122, 291);
      c.stroke();
      c.restore();
    }
  });
  slot('aargauBanner', 3500, 1616, 400, 400, () => {
    c.fillStyle = '#2b589c';
    c.fillRect(0, 0, 200, 400);
    c.fillStyle = '#181b21';
    c.fillRect(200, 0, 200, 400);
    c.fillStyle = '#faf9ed';
    for (const [x, y] of [
      [49, 102],
      [150, 102],
      [100, 176],
    ]) {
      c.beginPath();
      for (let j = 0; j < 10; j++) {
        const t = (j * Math.PI) / 5,
          r = j % 2 ? 16 : 40;
        c.lineTo(x + Math.sin(t) * r, y - Math.cos(t) * r);
      }
      c.fill();
    }
    c.strokeStyle = '#faf9ed';
    c.lineWidth = 21;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let j = 0; j <= 200; j++) c.lineTo(200 + j, 116 + Math.sin(0.055 * j) * 7 + k * 24);
      c.stroke();
    }
  });
  return { sheet, rects };
}
