import { PI, sin, cos, rng } from './math.js';

export const names = [
  'CAFÉ  •  RATHAUS',
  'ZUM OBEREN TOR',
  'BUCHHANDLUNG',
  'ATELIER  23',
  'CONFISERIE',
  'BROTHANDWERK',
  'DIE BLUMEREI',
  'WEIN & MEHR',
  'OPTIK  AARAU',
  'STADTAPOTHEKE',
  'GELATERIA',
  'KIOSK',
  'BIJOUTERIE',
  'KLEIDERHAUS',
  'LA GALLERIA',
  'ZUR KRONE',
];
export const colors = [
  '#163932',
  '#343338',
  '#efdfbf',
  '#303031',
  '#702f32',
  '#502e26',
  '#dfddd1',
  '#331e21',
  '#f6f3e9',
  '#1b584f',
  '#8b3a2a',
  '#203c60',
  '#231f1e',
  '#443c41',
  '#dbd3c6',
  '#732c29',
];

export function makeAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4096;
  const ctx = canvas.getContext('2d'),
    uv = {},
    rand = rng(47);
  const paint = (key, x, y, w, h, fn) => {
    const x0 = (x + 2) / 4096,
      y0 = (y + 2) / 4096,
      x1 = (x + w - 2) / 4096,
      y1 = (y + h - 2) / 4096;
    uv[key] = [x0, y1, x1, y1, x1, y0, x0, y0];
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fn(w, h);
    ctx.restore();
  };
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const text = (str, x, y, c, font, w = 4000) => {
    ctx.font = font;
    ctx.fillStyle = c;
    ctx.fillText(str, x, y, w);
  };
  const circle = (x, y, r, c, stroke = 0) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, PI * 2);
    if (!stroke) {
      ctx.fillStyle = c;
      ctx.fill();
    } else {
      ctx.strokeStyle = c;
      ctx.lineWidth = stroke;
      ctx.stroke();
    }
  };
  const line = (x, y, a, b, c, w) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  paint('clock', 0, 0, 1024, 1024, () => {
    const gold = '#ffdc8a';
    circle(512, 512, 509, '#151412');
    circle(512, 512, 491, gold, 7);
    circle(512, 512, 467, gold, 3);
    circle(512, 512, 329, '#9c9e9e');
    circle(512, 512, 330, gold, 9);
    circle(512, 512, 315, '#37342b', 6);
    ctx.translate(512, 512);
    for (let i = 0; i < 60; i++) {
      ctx.rotate(PI / 30);
      line(0, -470, 0, -(i % 5 ? 483 : 489), gold, i % 5 ? 3 : 9);
    }
    for (const num of ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
      text(num, 0, -400, gold, 'bold 131px Georgia', 147);
      ctx.rotate(PI / 12);
      circle(0, -400, 12, gold);
      ctx.rotate(PI / 12);
    }
    for (const [angle, length] of [
      [-1, 255],
      [1.1, 365],
    ]) {
      ctx.save();
      ctx.rotate(angle);
      line(0, 95, 0, -length, '#171612', 30);
      line(0, 95, 0, -length, gold, 10);
      circle(0, -length + 36, 27, '#292721');
      circle(0, -length + 36, 23, gold, 9);
      ctx.restore();
    }
    circle(0, 0, 32, '#211b12');
    circle(0, 0, 23, gold);
  });
  paint('arms', 1024, 0, 512, 640, () => {
    rect(0, 0, 512, 640, '#413a30');
    for (let i = 0; i < 75; i++) circle(rand() * 512, rand() * 640, rand() * 80, '#c8964940', 4);
    ctx.beginPath();
    ctx.moveTo(50, 70);
    ctx.lineTo(462, 70);
    ctx.quadraticCurveTo(482, 510, 256, 550);
    ctx.quadraticCurveTo(30, 510, 50, 70);
    ctx.fillStyle = '#eee7d5';
    ctx.fill();
    ctx.strokeStyle = '#ddaf58';
    ctx.lineWidth = 15;
    ctx.stroke();
    rect(57, 80, 398, 94, '#b83227');
    text('♜', 256, 320, '#272526', 'bold 236px Georgia');
    text('A A R A U', 256, 591, '#ffd880', 'bold 38px Georgia');
  });
  for (let type = 0; type < 2; type++)
    paint('shutter' + type, 1536 + 256 * type, 0, 256, 768, () => {
      rect(0, 0, 256, 768, '#b7b7af');
      if (type) {
        rect(0, 0, 256, 768, '#fcf8eb');
        for (let y = -256; y < 1024; y += 166) line(0, y, 256, y + 256, '#22262a', 61);
      } else {
        for (let k = 0; k < 2; k++)
          for (let i = 0; i < 17; i++) {
            const y = 25 + i * 20 + 378 * k;
            rect(22, y, 212, 20, '#545755');
            rect(24, y + 3, 208, 17, '#b8b8b2');
            rect(24, y + 15, 208, 5, '#fffdf5');
          }
        for (const x of [2, 234]) rect(x, 0, 4, 768, '#eeeeed');
      }
      for (const y of [56, 705]) rect(0, y, 62, 15, '#1c1c1c');
    });
  paint('fresco', 2048, 0, 1536, 576, () => {
    rect(0, 0, 1536, 576, '#815d52');
    for (let i = 0; i < 12; i++) {
      const x = i * 127 + 68;
      const c = ['#d4c9af', '#564b4a', '#c6bbaa', '#9d9180'][i % 4];
      circle(x, 105, 45, c);
      circle(x, 102, 57, '#dac194', 3);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - 42, 175);
      ctx.lineTo(x + 35, 160);
      ctx.lineTo(x + 62, 500);
      ctx.lineTo(x - 58, 518);
      ctx.fill();
      line(x, 170, x + 68, 225, '#d3c6b1', 14);
      line(x + 68, 225, x + 92, 123, '#e1c9ab', 15);
      for (let j = 0; j < 4; j++) line(x - 39 + j * 23, 192, x - 49 + j * 30, 487, '#493e3688', 3);
    }
    for (let i = 0; i < 10500; i++) rect(rand() * 1536, rand() * 576, rand() * 9, rand() * 9, '#ded6c733');
    rect(0, 14, 1536, 7, '#f1d4ae');
    rect(0, 548, 1536, 7, '#f1d4ae');
  });
  paint('dial', 3584, 0, 512, 512, () => {
    rect(0, 0, 512, 512, '#a29a8c');
    rect(10, 10, 492, 492, '#36312d');
    rect(73, 12, 366, 419, '#cdbea9');
    for (let i = -6; i <= 6; i++)
      line(255, 12, 255 + sin(i * 0.26) * 321, 12 + cos(i * 0.26) * 420, '#141817', 4);
  });
  paint('plaque', 2048, 640, 1024, 256, () => {
    rect(0, 0, 1024, 256, '#132c50');
    ctx.strokeStyle = '#eee7da';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 996, 228);
    text('Rathausgasse', 512, 133, '#fffcec', 'bold 132px Georgia', 925);
  });
  paint('menu', 3072, 608, 480, 768, () => {
    rect(0, 0, 480, 768, '#272927');
    text('Café', 240, 119, '#fffaf2', 'italic 117px Georgia');
    for (let i = 0; i < 6; i++)
      text(
        [
          'Espresso   4.50',
          'Cappuccino   5.50',
          'Gipfeli   2.50',
          'Hauskuchen   7.00',
          'Rivella   5.00',
          'Eiskaffee   8.50',
        ][i],
        240,
        263 + 64 * i,
        '#ebe5dd',
        'italic 41px Georgia',
        420,
      );
    text('✳', 240, 692, '#e9b978', '50px Georgia');
  });
  for (let i = 0; i < 16; i++) {
    const ink = [2, 6, 8, 14].includes(i) ? '#1e211e' : '#f8eaca';
    paint('sign' + i, (i % 4) * 1024, 1536 + (i >> 2) * 208, 1024, 208, () => {
      rect(0, 0, 1024, 208, colors[i]);
      if (i % 3 === 1) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.strokeRect(12, 12, 1000, 184);
      }
      text(names[i], 512, 108, ink, i % 3 ? 'bold 103px Georgia' : 'bold 92px Arial', 925);
    });
    paint('mark' + i, (i % 8) * 512, 2384 + (i >> 3) * 512, 512, 512, () => {
      rect(0, 0, 512, 512, colors[i]);
      circle(256, 256, 217, ink, 5);
      circle(256, 256, 193, ink, 2);
      text(
        ['☕', 'T', 'B', '23', 'C', 'B', '✿', 'W', '◉', '✚', 'G', 'K', '♦', 'K', 'A', '♛'][i],
        256,
        241,
        ink,
        '187px Georgia',
        300,
      );
      text('A A R A U', 256, 365, ink, 'bold 27px Arial');
    });
  }
  for (let i = 0; i < 6; i++)
    paint('eaves' + i, (i % 3) * 1344, 3424 + Math.floor(i / 3) * 320, 1344, 320, () => {
      const gold = '#e8bb70',
        base = ['#703630', '#233d47', '#405341', '#995c36', '#4b2925', '#434440'][i];
      rect(0, 0, 1344, 320, base);
      for (let k = 0; k < 14; k++) rect(k * 96, 0, 3, 320, '#24191890');
      for (const z of [17, 30, 290, 303]) rect(0, z, 1344, 4, gold);
      for (let j = 0; j < 7; j++) {
        const x = 96 + 192 * j;
        circle(x, 160, 83, gold, 4);
        circle(x, 160, 75, '#ece0be', 3);
        for (let k = 0; k < 8; k++) {
          const a = PI * k * 0.25;
          circle(x + sin(a) * 39, 160 + cos(a) * 39, 23, k % 2 ? gold : '#efcfab', 6);
        }
        circle(x, 160, 18, gold);
        circle(x + 96, 70, 14, gold);
        circle(x + 96, 250, 14, gold);
      }
    });
  paint('window', 3584, 608, 496, 752, () => {
    rect(0, 0, 496, 752, '#373c40');
    rect(18, 21, 460, 711, '#64707b');
    rect(30, 33, 436, 684, '#3c464c');
    for (let i = 0; i < 8; i++) rect(30 + i * 56, 36, 25, 678, '#f1d9c515');
    rect(236, 0, 24, 752, '#eae5dc');
    for (const y of [0, 227, 510, 730]) rect(0, y, 496, 17, '#d6d4c8');
  });
  return { canvas, uv };
}
