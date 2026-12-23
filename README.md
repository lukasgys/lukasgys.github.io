# Portfolio van Lukas Gys

Elke ronde beter: mijn portfolio als kartcircuit. Scroll omhoog boven het circuit, kies een project langs de baan of rij zelf een ronde.

- **Live:** https://r1075032.github.io/
- **Ontwerpen en wireframes:** [Figma](https://www.figma.com/design/humpluMSmWidmJHkqiQh7j)
- **Presentatie:** [Figma Slides](https://www.figma.com/slides/pGMprpRCAy1x8rZMBgTjD9)

## Hoe het werkt

- `src/track.js` berekent het circuit, een G van Gys, met de ideale lijn en de remzones.
- `src/world.js` tekent het circuit in 3D met Three.js: de kart, de atleet, de Sint-Romboutstoren en het rijden zelf.
- `src/figuur.js` en `src/body.ts` tekenen het figuur dat de front lever leert. De code komt uit mijn app [Summer Body](https://github.com/r1075032/Summerbody).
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
