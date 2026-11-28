# Pêche Pop

Jeu web de pêche au doigt d'[OpenGamingStudio](https://opengamingstudio.com) : un tap pour ferrer. Jouable en ligne : https://peche-pop.opengamingstudio.com

## Règles
- **Lance la ligne** : après un court moment, un poisson mord et une jauge apparaît.
- Un curseur oscille ; **touche « Ferrer ! » quand il est dans la zone verte**.
- Plus un poisson est rare, plus la zone est petite et plus il rapporte de pièces (9 espèces, 5 raretés).
- 3 améliorations (10 niveaux chacune) : **zone large**, **curseur lent**, **appât rare**.
- Jeu sans fin, sauvegardé dans le `localStorage` du navigateur. Option « curseur lent » pour l'accessibilité.

## Développement
```sh
npm ci
npm run dev        # serveur de développement
npm test           # tests (vitest)
npm run build      # tsc + build statique dans dist/
```
Vite + TypeScript + Tailwind CSS ; police Fredoka auto-hébergée (OFL). `Dockerfile` : build puis nginx (CSP stricte, aucun script tiers).

La logique (poissons, jauge, boutique, sauvegarde) est pure dans `src/game.ts` ; l'interface est dans `src/main.ts`.

## Accessibilité
Mobile d'abord (320-1440 px, aucun défilement horizontal), cibles tactiles ≥ 44 px, bouton natif au clavier (Espace / Entrée), annonces pour lecteurs d'écran, animations coupées avec `prefers-reduced-motion`, focus visible, mode curseur lent. Visé : WCAG 2.2 AA.

## Licence
MIT. Police Fredoka sous licence OFL (`src/fonts/OFL.txt`).
