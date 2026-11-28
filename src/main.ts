import './style.css';
import {
  FISHES, MAX_LEVEL, RARITY_COLORS, RARITY_NAMES, UPGRADES, UPGRADE_KINDS, applyResult, buy, cursorPos,
  cursorSpeed, isHit, loadSave, pickFish, upgradeCost, writeSave, zoneCenter, zoneWidth,
  type Fish, type UpgradeKind,
} from './game';

const $ = <T extends HTMLElement | SVGElement>(id: string) => document.getElementById(id) as unknown as T;
const NS = 'http://www.w3.org/2000/svg';
const INK = '#0f1f2e';

let storage: Storage | null = null;
try { storage = window.localStorage; } catch { storage = null; }
const save = loadSave(storage);
const persist = () => writeSave(storage, save);

const elCoins = $('coins'), elStatus = $('status'), elScene = $<SVGSVGElement>('scene'), elGauge = $<SVGSVGElement>('gauge');
const elAct = $<HTMLButtonElement>('act'), elShop = $('shop'), elBook = $('book'), elStats = $('stats'), elLive = $('live');
const optCalm = $<HTMLInputElement>('opt-calm'), optSound = $<HTMLInputElement>('opt-sound');

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
}

function fishShape(parent: Element, fish: Fish, x: number, y: number, scale: number): SVGGElement {
  const g = svg('g', { transform: `translate(${x} ${y}) scale(${scale})` }, parent);
  const c = RARITY_COLORS[fish.rarity];
  svg('path', { d: 'M-34 0 L-52 -16 L-52 16 Z', fill: c, stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
  svg('ellipse', { cx: 0, cy: 0, rx: 36, ry: 22, fill: c, stroke: INK, 'stroke-width': 3 }, g);
  svg('path', { d: 'M-6 -20 L6 -34 L18 -20', fill: c, stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
  svg('circle', { cx: 18, cy: -5, r: 5, fill: '#ffffff', stroke: INK, 'stroke-width': 2 }, g);
  svg('circle', { cx: 19, cy: -5, r: 2, fill: INK }, g);
  svg('path', { d: 'M-10 -6 Q0 0 -10 8', fill: 'none', stroke: INK, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, g);
  if (fish.rarity >= 3) svg('path', { d: 'M4 -12 l3 6 6 1 -4 4 1 6 -6 -3 -6 3 1 -6 -4 -4 6 -1 z', fill: '#ffffff', stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
  return g;
}

// ---- Scène ----
function drawScene(fish: Fish | null, state: 'idle' | 'wait' | 'bite' | 'caught' | 'lost') {
  elScene.replaceChildren();
  svg('rect', { x: 0, y: 0, width: 320, height: 170, fill: '#bdeeff' }, elScene);
  svg('circle', { cx: 262, cy: 34, r: 20, fill: '#ffc21a', stroke: INK, 'stroke-width': 3 }, elScene);
  svg('rect', { x: 0, y: 70, width: 320, height: 100, fill: '#1f9fd6' }, elScene);
  svg('path', { d: 'M0 70 H320', stroke: INK, 'stroke-width': 3 }, elScene);
  svg('path', { d: 'M20 96 q10 -6 20 0 t20 0 M210 128 q10 -6 20 0 t20 0 M120 150 q10 -6 20 0 t20 0', fill: 'none', stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round' }, elScene);
  // ligne + flotteur
  if (state !== 'caught') {
    svg('path', { d: 'M160 0 V70', stroke: INK, 'stroke-width': 2 }, elScene);
    const b = svg('g', { class: state === 'wait' || state === 'bite' ? 'bob' : '' }, elScene);
    svg('circle', { cx: 160, cy: 72, r: 9, fill: '#ff6b5a', stroke: INK, 'stroke-width': 3 }, b);
    svg('path', { d: 'M151 72 h18', stroke: '#ffffff', 'stroke-width': 3 }, b);
  }
  if (fish && (state === 'bite' || state === 'lost')) fishShape(elScene, fish, 160, 128, 1.1);
  if (fish && state === 'caught') {
    const g = svg('g', { class: 'pop' }, elScene);
    fishShape(g, fish, 160, 100, 1.5);
  }
  if (state === 'bite') svg('path', { d: 'M160 30 v16 M146 38 l8 8 M174 38 l-8 8', stroke: INK, 'stroke-width': 4, 'stroke-linecap': 'round' }, elScene);
  const label =
    state === 'caught' && fish ? `${fish.name} pêché` : state === 'lost' ? 'Le poisson s’est échappé' :
    state === 'bite' ? 'Un poisson mord au flotteur' : state === 'wait' ? 'Le flotteur attend' : 'Flotteur sur l’eau';
  elScene.setAttribute('aria-label', `Scène de pêche : ${label}`);
}

// ---- Jauge ----
const GW = 300, GX = 6, GT = 288;
let zoneEl: SVGRectElement | null = null, cursorEl: SVGRectElement | null = null;
function drawGauge(zone: { c: number; w: number } | null) {
  elGauge.replaceChildren();
  svg('rect', { x: GX, y: 8, width: GT, height: 28, rx: 14, fill: '#ffffff', stroke: INK, 'stroke-width': 3 }, elGauge);
  zoneEl = cursorEl = null;
  if (!zone) return;
  zoneEl = svg('rect', { x: GX + (zone.c - zone.w / 2) * GT, y: 8, width: zone.w * GT, height: 28, fill: '#7bd35b', stroke: INK, 'stroke-width': 3 }, elGauge);
  cursorEl = svg('rect', { x: GX, y: 2, width: 8, height: 40, rx: 3, fill: '#ff6b5a', stroke: INK, 'stroke-width': 2.5 }, elGauge);
}
const setCursor = (p: number) => cursorEl?.setAttribute('x', String(GX + p * GT - 4));

// ---- Sons (WebAudio, optionnels) ----
let actx: AudioContext | null = null;
function beep(freq: number, dur: number, type: OscillatorType = 'square', gain = 0.06) {
  if (!save.sound) return;
  try {
    actx ??= new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + dur);
  } catch { /* pas d'audio : tant pis */ }
}

// ---- Boucle de jeu ----
type State = 'idle' | 'wait' | 'bite' | 'result';
let state: State = 'idle';
let fish: Fish | null = null;
let zone = { c: 0.5, w: 0.3 };
let phase = 0, t0 = 0, speed = 1, raf = 0, waitTimer = 0;

const say = (msg: string, announce = true) => { elStatus.textContent = msg; if (announce) elLive.textContent = msg; };
function setAct(label: string, disabled: boolean, cls: 'btn-sun' | 'btn-leaf') {
  elAct.textContent = label;
  elAct.setAttribute('aria-disabled', String(disabled));
  elAct.className = `btn ${cls} w-full text-2xl`;
}

function cast() {
  state = 'wait';
  fish = pickFish(Math.random(), save.levels.bait);
  drawScene(null, 'wait'); drawGauge(null);
  say('Ça mord bientôt…');
  setAct('Patience…', true, 'btn-sun');
  beep(300, 0.08, 'sine');
  waitTimer = window.setTimeout(bite, 700 + Math.random() * 1500);
}

function bite() {
  if (!fish) return;
  state = 'bite';
  const w = zoneWidth(fish, save.levels.zone);
  zone = { c: zoneCenter(w, Math.random()), w };
  speed = cursorSpeed(save.levels.speed, save.calm);
  phase = Math.random() * 2;
  t0 = performance.now();
  drawScene(fish, 'bite'); drawGauge(zone);
  say(`Ça mord ! ${RARITY_NAMES[fish.rarity]} : touche dans la zone verte.`);
  setAct('Ferrer !', false, 'btn-leaf');
  beep(660, 0.1);
  const loop = () => {
    setCursor(cursorPos(phase, speed, (performance.now() - t0) / 1000));
    raf = requestAnimationFrame(loop);
  };
  loop();
}

function strike() {
  if (!fish) return;
  cancelAnimationFrame(raf);
  const pos = cursorPos(phase, speed, (performance.now() - t0) / 1000);
  setCursor(pos);
  const hit = isHit(pos, zone.c, zone.w);
  applyResult(save, fish, hit);
  persist();
  state = 'result';
  if (hit) {
    drawScene(fish, 'caught');
    say(`Bravo, ${fish.name} ! ${RARITY_NAMES[fish.rarity]}, +${fish.coins} pièces.`);
    beep(520, 0.1); window.setTimeout(() => beep(780, 0.15), 100);
  } else {
    drawScene(fish, 'lost');
    say(`Raté ! ${fish.name} s’est échappé.`);
    beep(180, 0.25, 'sawtooth');
  }
  setAct('Relancer', false, 'btn-sun');
  renderAll();
}

elAct.addEventListener('click', () => {
  if (state === 'idle' || state === 'result') cast();
  else if (state === 'bite') strike();
});

// ---- Boutique, carnet, réglages ----
function renderShop() {
  elShop.replaceChildren();
  for (const k of UPGRADE_KINDS) {
    const lvl = save.levels[k], u = UPGRADES[k], max = lvl >= MAX_LEVEL, cost = upgradeCost(k, lvl);
    const li = document.createElement('li');
    li.className = 'flex flex-col gap-2 rounded-xl border-[3px] border-ink bg-white p-3';
    const h = document.createElement('h3');
    h.className = 'text-lg font-bold';
    h.textContent = `${u.name} — niveau ${lvl}/${MAX_LEVEL}`;
    const p = document.createElement('p');
    p.className = 'text-base';
    p.textContent = u.desc;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-leaf w-full text-lg';
    const can = !max && save.coins >= cost;
    b.textContent = max ? 'Niveau max' : `Acheter · ${cost} pièces`;
    b.setAttribute('aria-disabled', String(!can));
    b.setAttribute('aria-label', max ? `${u.name} : niveau maximum` : `Acheter ${u.name}, niveau ${lvl + 1}, ${cost} pièces${can ? '' : ', pas assez de pièces'}`);
    b.addEventListener('click', () => onBuy(k));
    li.append(h, p, b);
    elShop.appendChild(li);
  }
}

function onBuy(k: UpgradeKind) {
  if (!buy(save, k)) { say('Pas assez de pièces.'); return; }
  persist();
  say(`${UPGRADES[k].name} : niveau ${save.levels[k]}.`);
  renderAll();
  const idx = UPGRADE_KINDS.indexOf(k);
  (elShop.querySelectorAll('button')[idx] as HTMLButtonElement | undefined)?.focus();
}

function renderBook() {
  elBook.replaceChildren();
  for (const f of FISHES) {
    const n = save.caught[f.id] ?? 0;
    const li = document.createElement('li');
    li.className = 'flex flex-col items-center gap-1 rounded-xl border-[3px] border-ink bg-white p-2 text-center';
    const s = svg('svg', { viewBox: '-60 -40 120 80', class: 'h-12 w-full', 'aria-hidden': 'true' });
    if (n > 0) fishShape(s, f, 0, 0, 1);
    else fishShape(s, { ...f, rarity: 0 }, 0, 0, 1).setAttribute('opacity', '0.25');
    const name = document.createElement('span');
    name.className = 'text-sm font-semibold leading-tight';
    name.textContent = n > 0 ? f.name : '???';
    const c = document.createElement('span');
    c.className = 'text-sm';
    c.textContent = n > 0 ? `×${n} · ${RARITY_NAMES[f.rarity]}` : RARITY_NAMES[f.rarity];
    li.append(s, name, c);
    elBook.appendChild(li);
  }
  const found = FISHES.filter((f) => (save.caught[f.id] ?? 0) > 0).length;
  elStats.textContent = `${save.catches} prises, ${save.misses} ratées · ${found}/${FISHES.length} espèces`;
}

function renderAll() {
  elCoins.textContent = String(save.coins);
  renderShop();
  renderBook();
}

optCalm.checked = save.calm;
optSound.checked = save.sound;
optCalm.addEventListener('change', () => { save.calm = optCalm.checked; persist(); });
optSound.addEventListener('change', () => { save.sound = optSound.checked; persist(); });
window.addEventListener('pagehide', () => { window.clearTimeout(waitTimer); persist(); });
document.addEventListener('visibilitychange', () => {
  // Onglet caché pendant la touche : on remet le curseur à zéro pour ne pas perdre le poisson sans le voir.
  if (!document.hidden && state === 'bite') { t0 = performance.now(); }
});

renderAll();
drawScene(null, 'idle');
drawGauge(null);
