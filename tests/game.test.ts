import { describe, expect, it } from 'vitest';
import {
  FISHES, MAX_LEVEL, SAVE_KEY, applyResult, buy, cursorPos, cursorSpeed, defaultSave, isHit, loadSave,
  pickFish, sanitizeSave, tri, upgradeCost, writeSave, zoneCenter, zoneWidth,
} from '../src/game';

describe('jauge', () => {
  it('tri fait un va-et-vient entre 0 et 1', () => {
    expect(tri(0)).toBe(0);
    expect(tri(0.5)).toBe(0.5);
    expect(tri(1)).toBe(1);
    expect(tri(1.5)).toBe(0.5);
    expect(tri(2)).toBe(0);
    expect(tri(-0.5)).toBe(0.5);
  });
  it('le curseur reste dans [0,1]', () => {
    for (let t = 0; t < 20; t += 0.137) {
      const p = cursorPos(0.3, 1.1, t);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
  it('les améliorations ralentissent le curseur, le mode calme aussi', () => {
    expect(cursorSpeed(5, false)).toBeLessThan(cursorSpeed(0, false));
    expect(cursorSpeed(0, true)).toBeLessThan(cursorSpeed(0, false));
  });
  it('plus rare = zone plus petite, plus de pièces', () => {
    const byRarity = (r: number) => FISHES.filter((f) => f.rarity === r);
    for (let r = 0; r < 4; r++) {
      expect(Math.max(...byRarity(r + 1).map((f) => f.zone))).toBeLessThan(Math.min(...byRarity(r).map((f) => f.zone)));
      expect(Math.min(...byRarity(r + 1).map((f) => f.coins))).toBeGreaterThan(Math.max(...byRarity(r).map((f) => f.coins)));
    }
  });
  it('la zone grandit avec le niveau, plafonnée', () => {
    const f = FISHES[0];
    expect(zoneWidth(f, 3)).toBeGreaterThan(zoneWidth(f, 0));
    expect(zoneWidth(f, 1000)).toBe(0.6);
  });
  it('la zone reste dans la jauge', () => {
    for (const f of FISHES) {
      const w = zoneWidth(f, MAX_LEVEL);
      for (const r of [0, 0.5, 1]) {
        const c = zoneCenter(w, r);
        expect(c - w / 2).toBeGreaterThanOrEqual(0);
        expect(c + w / 2).toBeLessThanOrEqual(1);
      }
    }
  });
  it('isHit teste la zone', () => {
    expect(isHit(0.5, 0.5, 0.1)).toBe(true);
    expect(isHit(0.56, 0.5, 0.1)).toBe(false);
  });
});

describe('tirage', () => {
  it('couvre tous les poissons', () => {
    expect(pickFish(0, 0).id).toBe(FISHES[0].id);
    expect(pickFish(0.9999999, 0).id).toBe(FISHES[FISHES.length - 1].id);
  });
  it("l'appât augmente la part de poissons rares", () => {
    const share = (lvl: number) => {
      let n = 0;
      for (let i = 0; i < 2000; i++) if (pickFish((i + 0.5) / 2000, lvl).rarity >= 2) n++;
      return n / 2000;
    };
    expect(share(MAX_LEVEL)).toBeGreaterThan(share(0));
  });
});

describe('boutique', () => {
  it('le coût augmente', () => {
    expect(upgradeCost('zone', 1)).toBeGreaterThan(upgradeCost('zone', 0));
  });
  it("n'achète pas sans pièces, achète puis débite, plafonne", () => {
    const s = defaultSave();
    expect(buy(s, 'zone')).toBe(false);
    s.coins = upgradeCost('zone', 0) + 1;
    expect(buy(s, 'zone')).toBe(true);
    expect(s.coins).toBe(1);
    expect(s.levels.zone).toBe(1);
    s.levels.speed = MAX_LEVEL;
    s.coins = 1e9;
    expect(buy(s, 'speed')).toBe(false);
  });
  it('applyResult crédite une prise seulement', () => {
    const s = defaultSave();
    applyResult(s, FISHES[2], true);
    applyResult(s, FISHES[2], false);
    expect(s.coins).toBe(FISHES[2].coins);
    expect(s.catches).toBe(1);
    expect(s.misses).toBe(1);
    expect(s.caught[FISHES[2].id]).toBe(1);
  });
});

describe('sauvegarde', () => {
  it('aller-retour', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = defaultSave();
    s.coins = 42;
    s.levels.bait = 3;
    s.calm = true;
    applyResult(s, FISHES[0], true);
    writeSave(st, s);
    expect(loadSave(st)).toEqual(s);
  });
  it('valeurs corrompues ou absentes -> sauvegarde par défaut saine', () => {
    expect(loadSave({ getItem: () => '{pas du json' })).toEqual(defaultSave());
    expect(loadSave(null)).toEqual(defaultSave());
    const s = sanitizeSave({ coins: -5, catches: 'x', levels: { zone: 99, speed: -2, bait: 2.7 }, caught: { goujon: 3, inconnu: 9 }, calm: 'oui' });
    expect(s.coins).toBe(0);
    expect(s.catches).toBe(0);
    expect(s.levels).toEqual({ zone: MAX_LEVEL, speed: 0, bait: 2 });
    expect(s.caught).toEqual({ goujon: 3 });
    expect(s.calm).toBe(false);
  });
  it('un stockage qui lève ne casse rien', () => {
    expect(() => writeSave({ setItem: () => { throw new Error('plein'); } }, defaultSave())).not.toThrow();
    expect(SAVE_KEY).toBeTruthy();
  });
});
