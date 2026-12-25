# Portfolio van Lukas Gys

Mijn portfolio, met een kartcircuit in 3D. Scroll tot je boven het circuit hangt, kies een project langs de baan of rij zelf een ronde.

- **Live:** https://lukasgys.github.io/
- **Ontwerpen en wireframes:** [Figma](https://www.figma.com/design/humpluMSmWidmJHkqiQh7j)
- **Presentatie:** [Figma Slides](https://www.figma.com/slides/pGMprpRCAy1x8rZMBgTjD9)

## Hoe het werkt

- `src/track.js` berekent het circuit, met de ideale lijn en de remzones.
- `src/world.js` tekent het circuit in 3D met Three.js: de kart, de atleet, de Sint-Romboutstoren en het rijden zelf.
- `blender/` bevat de scripts waarmee ik de kart, de piloot, de atleet, de bomen en de front lever-beelden maak in Blender.
- `src/main.js` regelt het scrollen, de lagen en de schuiven.
- `src/pagina.mjs` schrijft `index.html`.

De 3D laadt pas na de pagina zelf. Wie minder beweging wil, geen 3D heeft of geen JavaScript, ziet een stilstaand beeld.

## Zelf bouwen

```
npm install
npm run build
```

Open de map daarna met een lokale webserver.

Lettertype: Archivo, onder de SIL Open Font License (`fonts/LICENSE-archivo.txt`). 3D: [Three.js](https://threejs.org/), MIT.
