// Logique pure de Pêche Pop (aucun accès au DOM) : poissons, jauge, améliorations, sauvegarde.

export type Rarity = 0 | 1 | 2 | 3 | 4;

export const RARITY_NAMES = ['Commun', 'Peu commun', 'Rare', 'Épique', 'Légendaire'] as const;
export const RARITY_COLORS = ['#c3cdd2', '#7bd35b', '#4aa8ff', '#b98aff', '#ffc21a'] as const;

export interface Fish {
  id: string;
  name: string;
  rarity: Rarity;
  /** Largeur de la zone verte (part de la jauge, 0-1) sans amélioration. */
  zone: number;
  coins: number;
  /** Poids de tirage. */
  weight: number;
}

export const FISHES: readonly Fish[] = [
  { id: 'goujon', name: 'Goujon', rarity: 0, zone: 0.34, coins: 3, weight: 30 },
  { id: 'gardon', name: 'Gardon', rarity: 0, zone: 0.3, coins: 4, weight: 24 },
  { id: 'perche', name: 'Perche', rarity: 1, zone: 0.24, coins: 9, weight: 14 },
  { id: 'truite', name: 'Truite', rarity: 1, zone: 0.21, coins: 12, weight: 10 },
  { id: 'brochet', name: 'Brochet', rarity: 2, zone: 0.17, coins: 28, weight: 6 },
  { id: 'koi', name: 'Carpe koï', rarity: 2, zone: 0.15, coins: 36, weight: 4 },
  { id: 'espadon', name: 'Espadon', rarity: 3, zone: 0.12, coins: 80, weight: 2 },
  { id: 'lune', name: 'Poisson-lune', rarity: 3, zone: 0.1, coins: 110, weight: 1.2 },
  { id: 'dragon', name: "Dragon d'eau", rarity: 4, zone: 0.08, coins: 300, weight: 0.5 },
];

export type UpgradeKind = 'zone' | 'speed' | 'bait';
export const MAX_LEVEL = 10;
export const UPGRADES: Record<UpgradeKind, { name: string; desc: string; base: number }> = {
  zone: { name: 'Zone large', desc: 'La zone verte grandit de 8 % par niveau.', base: 15 },
  speed: { name: 'Curseur lent', desc: 'Le curseur ralentit de 8 % par niveau.', base: 20 },
  bait: { name: 'Appât rare', desc: 'Les poissons rares mordent plus souvent.', base: 25 },
};
export const UPGRADE_KINDS: UpgradeKind[] = ['zone', 'speed', 'bait'];

export function upgradeCost(kind: UpgradeKind, level: number): number {
  return Math.round(UPGRADES[kind].base * Math.pow(1.7, level));
}

/** Onde triangulaire : x croissant -> va-et-vient entre 0 et 1. */
export function tri(x: number): number {
  const p = ((x % 2) + 2) % 2;
  return p <= 1 ? p : 2 - p;
}

/** Balayages (aller simple) par seconde du curseur. */
export const BASE_SPEED = 0.9;
export const CALM_FACTOR = 0.5;

export function cursorSpeed(speedLevel: number, calm: boolean): number {
  return BASE_SPEED * Math.pow(0.92, speedLevel) * (calm ? CALM_FACTOR : 1);
}

export function cursorPos(phase: number, speed: number, elapsedSec: number): number {
  return tri(phase + speed * elapsedSec);
}

export function zoneWidth(fish: Fish, zoneLevel: number): number {
  return Math.min(0.6, fish.zone * (1 + 0.08 * zoneLevel));
}

/** Centre aléatoire de la zone, jamais collée au bord. */
export function zoneCenter(width: number, rnd: number): number {
  const lo = width / 2 + 0.02;
  const hi = 1 - width / 2 - 0.02;
  return lo + (hi - lo) * rnd;
}

export function isHit(pos: number, center: number, width: number): boolean {
  return Math.abs(pos - center) <= width / 2;
}

export function pickFish(rnd: number, baitLevel: number): Fish {
  const mult = (f: Fish) => (f.rarity >= 2 ? 1 + 0.4 * baitLevel : 1);
  const total = FISHES.reduce((s, f) => s + f.weight * mult(f), 0);
  let r = rnd * total;
  for (const f of FISHES) {
    r -= f.weight * mult(f);
    if (r < 0) return f;
  }
  return FISHES[FISHES.length - 1];
}

// ---- Sauvegarde ----
export interface Save {
  v: 1;
  coins: number;
  catches: number;
  misses: number;
  caught: Record<string, number>;
  levels: Record<UpgradeKind, number>;
  calm: boolean;
  sound: boolean;
}

export const SAVE_KEY = 'peche-pop:save';

export function defaultSave(): Save {
  return { v: 1, coins: 0, catches: 0, misses: 0, caught: {}, levels: { zone: 0, speed: 0, bait: 0 }, calm: false, sound: true };
}

function nat(x: unknown, max = 1e12): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.floor(x))) : 0;
}

export function sanitizeSave(raw: unknown): Save {
  const s = defaultSave();
  if (!raw || typeof raw !== 'object') return s;
  const o = raw as Record<string, unknown>;
  s.coins = nat(o.coins);
  s.catches = nat(o.catches);
  s.misses = nat(o.misses);
  if (o.caught && typeof o.caught === 'object') {
    for (const f of FISHES) {
      const n = nat((o.caught as Record<string, unknown>)[f.id]);
      if (n > 0) s.caught[f.id] = n;
    }
  }
  const lv = (o.levels && typeof o.levels === 'object' ? o.levels : {}) as Record<string, unknown>;
  for (const k of UPGRADE_KINDS) s.levels[k] = nat(lv[k], MAX_LEVEL);
  s.calm = o.calm === true;
  s.sound = o.sound !== false;
  return s;
}

export function loadSave(storage: Pick<Storage, 'getItem'> | null): Save {
  try {
    const t = storage?.getItem(SAVE_KEY);
    return t ? sanitizeSave(JSON.parse(t)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

export function writeSave(storage: Pick<Storage, 'setItem'> | null, s: Save): void {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* stockage plein ou refusé : on joue sans sauvegarde */
  }
}

/** Achète un niveau ; renvoie true si réussi. */
export function buy(s: Save, kind: UpgradeKind): boolean {
  const lvl = s.levels[kind];
  if (lvl >= MAX_LEVEL) return false;
  const cost = upgradeCost(kind, lvl);
  if (s.coins < cost) return false;
  s.coins -= cost;
  s.levels[kind] = lvl + 1;
  return true;
}

/** Applique le résultat d'un ferrage. */
export function applyResult(s: Save, fish: Fish, hit: boolean): void {
  if (hit) {
    s.coins += fish.coins;
    s.catches += 1;
    s.caught[fish.id] = (s.caught[fish.id] ?? 0) + 1;
  } else {
    s.misses += 1;
  }
}
