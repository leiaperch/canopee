<p align="center"><a href="https://leiaperch.github.io/canopee/"><img src="docs/images/banner.jpg" alt="Canopée : des éléphants autour de leur bassin, dans la lumière du soir" width="100%"></a></p>

<h1 align="center">Canopée</h1>

<p align="center">Construisez un zoo où les animaux vont bien, et où les comptes tiennent.<br>
Un jeu de gestion de zoo en 3D pour Android, fait avec three.js.<br>
<a href="https://leiaperch.github.io/canopee/">Jouer dans le navigateur</a> · <a href="README.md">Read in English</a></p>

Vous commencez avec quelques parcelles, un budget et aucun animal. Vous tracez des allées, clôturez un enclos, embauchez un soigneur et accueillez vos premières espèces. Une journée à l'écran vaut une semaine d'exploitation.

Le besoin le plus négligé d'un animal tire tout son bien-être vers le bas, et sa fiche dit quoi corriger. Le jeu se joue sans connexion, en français.

| | |
|---|---|
| ![Un éléphant et un éléphanteau](docs/images/elephants.jpg) | ![Deux manchots sur la neige, près de leur bassin](docs/images/penguins.jpg) |
| ![Des girafes dans la lumière du soir](docs/images/giraffes.jpg) | ![L'allée principale la nuit, sous les lampadaires](docs/images/night.jpg) |

## Ce qu'il y a dans le jeu

- 29 espèces, de la chèvre au panda géant, chacune avec son régime, son climat et sa taille de groupe
- Six types de clôture, 19 bâtiments et 23 décorations
- Six métiers à recruter, 20 recherches et huit maladies
- Cinq niveaux de parc, de l'autorisation d'ouverture au sanctuaire mondial, qui peut recevoir des pandas géants
- Quatre modes : trois difficultés et un bac à sable
- La météo, les saisons et un cycle complet du jour et de la nuit

![Construction d'un parc, avec les visiteurs dans l'allée principale](docs/images/build.jpg)

![La fiche d'une girafe, avec ses besoins](docs/images/card.jpg)

## Des naissances sans consanguinité

Chaque animal porte des gènes pour quatre traits : la fertilité, la résistance aux maladies, la longévité et le caractère. Il en reçoit la moitié de chaque parent, et le jeu tient l'arbre généalogique.

Des parents apparentés ont moins de petits, et ces petits tombent plus souvent malades. Les échanges avec d'autres zoos apportent du sang neuf. Un adulte en bonne santé né dans le parc peut même être relâché dans la nature.

## Comment c'est fait

```mermaid
flowchart LR
    S["sim<br>animaux, visiteurs, argent"] --> R["render<br>three.js"]
    S --> U["ui<br>panneaux, sauvegardes, sons"]
    S --> T["test<br>un robot gère le parc"]
```

- [`game/src/sim`](game/src/sim) contient les règles et ne touche jamais à l'écran. Un robot peut jouer une année de parc en quelques secondes.
- [`game/src/render`](game/src/render) dessine le parc : eau avec reflets, ciel, végétation, foule et animaux animés.
- [`game/src/ui`](game/src/ui) contient les panneaux, les sons et les sauvegardes : une automatique et trois manuelles.
- [`android`](android) emballe le jeu dans une application.
- [`tools`](tools) regroupe les scripts Python et Blender qui ont préparé les modèles et les textures.

Si l'image ralentit, le jeu baisse lui-même sa qualité graphique.

## Le lancer

```bash
cd game
npm install
npm run dev
```

Il faut WebGL 2. Le premier chargement est long, le temps que la carte graphique compile les effets.

Pour laisser le robot jouer un an :

```bash
node test/run.js 7 directrice 1 1
```

## Construire l'application Android

Il faut le SDK Android 35, Java 17 et Gradle.

```bash
cd game && npm install && npm run build
cd ../android && gradle assembleRelease
```

L'APK sort dans `android/app/build/outputs/apk/release/`. Il tourne sur Android 8 ou plus récent, en paysage, avec une version à jour d'Android System WebView.

Sans clé, l'APK porte la clé d'essai de la machine. Pour utiliser la vôtre, créez `android/cle.properties` avec `fichier`, `alias` et `motdepasse`. Git ignore ce fichier.

## Crédits et droits

Jeu de Léïa Percherancier ([Altaxia](https://www.altaxia.fr)).

Les animaux et les plantes viennent d'artistes 3D qui partagent leur travail sous licence CC BY 4.0, et de Microsoft Rocketbox (MIT). Ils ont été allégés, dotés d'un squelette et parfois recolorés. Les textures, les rochers et le mobilier viennent de Poly Haven (CC0). Tous les auteurs sont cités dans [CREDITS.md](CREDITS.md) et dans le jeu.

Le code n'a pas de licence libre. Vous pouvez le lire ; demandez avant de le réutiliser. Les modèles tiers gardent leur propre licence.
