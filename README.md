<p align="center"><a href="https://leiaperch.github.io/canopee/"><img src="docs/images/banner.jpg" alt="Canopée: elephants around their pond in the evening light" width="100%"></a></p>

<h1 align="center">Canopée</h1>

<p align="center">Build a zoo where the animals are well and the accounts hold.<br>
A 3D zoo management game for Android, made with three.js.<br>
<a href="https://leiaperch.github.io/canopee/">Play in the browser</a> · <a href="README.fr.md">Lire en français</a></p>

You start with a few plots, a budget and no animals. You lay paths, fence an enclosure, hire a keeper and welcome your first species. One day on screen counts as a week of running the park.

An animal's most neglected need drags its whole welfare down, and its card tells you what to fix. The game plays offline and its interface is in French.

| | |
|---|---|
| ![An elephant and a calf](docs/images/elephants.jpg) | ![Two penguins on the snow beside their pool](docs/images/penguins.jpg) |
| ![Giraffes in the evening light](docs/images/giraffes.jpg) | ![The main path at night, lit by street lamps](docs/images/night.jpg) |

## What is in the game

- 29 species, from the goat to the giant panda, each with its own food, climate and group size
- Six kinds of fence, 19 buildings and 23 decorations
- Six jobs to hire for, 20 research topics and eight diseases
- Five park levels, from a local licence to a world sanctuary that can host giant pandas
- Four modes: three difficulties and a sandbox
- Weather, seasons and a full day and night cycle

![Building a park, with the visitors on the main path](docs/images/build.jpg)

![The card of a giraffe, with its needs](docs/images/card.jpg)

## Breeding without inbreeding

Every animal carries genes for four traits: fertility, resistance to disease, lifespan and temperament. It takes half of them from each parent, and the game keeps the family tree.

Related parents have fewer young, and those young fall ill more often. Trading animals with other zoos brings in new blood. A healthy adult born in your park can even be released into the wild.

## How it works

```mermaid
flowchart LR
    S["sim<br>animals, visitors, money"] --> R["render<br>three.js"]
    S --> U["ui<br>panels, saves, sound"]
    S --> T["test<br>a bot runs the park"]
```

- [`game/src/sim`](game/src/sim) holds the rules and never touches the screen. A bot can play a full year of the park in a few seconds.
- [`game/src/render`](game/src/render) draws the park: water with reflections, sky, plants, crowd and animated animals.
- [`game/src/ui`](game/src/ui) holds the panels, the sound and the saves, with one automatic slot and three manual ones.
- [`android`](android) wraps the game in an app.
- [`tools`](tools) are the Python and Blender scripts that prepared the models and textures.

If the frame rate drops, the game lowers its own graphics quality.

## Run it

```bash
cd game
npm install
npm run dev
```

It needs WebGL 2. The first load takes a while, because the graphics card has to compile the effects.

To let the bot play one year:

```bash
node test/run.js 7 directrice 1 1
```

## Build the Android app

You need the Android SDK 35, Java 17 and Gradle.

```bash
cd game && npm install && npm run build
cd ../android && gradle assembleRelease
```

The APK lands in `android/app/build/outputs/apk/release/`. It runs on Android 8 or later, in landscape, with an up-to-date Android System WebView.

Without a key, the APK is signed with your machine's debug key. To use your own, create `android/cle.properties` with `fichier`, `alias` and `motdepasse`. Git ignores that file.

## Credits and rights

Game by Léïa Percherancier ([Altaxia](https://www.altaxia.fr)).

The animals and plants come from 3D artists who share their work under CC BY 4.0, and from Microsoft Rocketbox (MIT). They were lightened, rigged and sometimes recoloured. Textures, rocks and furniture come from Poly Haven (CC0). Every author is listed in [CREDITS.md](CREDITS.md) and in the game.

The code has no open source licence. You are welcome to read it; please ask before reusing it. The third-party models keep their own licences.
