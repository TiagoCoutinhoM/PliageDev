# Pliage

Appli de pliage de tôle pour l'atelier : on dessine la pièce, l'appli donne la
largeur à plat, l'ordre des plis, la feuille d'atelier en PDF et le DXF pour le laser.

En ligne : https://tiagocoutinhom.github.io/PliageDev/

Elle marche sur téléphone, tablette et ordinateur, et s'installe comme une appli
(« Ajouter à l'écran d'accueil »). Une fois ouverte, elle marche aussi sans réseau.

## Ce qu'elle fait

- Profils dessinés au doigt, cornières, modèles (U, Z, oméga, couvertine…)
- Bacs, pièces en biais, suites de tôles (cadres, rives)
- Matière, épaisseur, V de la matrice, poinçon, et la vraie perte grâce au pli d'essai
- Contrôle de la presse : longueur, force, pièce qui tape dans le poinçon ou le tablier
- Mes outils : longueur de chaque matrice et de chaque poinçon, col de cygne ou non. L'appli prévient quand un pli est trop long pour l'outil
- Mes prix : en CHF ou en €, avec le taux pour l'autre monnaie. Matière au kg, découpe laser (vitesses de coupe, taux horaire progressif selon la quantité, minimum par ligne), ébavurage, pliage à l'heure (temps par pièce, temps par pli, mise en route en minutes), chute, marge, TVA en CHF et en €. Le prix s'affiche sur la feuille, et le devis PDF sort pour une pièce ou une commande
- Feuille d'atelier PDF, DXF avec calques (contour, plis en haut, plis en bas)
- Commandes : imbrication des pièces dans la tôle, DXF découpe
- Plan client PDF, photo d'une pièce ou dessin → DXF

Les fiches sont gardées sur l'appareil. Pense à faire « Sauvegarder » dans Fiches.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | toute l'appli : calculs, écrans, 3D, PDF |
| `dxf.js`, `dessin.js`, `photo.js`, `scan.js` | dessin, photo et croquis vers DXF |
| `pdf.min.mjs`, `pdf.worker.min.mjs` | lecture des plans PDF (pdf.js) |
| `sw.js` | marche sans réseau. **Monter le numéro `pliage-NN` à chaque changement**, sinon les téléphones gardent l'ancienne version |
| `manifest.json`, `icon.png` | installation comme appli |
| `tests/test.js` | tests automatiques |

## Tests

À chaque envoi sur GitHub, les tests tournent tout seuls (onglet **Actions**).
Ils vérifient des largeurs à plat connues, 1500 profils au hasard, l'ouverture
des écrans, et que les PDF et DXF sortent bien.

Pour les lancer sur un ordinateur :

```
npm install --no-save playwright
npx playwright install chromium
node tests/test.js
```

## Mettre un nom de domaine

1. Acheter le domaine (OVH, Gandi, Cloudflare…), par exemple `monappli.fr`.
2. Chez le vendeur, dans la zone DNS, ajouter un enregistrement
   `CNAME` : `www` → `tiagocoutinhom.github.io`
   (et pour le domaine sans `www`, les 4 enregistrements `A` donnés par GitHub :
   185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153).
3. Sur GitHub : **Settings → Pages → Custom domain**, taper `www.monappli.fr`,
   puis cocher **Enforce HTTPS** quand c'est proposé.

Attention : les fiches enregistrées sont liées à l'adresse du site. En changeant
d'adresse, faire « Sauvegarder » dans Fiches sur l'ancienne adresse, puis
« Reprendre » sur la nouvelle.
