import { initMap } from './map.js';
import { sources } from './photos.js';
import { createEngine } from './engine.js';
import { Player } from './player.js';
import { Soundscape } from './audio.js';
import { clamp } from './math.js';

const $ = (q) => document.querySelector(q);
const credits = $('#credits');
$('#creditsLink').onclick = () => credits.showModal();
for (const { title, by, version } of sources) {
  const row = document.createElement('li');
  const link = (text, url) => {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noreferrer';
    return a;
  };
  row.append(
    link(title, 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replaceAll(' ', '_'))),
    document.createElement('br'),
    by + ' · ',
    link('CC BY-SA ' + version, 'https://creativecommons.org/licenses/by-sa/' + version + '/'),
  );
  credits.querySelector('ol').append(row);
}
const canvas = $('#view'),
  audio = new Soundscape();
const settings = { weather: 2, camera: 1, quality: 1, sensitivity: 1 };
const weather = [
  ['Nach dem Regen', 'rain'],
  ['Bewölkt', 'cloud'],
  ['Mittagssonne', 'sun'],
  ['Blaue Stunde', 'moon'],
];
let player,
  engine,
  state = 'loading',
  started = false,
  locked = false,
  drag = null;
let transitionStart = -1;
let elapsed = 0,
  lastRender = -2,
  previous = performance.now(),
  lastVolume = audio.volume;
const keys = new Set(),
  stick = { forward: 0, right: 0 },
  touches = new Map();
const setState = (s) => {
  document.body.dataset.state = state = s;
  lastRender = -2;
};
function button(id, icon, label) {
  const elem = $(id);
  elem.title = label;
  elem.setAttribute('aria-label', label);
  elem.querySelector('use').setAttribute('href', '#' + icon);
}
function notify(message, duration = 2300) {
  const e = $('#notice');
  clearTimeout(e.timer);
  e.textContent = message;
  e.classList.toggle('visible', !!message);
  if (message) e.timer = setTimeout(() => e.classList.remove('visible'), duration);
}
function setLight(index) {
  settings.weather = (index + weather.length) % weather.length;
  const [label, icon] = weather[settings.weather];
  $('#weather span').textContent = label;
  $('#weather div use').setAttribute('href', '#' + icon);
  Array.from($('#presets').children).forEach((b, i) =>
    b.setAttribute('aria-pressed', i === settings.weather),
  );
  lastRender = -2;
}
weather.forEach(([label, icon], index) => {
  const b = document.createElement('button');
  b.innerHTML = '<svg><use href="#' + icon + '"/></svg>' + label;
  b.onclick = () => setLight(index);
  $('#presets').appendChild(b);
});
setLight(settings.weather);
$('#back').onclick = () => setLight(settings.weather - 1);
$('#forward').onclick = () => setLight(settings.weather + 1);
for (let name of ['camera', 'quality', 'sensitivity']) {
  const field = $('#' + name);
  if (name === 'camera' && matchMedia('(prefers-reduced-motion: reduce)').matches) field.value = 0;
  field.oninput = () => {
    settings[name] = +field.value;
    lastRender = -2;
  };
  field.oninput();
}
function volume(v) {
  audio.set(v);
  $('#level').value = v;
  if (v) lastVolume = v;
  button('#volume', v ? 'sound' : 'mute', v ? 'Ton ausschalten' : 'Ton einschalten');
}
$('#level').oninput = (e) => volume(+e.target.value);
$('#volume').onclick = () => volume(audio.volume ? 0 : lastVolume);
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify('Vollbild ist in diesem Browser nicht verfügbar.');
  }
};
document.addEventListener('fullscreenchange', () =>
  button(
    '#fullscreen',
    document.fullscreenElement ? 'shrink' : 'expand',
    document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild',
  ),
);

function clearInput() {
  keys.clear();
  touches.clear();
  drag = null;
  stick.right = stick.forward = 0;
}
function pause() {
  if (state !== 'walking' && state !== 'home') return;
  clearInput();
  notify('');
  audio.pause();
  setState('menu');
  player.vx = player.vz = player.bob = player.tilt = player.surge = player.impact = player.impactVelocity = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  $('#menu h2').textContent = started ? 'Pause' : 'Einstellungen';
  $('#resume span').textContent = started ? 'Weitergehen' : 'Rundgang starten';
  $('#reset').style.display = started ? 'inline-flex' : 'none';
  $('#menu').scrollTop = 0;
}
function play() {
  if (!engine || state === 'walking') return;
  const touch = matchMedia('(pointer:coarse)').matches;
  canvas.focus();
  setState('walking');
  if (!started) {
    player.lookPitch = player.pitch = 0.087;
    transitionStart = elapsed;
    notify(
      touch
        ? 'Links gehen · Rechts umsehen · Doppeltippen für Pause'
        : 'WASD gehen  ·  Leertaste springen  ·  F fliegen  ·  M Stadtkarte  ·  Esc Pause',
      3400,
    );
  }
  started = true;
  try {
    audio.start();
  } catch (error) {
    console.warn('Audio', error);
  }
  if (!touch && !document.pointerLockElement) {
    try {
      const result = canvas.requestPointerLock();
      result?.catch(() => notify('Mit gedrückter Maustaste umsehen · P für Pause'));
    } catch {
      notify('Mit gedrückter Maustaste umsehen · P für Pause');
    }
  }
}
let showMap;
function openMap() {
  if (!player) return;
  if (state !== 'menu') pause();
  showMap();
}
function toggleFlight() {
  if (!player) return;
  if (!player.toggleFlight()) {
    notify('Zum Landen näher an eine Strasse fliegen.');
    return;
  }
  $('#flight').setAttribute('aria-pressed', String(player.flying));
  if (state === 'walking')
    notify(
      player.flying ? 'Flugmodus · Leertaste hoch · Q runter · F landen' : 'Zu Fuss · Leertaste zum Springen',
      2500,
    );
}
$('#flight').onclick = toggleFlight;
$('#showMap').onclick = openMap;
$('#settings').onclick = pause;
$('#start').onclick = $('#resume').onclick = play;
$('#closeMenu').onclick = () => (started ? play() : setState('home'));
$('#reset').onclick = () => {
  clearInput();
  audio.pause();
  player.reset();
  $('#flight').setAttribute('aria-pressed', 'false');
  started = false;
  setState('home');
};
document.addEventListener('pointerlockchange', () => {
  const hadLock = locked;
  locked = document.pointerLockElement === canvas;
  if (hadLock && !locked && state === 'walking') pause();
  if (locked && state !== 'walking') document.exitPointerLock();
});
document.addEventListener('mousemove', (e) => {
  if (state === 'walking' && locked && Math.abs(e.movementX) < 600 && Math.abs(e.movementY) < 600)
    player.look(e.movementX, e.movementY, settings.sensitivity);
});
window.addEventListener('keydown', (e) => {
  if (credits.open || $('#cityMap').open) return;
  if (e.altKey || e.metaKey || state === 'loading') return;
  if (state === 'walking' && player.flying && ['ControlLeft', 'ControlRight'].includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    return;
  }
  if (e.ctrlKey) return;
  if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    openMap();
    return;
  }
  if (e.code === 'KeyF' && !e.repeat && state !== 'home') {
    e.preventDefault();
    toggleFlight();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) return;
    if (state === 'walking') pause();
    else if (state === 'menu' && !started) setState('home');
    else if (state === 'menu' && e.code === 'KeyP') play();
    else if (state === 'home') pause();
    return;
  }
  if (state === 'home' && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) play();
  if (state !== 'walking') return;
  if (e.code === 'Space' && !e.repeat) player.jump();
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Tab' || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  if (state === 'walking') pause();
  clearInput();
});
window.addEventListener('resize', () => {
  lastRender = -2;
});
let lastTap = 0;
canvas.onpointerdown = (e) => {
  if (state !== 'walking' || locked) return;
  const { pointerId: id, clientX: x, clientY: y } = e;
  canvas.setPointerCapture(id);
  if (e.pointerType === 'touch') {
    if (e.timeStamp - lastTap < 310 && touches.size === 0) {
      pause();
      return;
    }
    lastTap = e.timeStamp;
    touches.set(id, { x, y, moving: x < innerWidth * 0.43 });
  } else drag = { x, y };
};
canvas.onpointermove = (e) => {
  if (state !== 'walking' || locked) return;
  const p = touches.get(e.pointerId) || drag;
  if (!p) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  if (p.moving) {
    stick.right = clamp(dx / 57, -1, 1);
    stick.forward = clamp(-dy / 57, -1, 1);
  } else {
    player.look(dx, dy, settings.sensitivity * (e.pointerType === 'touch' ? 2.2 : 1));
    p.x = e.clientX;
    p.y = e.clientY;
  }
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (touches.get(e.pointerId)?.moving) stick.forward = stick.right = 0;
  touches.delete(e.pointerId);
  drag = null;
};
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  pause();
  notify('Grafikkontext verloren. Szene wird neu geladen.', 30000);
});
canvas.addEventListener('webglcontextrestored', () => location.reload());

let nextWarning = 0;
function frame(now) {
  const dt = clamp((now - previous) * 0.001, 0, 0.077);
  previous = now;
  if (state === 'walking') {
    const boundary = player.update(dt, keys, stick, settings);
    if (boundary && elapsed > nextWarning) {
      notify('Hier verläuft ein Gewässer oder die Stadtgrenze.');
      nextWarning = elapsed + 5;
    }
  } else if (now * 0.001 - lastRender < 0.065) {
    requestAnimationFrame(frame);
    return;
  }
  const delta = lastRender < 0 ? dt : clamp(now * 0.001 - lastRender, 0, 0.1);
  lastRender = now * 0.001;
  elapsed += delta;
  const camera = player.camera(elapsed, settings, !started);
  if (started && elapsed - transitionStart < 0.93) {
    const t = clamp((elapsed - transitionStart) / 0.93);
    const blend = 1 - t * t * (3 - 2 * t);
    camera.pitch = clamp(camera.pitch + 0.245 * blend, -1.445, 1.513);
    camera.fov += 0.146 * blend;
  }
  engine.render(camera, elapsed, delta, settings);
  requestAnimationFrame(frame);
}

try {
  engine = await createEngine(canvas, (value) => ($('#progress i').style.width = value * 100 + '%'));
  player = new Player(engine.world, audio);
  showMap = initMap(player, (x, z, yaw, pitch) => {
    player.place(x, z, yaw);
    if (!player.flying) player.pitch = player.lookPitch = pitch;
    started = true;
    transitionStart = -2;
    $('#reset').style.display = 'inline-flex';
    $('#resume span').textContent = 'Weitergehen';
    play();
  });
  engine.render(player.camera(0, settings, true), 0, 0.016, settings);
  $('#progress i').style.width = '100%';
  setState('home');
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  $('#status').textContent = e.message;
  $('#progress').hidden = true;
}
